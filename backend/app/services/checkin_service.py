"""Daily check-ins: morning greeting, medicine questions, and no-reply / missed-medicine follow-ups."""

import logging
from datetime import timedelta

from sqlalchemy.orm import Session

from app import prompt
from app.config import settings
from app.dao import DailyCheckDAO, MedicineDAO, MemoryDAO, ParentDAO
from app.db import get_session
from app.models import Parent
from app.services import alert_service, profile_service
from app.services import conversation_service as convo
from app.services.ai_service import ai
from app.services.monitoring_service import notify_admin
from app.utils import is_same_local_day, now_utc, parent_now, parent_today, parse_hhmm

log = logging.getLogger(__name__)

WINDOW = timedelta(hours=23, minutes=30)  # stay safely inside WhatsApp's 24h window
LATE_LIMIT = timedelta(hours=3)  # a morning check-in later than this is skipped for the day
SLOT_LABEL = {"morning": "morning", "afternoon": "afternoon", "night": "night"}


def in_window(parent: Parent) -> bool:
    """Free-form messages (voice, buttons) are allowed only within 24h of the parent's last message."""
    return parent.last_inbound_at is not None and now_utc() - parent.last_inbound_at < WINDOW


def current_slot() -> str:
    now = parent_now().time()
    if now >= parse_hhmm(settings.night_medicine_time):
        return "night"
    if now >= parse_hhmm(settings.afternoon_medicine_time):
        return "afternoon"
    return "morning"


# ── sending ────────────────────────────────────────────────────


def send_greeting(session: Session, parent: Parent) -> None:
    """AI voice note greeting. Only call inside the 24h window."""
    profile = profile_service.get_profile(session, parent)
    memories = [m.fact for m in MemoryDAO(session).recent(parent.id)]
    try:
        text = ai.morning_greeting(profile, memories, parent_today().isoformat())
    except Exception:
        log.exception("Greeting generation failed; using simple greeting")
        text = f"Namaste {parent.call_name} 🙏 Good morning! How did you sleep? How are you feeling today?"
    convo.send_spoken(session, convo.parent_party(parent), text)


def ask_medicines(session: Session, parent: Parent, slot: str) -> None:
    """Ask once per slot per day, with Taken / Not yet / Help buttons. Only inside the 24h window."""
    check = DailyCheckDAO(session).get_or_create(parent.id, parent_today())
    if slot in check.med_slots_asked:
        return
    due = MedicineDAO(session).due_at(parent.id, slot)
    if not due:
        return
    body = prompt.MEDICINE_BUTTON_QUESTION.format(slot=SLOT_LABEL[slot], medicines=", ".join(m.name for m in due))
    convo.send_buttons(
        session,
        convo.parent_party(parent),
        body,
        [
            (f"med_taken_{slot}", prompt.TAKEN_BUTTON_TITLE),
            (f"med_notyet_{slot}", prompt.NOT_YET_BUTTON_TITLE),
            ("help", prompt.HELP_BUTTON_TITLE),
        ],
    )
    check.med_slots_asked = [*check.med_slots_asked, slot]


def send_checkin(session: Session, parent: Parent) -> None:
    DailyCheckDAO(session).get_or_create(parent.id, parent_today())
    if in_window(parent):
        send_greeting(session, parent)
        ask_medicines(session, parent, "morning")
    else:
        # Outside the 24h window WhatsApp only allows an approved template.
        # When the parent taps a button or replies, the window opens and the greeting + medicine question follow.
        convo.send_template(
            session,
            convo.parent_party(parent),
            settings.wa_template_checkin,
            [parent.call_name],
            button_payloads=["checkin_ok", "help"],
        )
    ParentDAO(session).mark_checkin_sent(parent, now_utc())


# ── scheduled jobs ─────────────────────────────────────────────


def run_due_checkins() -> None:
    now = parent_now()
    with get_session() as session:
        for parent in ParentDAO(session).list_active():
            due = now.replace(hour=parse_hhmm(parent.checkin_time).hour,
                              minute=parse_hhmm(parent.checkin_time).minute, second=0, microsecond=0)
            if now < due or now - due > LATE_LIMIT:
                continue
            if is_same_local_day(parent.last_checkin_sent_at, settings.parent_timezone, now.date()):
                continue
            try:
                send_checkin(session, parent)
                session.commit()
            except Exception as exc:
                session.rollback()
                log.exception("Check-in failed for %s", parent.id)
                notify_admin(f"Morning check-in FAILED for {parent.name} ({parent.whatsapp}): {exc!r}")


def run_medicine_reminders() -> None:
    """Afternoon / night medicine questions, sent only when the window is open (no paid template)."""
    slot = current_slot()
    if slot == "morning":
        return
    with get_session() as session:
        for parent in ParentDAO(session).list_active():
            if in_window(parent):
                try:
                    ask_medicines(session, parent, slot)
                    session.commit()
                except Exception:
                    session.rollback()
                    log.exception("Medicine reminder failed for %s", parent.id)


def run_followups() -> None:
    """N hours after the check-in: alert the child if no reply, or if a critical medicine was missed."""
    today = parent_today()
    wait = timedelta(hours=settings.no_reply_alert_hours)
    with get_session() as session:
        checks = DailyCheckDAO(session)
        for parent in ParentDAO(session).list_active():
            sent = parent.last_checkin_sent_at
            if not is_same_local_day(sent, settings.parent_timezone, today) or now_utc() - sent < wait:
                continue
            check = checks.find(parent.id, today)
            if check is None or check.followup_alerted:
                continue
            critical = {m.name for m in MedicineDAO(session).list_for_parent(parent.id) if m.critical}
            missed_critical = sorted(critical & set(check.medicines_missed) - set(check.medicines_taken))
            if not check.replied:
                reason = prompt.NO_REPLY_REASON.format(call_name=parent.call_name, hours=settings.no_reply_alert_hours)
            elif missed_critical:
                reason = prompt.MISSED_CRITICAL_REASON.format(
                    call_name=parent.call_name, medicines=", ".join(missed_critical)
                )
            else:
                continue
            alert_service.raise_alert(session, parent, "HIGH", reason)
            check.followup_alerted = True
            session.commit()
