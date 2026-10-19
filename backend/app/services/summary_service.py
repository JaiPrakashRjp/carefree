"""Daily WhatsApp summary to the child, at the time they chose (family.summary_time) in their own time zone."""

import logging
from datetime import date, timedelta

from app.config import settings
from app.dao import DailyCheckDAO, FamilyDAO, MedicineDAO, MedicineDoseDAO
from app.db import get_session
from app.models import DailyCheck, Family, MedicineDose, Parent
from app.services import conversation_service as convo
from app.services import usage_service
from app.services.ai_service import ai
from app.services.monitoring_service import notify_admin
from app.utils import local_now, parent_now, parse_hhmm

log = logging.getLogger(__name__)

DOSE_ICON = {"taken": "✅", "not_yet": "⏳", "missed": "❌", "sent": "❔"}


def _dose_data(doses: list[MedicineDose]) -> list[dict]:
    return [{"time": d.dose_time, "medicines": d.medicines, "status": d.status} for d in doses]


def _check_data(check: DailyCheck | None, doses: list[MedicineDose]) -> dict:
    if check is None:
        return {"replied": False, "medicine_doses": _dose_data(doses)}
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
        "medicine_doses": _dose_data(doses),
    }


def fallback_summary(parent: Parent, data: dict) -> str:
    doses = [f"{DOSE_ICON.get(d['status'], '❔')} {d['time']} {', '.join(d['medicines'])}" for d in data["medicine_doses"]]
    if not data.get("replied"):
        return "\n".join([f"❌ {parent.call_name} did not reply today.", *doses])
    lines = []
    lines.append(f"{'✅' if data.get('sleep') else '➖'} Sleep: {data.get('sleep') or 'not mentioned'}")
    if data.get("pain"):
        lines.append(f"⚠️ Pain: {data['pain']}")
    lines.append(f"😊 Mood: {data.get('mood') or 'not mentioned'}")
    return "\n".join([*lines, *doses])


def summary_day(parent: Parent) -> date:
    """The parent's day to report: today if their good-morning time has passed, else yesterday.
    (A child in the US gets their evening summary while it is already early next morning in India.)"""
    now = parent_now(parent)
    return now.date() if now.time() >= parse_hhmm(parent.checkin_time) else now.date() - timedelta(days=1)


def build_summary(family: Family, parent: Parent, check: DailyCheck | None, doses: list[MedicineDose]) -> str:
    data = _check_data(check, doses)
    try:
        return ai.daily_summary(family.child_name, parent.call_name, data)
    except Exception:
        log.exception("AI summary failed; using fallback")
        return fallback_summary(parent, data)


def course_endings(medicines: list, call_name: str) -> str:
    """Fixed lines (not AI) for each From–To course whose last day is the summary day."""
    return "\n".join(f"🏁 {call_name}'s {m.name} course finished today; reminders have stopped." for m in medicines)


def run_due_summaries() -> None:
    with get_session() as session:
        families = FamilyDAO(session)
        checks = DailyCheckDAO(session)
        doses = MedicineDoseDAO(session)
        for family in families.list_all():
            now = local_now(family.timezone)
            send_at = parse_hhmm(family.summary_time or settings.summary_local_time)
            if now.time() < send_at or family.last_summary_date == now.date():
                continue
            active = [p for p in family.parents if p.is_active]
            if not active:
                continue
            for parent in active:
                day = summary_day(parent)
                child = convo.child_party(parent)
                try:
                    with usage_service.track(family.id, parent.id):
                        summary = build_summary(family, parent, checks.find(parent.id, day), doses.for_day(parent.id, day))
                        ended = course_endings(MedicineDAO(session).courses_ending(parent.id, day), parent.call_name)
                        if ended:
                            summary = f"{summary}\n\n{ended}"
                        if convo.window_open(session, child):
                            convo.send_text(session, child, f"📋 {parent.call_name}'s update today\n\n{summary}", from_ai=True)
                        else:
                            convo.send_template(
                                session, child, settings.wa_template_summary, [parent.call_name, summary], from_ai=True
                            )
                except Exception as exc:
                    log.exception("Summary send failed")
                    notify_admin(f"Daily summary to {family.child_name} ({family.whatsapp}) FAILED: {exc!r}")
            families.mark_summary_sent(family, now.date())
            session.commit()
