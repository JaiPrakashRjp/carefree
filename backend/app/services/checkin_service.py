"""Daily check-ins: good-morning greeting, medicine reminders at their exact times, follow-ups and no-reply alerts.

Every time here is the parent's own wall-clock time in their own time zone (parent.timezone).
"""

import logging
from datetime import timedelta

from sqlalchemy.orm import Session

from app import i18n, prompt
from app.config import settings
from app.dao import DailyCheckDAO, MedicineDAO, MedicineDoseDAO, MemoryDAO, ParentDAO
from app.db import get_session
from app.models import Medicine, MedicineDose, Parent
from app.services import alert_service, profile_service, usage_service
from app.services import conversation_service as convo
from app.services.ai_service import ai
from app.services.monitoring_service import notify_admin
from app.utils import at_local, is_same_local_day, now_utc, parent_now, parent_today

log = logging.getLogger(__name__)

WINDOW = timedelta(hours=23, minutes=30)  # stay safely inside WhatsApp's 24h window
LATE_LIMIT = timedelta(hours=3)  # a morning check-in later than this is skipped for the day


def in_window(parent: Parent) -> bool:
    """Free-form messages (voice, buttons) are allowed only within 24h of the parent's last message."""
    return parent.last_inbound_at is not None and now_utc() - parent.last_inbound_at < WINDOW


def medicine_label(m: Medicine, language: str | None = None) -> str:
    """"BP tablet (1 tablet, after food)": dose and food timing in the parent's language (English by default)."""
    extra = [x for x in (m.dose, i18n.t(f"food_{m.food}", language) if m.food else None) if x]
    return f"{m.name} ({', '.join(extra)})" if extra else m.name


# ── sending ────────────────────────────────────────────────────


def send_greeting(session: Session, parent: Parent) -> None:
    """AI voice note greeting. Only call inside the 24h window."""
    profile = profile_service.get_profile(session, parent)
    memories = [m.fact for m in MemoryDAO(session).recent(parent.id)]
    with usage_service.track(parent.family_id, parent.id):
        try:
            text = ai.morning_greeting(profile, memories, parent_today(parent).isoformat())
        except Exception:
            log.exception("Greeting generation failed; using simple greeting")
            text = f"Namaste {parent.call_name} 🙏 Good morning! How did you sleep? How are you feeling today?"
        convo.send_spoken(session, convo.parent_party(parent), text)


def send_checkin(session: Session, parent: Parent) -> None:
    """The good-morning message: a normal greeting (medicines have their own reminders)."""
    DailyCheckDAO(session).get_or_create(parent.id, parent_today(parent))
    if in_window(parent):
        send_greeting(session, parent)
    else:
        # Outside the 24h window WhatsApp only allows an approved template.
        # When the parent taps a button or replies, the window opens and the greeting follows.
        convo.send_template(
            session,
            convo.parent_party(parent),
            settings.wa_template_checkin,
            [parent.call_name],
            button_payloads=["checkin_ok", "help"],
        )
    ParentDAO(session).mark_checkin_sent(parent, now_utc())


def _send_dose(session: Session, parent: Parent, dose: MedicineDose, followup: bool) -> None:
    """Taken / Not yet / Help question for one dose: a normal message inside the 24h window, else the template."""
    lang = parent.language
    # Labels in the parent's language ("after food" → "భోజనం తర్వాత"); the stored English ones if the medicines changed since.
    due = MedicineDAO(session).due_at(parent.id, dose.dose_time, dose.dose_date)
    medicines = ", ".join(medicine_label(m, lang) for m in due) or ", ".join(dose.medicines)
    buttons = [
        (f"med_taken_{dose.id}", i18n.t("taken", lang)),
        (f"med_notyet_{dose.id}", i18n.t("not_yet", lang)),
        ("help", i18n.t("help", lang)),
    ]
    if in_window(parent):
        body = i18n.t("med_followup" if followup else "med_now", lang, name=parent.call_name, medicines=medicines)
        convo.send_buttons(session, convo.parent_party(parent), body, buttons)
    else:
        convo.send_template(
            session,
            convo.parent_party(parent),
            settings.wa_template_medicine,
            [parent.call_name, medicines],
            button_payloads=[payload for payload, _ in buttons],
        )


def send_due_doses(session: Session, parent: Parent) -> None:
    """Send each medicine reminder once, at its exact time (medicines sharing a time go in one message)."""
    now = parent_now(parent)
    late = timedelta(minutes=settings.medicine_late_minutes)
    meds, doses = MedicineDAO(session), MedicineDoseDAO(session)
    for hhmm in meds.dose_times(parent.id, now.date()):
        due = at_local(now.date(), hhmm, parent.timezone)
        if not (due <= now <= due + late) or doses.find(parent.id, now.date(), hhmm):
            continue
        due_meds = meds.due_at(parent.id, hhmm, now.date())
        dose = doses.add(
            MedicineDose(
                parent_id=parent.id,
                dose_date=now.date(),
                dose_time=hhmm,
                medicines=[medicine_label(m) for m in due_meds],
                critical=any(m.critical for m in due_meds),
                status="sent",
                sent_at=now_utc(),
            )
        )
        # The row is saved even if sending fails, so one failure is not retried every minute.
        _send_dose(session, parent, dose, followup=False)


# ── answers to medicine reminders ──────────────────────────────


def record_dose_answer(session: Session, parent: Parent, dose: MedicineDose, taken: bool) -> None:
    """The parent tapped Taken or Not yet. A "Not yet" after the follow-up counts as missed."""
    check = DailyCheckDAO(session).get_or_create(parent.id, dose.dose_date)
    names = set(dose.medicines)
    dose.answered_at = now_utc()
    if taken:
        dose.status = "taken"
        check.medicines_taken = sorted(set(check.medicines_taken) | names)
        check.medicines_missed = sorted(set(check.medicines_missed) - names)
        return
    check.medicines_missed = sorted(set(check.medicines_missed) | names)
    if dose.followup_sent_at is None:
        dose.status = "not_yet"
    else:
        _mark_missed(session, parent, dose)


def _mark_missed(session: Session, parent: Parent, dose: MedicineDose) -> None:
    dose.status = "missed"
    check = DailyCheckDAO(session).get_or_create(parent.id, dose.dose_date)
    check.medicines_missed = sorted(set(check.medicines_missed) | set(dose.medicines))
    if dose.critical:
        critical = [
            medicine_label(m) for m in MedicineDAO(session).due_at(parent.id, dose.dose_time, dose.dose_date) if m.critical
        ] or dose.medicines  # medicines may have been edited since the reminder went out
        alert_service.raise_alert(
            session, parent, "HIGH",
            prompt.MISSED_CRITICAL_REASON.format(call_name=parent.call_name, medicines=", ".join(critical)),
        )


# ── scheduled jobs ─────────────────────────────────────────────


def run_due_checkins() -> None:
    with get_session() as session:
        for parent in ParentDAO(session).list_active():
            now = parent_now(parent)
            due = at_local(now.date(), parent.checkin_time, parent.timezone)
            if now < due or now - due > LATE_LIMIT:
                continue
            if is_same_local_day(parent.last_checkin_sent_at, parent.timezone, now.date()):
                continue
            try:
                send_checkin(session, parent)
                session.commit()
            except Exception as exc:
                session.rollback()
                log.exception("Check-in failed for %s", parent.id)
                notify_admin(f"Morning check-in FAILED for {parent.name} ({parent.whatsapp}): {exc!r}")


def run_medicine_reminders() -> None:
    with get_session() as session:
        for parent in ParentDAO(session).list_active():
            try:
                send_due_doses(session, parent)
                session.commit()
            except Exception as exc:
                session.rollback()
                log.exception("Medicine reminder failed for %s", parent.id)
                notify_admin(f"Medicine reminder FAILED for {parent.name} ({parent.whatsapp}): {exc!r}")


def run_medicine_followups() -> None:
    """30 min without "Taken" → one follow-up. 30 min after the follow-up → missed (family alerted if critical)."""
    wait = timedelta(minutes=settings.medicine_followup_minutes)
    now = now_utc()
    with get_session() as session:
        doses = MedicineDoseDAO(session)
        for dose in doses.awaiting_answer():
            parent = session.get(Parent, dose.parent_id)
            since = dose.answered_at if dose.status == "not_yet" else dose.sent_at
            if parent is None or not parent.is_active or since is None or now - since < wait:
                continue
            try:
                dose.followup_sent_at = now
                _send_dose(session, parent, dose, followup=True)
                session.commit()
            except Exception:
                session.rollback()
                log.exception("Medicine follow-up failed for %s", dose.parent_id)
        for dose in doses.unanswered_after_followup():
            parent = session.get(Parent, dose.parent_id)
            if parent is None or now - dose.followup_sent_at < wait:
                continue
            _mark_missed(session, parent, dose)
            session.commit()


def run_followups() -> None:
    """N hours after the good-morning message with no reply at all: alert the child."""
    wait = timedelta(hours=settings.no_reply_alert_hours)
    with get_session() as session:
        checks = DailyCheckDAO(session)
        for parent in ParentDAO(session).list_active():
            today = parent_today(parent)
            sent = parent.last_checkin_sent_at
            if not is_same_local_day(sent, parent.timezone, today) or now_utc() - sent < wait:
                continue
            check = checks.find(parent.id, today)
            if check is None or check.followup_alerted or check.replied:
                continue
            reason = prompt.NO_REPLY_REASON.format(call_name=parent.call_name, hours=settings.no_reply_alert_hours)
            alert_service.raise_alert(session, parent, "HIGH", reason)
            check.followup_alerted = True
            session.commit()
