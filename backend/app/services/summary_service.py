"""Daily WhatsApp summary to the child, at SUMMARY_LOCAL_TIME in the child's own time zone."""

import logging

from app.config import settings
from app.dao import DailyCheckDAO, FamilyDAO
from app.db import get_session
from app.models import DailyCheck, Family, Parent
from app.services import conversation_service as convo
from app.services.ai_service import ai
from app.services.monitoring_service import notify_admin
from app.utils import local_now, parse_hhmm

log = logging.getLogger(__name__)


def _check_data(check: DailyCheck | None) -> dict:
    if check is None:
        return {"replied": False}
    return {
        "date": check.check_date.isoformat(),
        "replied": check.replied,
        "sleep": check.sleep,
        "food": check.food,
        "medicines_taken": check.medicines_taken,
        "medicines_missed": check.medicines_missed,
        "pain": check.pain,
        "mood": check.mood,
        "notes": check.notes,
    }


def fallback_summary(parent: Parent, data: dict) -> str:
    if not data.get("replied"):
        return f"❌ {parent.call_name} did not reply today."
    lines = []
    lines.append(f"{'✅' if data.get('sleep') else '➖'} Sleep: {data.get('sleep') or 'not mentioned'}")
    if data.get("medicines_taken"):
        lines.append(f"✅ Medicines taken: {', '.join(data['medicines_taken'])}")
    if data.get("medicines_missed"):
        lines.append(f"❌ Not taken: {', '.join(data['medicines_missed'])}")
    if data.get("pain"):
        lines.append(f"⚠️ Pain: {data['pain']}")
    lines.append(f"😊 Mood: {data.get('mood') or 'not mentioned'}")
    return "\n".join(lines)


def build_summary(family: Family, parent: Parent, check: DailyCheck | None) -> str:
    data = _check_data(check)
    try:
        return ai.daily_summary(family.child_name, parent.call_name, data)
    except Exception:
        log.exception("AI summary failed; using fallback")
        return fallback_summary(parent, data)


def run_due_summaries() -> None:
    send_at = parse_hhmm(settings.summary_local_time)
    with get_session() as session:
        families = FamilyDAO(session)
        checks = DailyCheckDAO(session)
        for family in families.list_all():
            now = local_now(family.timezone)
            if now.time() < send_at or family.last_summary_date == now.date():
                continue
            active = [p for p in family.parents if p.is_active]
            if not active:
                continue
            for parent in active:
                summary = build_summary(family, parent, checks.latest(parent.id))
                child = convo.child_party(parent)
                try:
                    if convo.window_open(session, child):
                        convo.send_text(session, child, f"📋 {parent.call_name}'s update today\n\n{summary}")
                    else:
                        convo.send_template(session, child, settings.wa_template_summary, [parent.call_name, summary])
                except Exception as exc:
                    log.exception("Summary send failed")
                    notify_admin(f"Daily summary to {family.child_name} ({family.whatsapp}) FAILED: {exc!r}")
            families.mark_summary_sent(family, now.date())
            session.commit()
