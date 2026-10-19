"""Emergency alerts and the escalation chain: child → contacts by priority → founder.

URGENT alerts escalate every ESCALATION_WAIT_MINUTES until someone replies OK / taps "I'm handling it".
HIGH alerts notify the child once (no escalation).
"""

import logging
import uuid
from datetime import timedelta

from sqlalchemy.orm import Session

from app import prompt
from app.config import settings
from app.dao import AlertDAO, ContactDAO
from app.models import FOUNDER_STEP, Alert, Parent
from app.services import conversation_service as convo
from app.services import usage_service
from app.services.conversation_service import Party
from app.services.monitoring_service import notify_admin
from app.services.whatsapp_service import whatsapp
from app.utils import now_utc

log = logging.getLogger(__name__)

DUPLICATE_WINDOW = timedelta(hours=1)
ACK_PREFIX = "ack_"


def _chain(session: Session, parent: Parent) -> list[Party]:
    """Step 0 = child, steps 1..n = emergency contacts in priority order."""
    contacts = ContactDAO(session).list_for_family(parent.family_id)
    return [convo.child_party(parent)] + [convo.contact_party(c, parent) for c in contacts]


def _send_alert(session: Session, party: Party, parent: Parent, alert: Alert) -> None:
    hospital = " ".join(filter(None, [parent.hospital_name, parent.hospital_phone])) or "not provided"
    params = [alert.level, parent.name, alert.reason, parent.address, hospital]
    text = prompt.ALERT_TEXT.format(
        level=alert.level, parent_name=parent.name, reason=alert.reason, address=parent.address, hospital=hospital
    )
    if convo.window_open(session, party):
        try:
            convo.send_buttons(session, party, text, [(f"{ACK_PREFIX}{alert.id}", prompt.ALERT_ACK_BUTTON_TITLE)])
            return
        except Exception:
            log.exception("Alert buttons failed to %s; trying template", party.phone)
    try:
        convo.send_template(
            session, party, settings.wa_template_alert, params, button_payloads=[f"{ACK_PREFIX}{alert.id}"]
        )
        return
    except Exception:
        log.exception("Alert template failed to %s; trying plain text", party.phone)
    if not convo.try_send_text(session, party, text):
        notify_admin(f"Could NOT deliver {alert.level} alert for {parent.name} to {party.name} ({party.phone})")


def raise_alert(session: Session, parent: Parent, level: str, reason: str, dedupe: bool = True) -> Alert | None:
    """Create an alert and notify step 0 (the child). Skips duplicates of the same level within an hour,
    unless `dedupe` is False (e.g. each missed medicine is its own alert)."""
    dao = AlertDAO(session)
    now = now_utc()
    for existing in dao.open_for_parents([parent.id]) if dedupe else []:
        if existing.level == level and now - existing.created_at < DUPLICATE_WINDOW:
            log.info("Duplicate %s alert for %s skipped", level, parent.id)
            return None

    alert = dao.add(Alert(parent_id=parent.id, level=level, reason=reason, step=0, last_step_at=now))
    _send_alert(session, _chain(session, parent)[0], parent, alert)

    if level == "URGENT":
        notify_admin(f"🚨 URGENT: {parent.name} ({parent.whatsapp}): {reason}. Escalation started.")
    else:
        # HIGH alerts are informational: delivered once, no escalation.
        dao.acknowledge(alert, by="auto (HIGH, child notified)", at=now)
    return alert


def escalate_due(session: Session) -> None:
    """Scheduled every minute: move unacknowledged URGENT alerts to the next person."""
    dao = AlertDAO(session)
    now = now_utc()
    wait = timedelta(minutes=settings.escalation_wait_minutes)
    for alert in dao.list_open():
        if alert.level != "URGENT" or alert.step == FOUNDER_STEP or now - alert.last_step_at < wait:
            continue
        parent = session.get(Parent, alert.parent_id)
        chain = _chain(session, parent)
        next_step = alert.step + 1
        if next_step < len(chain):
            _send_alert(session, chain[next_step], parent, alert)
            dao.advance(alert, next_step, now)
        else:
            notify_admin(
                f"🚨🚨 NOBODY acknowledged URGENT alert for {parent.name} ({parent.whatsapp}).\n"
                f"Reason: {alert.reason}\nAddress: {parent.address}\nCALL THE FAMILY / CONTACTS NOW."
            )
            dao.advance(alert, FOUNDER_STEP, now)


def acknowledge(session: Session, alert: Alert, by_name: str, by_phone: str) -> None:
    # HIGH alerts are auto-closed when sent; a person tapping "I'm handling it" still counts.
    if alert.acknowledged_at is not None and not (alert.acknowledged_by or "").startswith("auto"):
        return
    AlertDAO(session).acknowledge(alert, by=f"{by_name} ({by_phone})", at=now_utc())
    parent = session.get(Parent, alert.parent_id)
    chain = _chain(session, parent)
    reached = chain if alert.step == FOUNDER_STEP else chain[: alert.step + 1]
    handled = prompt.ALERT_HANDLED_TEXT.format(handler=by_name, parent_name=parent.name)
    for party in reached:
        if party.phone != by_phone:
            convo.try_send_text(session, party, handled)

    acknowledger = next((p for p in chain if p.phone == by_phone), None)
    if acknowledger:
        convo.try_send_text(session, acknowledger, prompt.ALERT_ACK_THANKS)
    else:  # founder: not part of the family conversation
        try:
            whatsapp.send_text(by_phone, prompt.ALERT_ACK_THANKS)
        except Exception:
            log.warning("Could not thank %s", by_phone)
    _tell_parent_handled(session, parent, by_name)
    notify_admin(handled)


def _tell_parent_handled(session: Session, parent: Parent, handler: str) -> None:
    """Reassure the parent, in their language, that the family has seen their message."""
    from app.services.ai_service import ai  # local import keeps alert_service light for the scheduler

    text = prompt.PARENT_HANDLED_TEXT.format(call_name=parent.call_name, handler=handler.strip())
    with usage_service.track(parent.family_id, parent.id):
        try:
            text = ai.translate(text, parent.language)
        except Exception:
            log.warning("Could not translate handled notice; sending in English")
        convo.try_send_text(session, convo.parent_party(parent), text, from_ai=True)


def acknowledge_from(
    session: Session, by_name: str, by_phone: str, parent_ids: list[uuid.UUID], alert_id: str | None
) -> Alert | None:
    """Acknowledge a specific alert (button payload) or the newest open alert for these parents ("OK" text).
    Returns the acknowledged alert, or None."""
    dao = AlertDAO(session)
    if alert_id:
        try:
            alert = dao.get(uuid.UUID(alert_id))
        except ValueError:
            alert = None
        if alert and alert.parent_id in parent_ids:
            acknowledge(session, alert, by_name, by_phone)
            return alert
        return None
    open_alerts = dao.open_for_parents(parent_ids)
    if not open_alerts:
        return None
    acknowledge(session, open_alerts[0], by_name, by_phone)
    return open_alerts[0]
