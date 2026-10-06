"""Handles every incoming WhatsApp message: from parents, emergency contacts, children or the founder."""

import logging
import re
import time
import uuid

from sqlalchemy.orm import Session

from app import prompt
from app.config import settings
from app.dao import AlertDAO, ContactDAO, DailyCheckDAO, FamilyDAO, MedicineDAO, MemoryDAO, MessageDAO, ParentDAO
from app.db import get_session
from app.models import DailyCheck, Message, Parent
from app.schemas import ReplyAnalysis
from app.services import alert_service, checkin_service, profile_service
from app.services import conversation_service as convo
from app.services.conversation_service import Party
from app.services.ai_service import ai
from app.services.monitoring_service import notify_admin
from app.services.whatsapp_service import whatsapp
from app.utils import normalise_text, now_utc, parent_today, to_e164

log = logging.getLogger(__name__)


# ── parsing ────────────────────────────────────────────────────


def _extract(msg: dict) -> tuple[str, str | None, str | None]:
    """Returns (kind, text_or_button_id, audio_media_id). kind: text | button | voice | other."""
    mtype = msg.get("type")
    if mtype == "text":
        return "text", msg["text"]["body"], None
    if mtype == "interactive":
        reply = msg["interactive"].get("button_reply") or msg["interactive"].get("list_reply") or {}
        return "button", reply.get("id"), None
    if mtype == "button":  # quick-reply button on a template
        return "button", msg["button"].get("payload"), None
    if mtype == "audio":
        return "voice", None, msg["audio"]["id"]
    return "other", None, None


def contains_danger_keyword(text: str) -> str | None:
    lowered = text.lower()
    for word in prompt.DANGER_KEYWORDS:
        pattern = rf"(?<!\w){re.escape(word.lower())}(?!\w)"
        if re.search(pattern, lowered):
            return word
    return None


def _is(text: str | None, keywords: list[str]) -> bool:
    return text is not None and normalise_text(text) in keywords


# ── entry point ────────────────────────────────────────────────


def handle_incoming(msg: dict) -> None:
    """Called in the background for each message in a webhook. Never raises."""
    try:
        phone = to_e164(msg["from"])
        with get_session() as session:
            if MessageDAO(session).exists_wa_id(msg.get("id", "")):
                return  # duplicate delivery
            parent = ParentDAO(session).get_by_whatsapp(phone)
            if parent:
                _handle_parent(session, parent, msg)
                return
            if _handle_contact_or_child(session, phone, msg):
                return
            log.info("Message from unknown number %s ignored", phone)
    except Exception as exc:
        log.exception("Failed to handle incoming message")
        notify_admin(f"Failed to handle incoming WhatsApp message from {msg.get('from')}: {exc!r}")


# ── delivery receipts ──────────────────────────────────────────

STATUS_RANK = {"sent": 1, "delivered": 2, "read": 3}


def handle_status(st: dict) -> None:
    """Update an outbound message with WhatsApp's delivery status. Failures are logged with Meta's reason."""
    try:
        status = st.get("status", "")
        errors = st.get("errors") or []
        reason = "; ".join(
            f"{e.get('code')}: {e.get('title') or e.get('message')}"
            + (f" ({e['error_data']['details']})" if e.get("error_data", {}).get("details") else "")
            for e in errors
        )
        # A receipt can arrive before we finish saving its message: wait briefly and retry.
        for _ in range(6):
            with get_session() as session:
                if MessageDAO(session).get_outbound_by_wa_id(st.get("id", "")) is not None:
                    break
            time.sleep(2)
        with get_session() as session:
            message = MessageDAO(session).get_outbound_by_wa_id(st.get("id", ""))
            if message is None:
                log.info("Status %s for unknown message %s %s", status, st.get("id"), reason)
                return
            if status == "failed":
                message.status, message.error = "failed", reason or "unknown error"
                log.warning("WhatsApp could NOT deliver to %s: %s", message.phone, message.error)
                notify_admin(f"Message to {message.phone} NOT delivered: {message.error}")
            elif STATUS_RANK.get(status, 0) > STATUS_RANK.get(message.status, 0):
                message.status = status
    except Exception:
        log.exception("Failed to handle status update")


# ── parents ────────────────────────────────────────────────────


def _handle_parent(session: Session, parent: Parent, msg: dict) -> None:
    kind, value, media_id = _extract(msg)
    me = convo.parent_party(parent)
    inbound = convo.record_inbound(session, me, kind, value, msg.get("id"))
    ParentDAO(session).mark_inbound(parent, now_utc())

    # The 🆘 button always works, whatever state the parent is in.
    if kind == "button" and value == "help":
        _help_pressed(session, parent)
        return

    if parent.consent_at is None or parent.stopped_at is not None:
        _handle_consent(session, parent, kind, value)
        return

    if (kind == "text" and _is(value, prompt.STOP_KEYWORDS)) or (kind == "button" and value == "consent_no"):
        _stop(session, parent)
        return

    check = DailyCheckDAO(session).get_or_create(parent.id, parent_today())
    check.replied = True

    if kind == "button":
        _handle_button(session, parent, check, value or "")
    elif kind == "text" and value:
        _analyse_and_respond(session, parent, check, inbound, text=value)
    elif kind == "voice" and media_id:
        audio = whatsapp.download_media(media_id)
        _analyse_and_respond(session, parent, check, inbound, audio=audio)

    # The window is open now: ask about medicines due in this slot (once per slot per day).
    try:
        checkin_service.ask_medicines(session, parent, checkin_service.current_slot())
    except Exception:
        log.exception("Could not ask medicines for %s", parent.id)


def _handle_consent(session: Session, parent: Parent, kind: str, value: str | None) -> None:
    family = parent.family
    if (kind == "button" and value == "consent_yes") or (kind == "text" and _is(value, prompt.YES_KEYWORDS)):
        ParentDAO(session).set_consent(parent, now_utc())
        # We promise "tomorrow morning", so treat today as already checked in.
        ParentDAO(session).mark_checkin_sent(parent, now_utc())
        convo.send_text(session, convo.parent_party(parent), prompt.PARENT_CONSENT_THANKS.format(call_name=parent.call_name))
        convo.try_send_text(session, convo.child_party(parent), prompt.CHILD_PARENT_CONSENTED_TEXT.format(call_name=parent.call_name))
        return
    if (kind == "button" and value == "consent_no") or (kind == "text" and _is(value, prompt.STOP_KEYWORDS)):
        _stop(session, parent)
        return
    # Anything else: ask again (the window is open because they just wrote to us).
    convo.send_buttons(
        session,
        convo.parent_party(parent),
        prompt.PARENT_CONSENT_TEXT.format(call_name=parent.call_name, child_name=family.child_name),
        [("consent_yes", "✅ Yes"), ("consent_no", "❌ No")],
    )


def _stop(session: Session, parent: Parent) -> None:
    ParentDAO(session).set_stopped(parent, now_utc())
    convo.send_text(session, convo.parent_party(parent), prompt.PARENT_STOPPED_TEXT.format(call_name=parent.call_name))
    convo.try_send_text(session, convo.child_party(parent), prompt.CHILD_PARENT_STOPPED_TEXT.format(call_name=parent.call_name))


def _help_pressed(session: Session, parent: Parent) -> None:
    alert_service.raise_alert(session, parent, "URGENT", f"{parent.call_name} pressed the 🆘 I need help button.")
    convo.send_text(
        session,
        convo.parent_party(parent),
        f"{parent.call_name}, we are informing your family right now. If it is an emergency, please call 112. 🙏",
    )


def _handle_button(session: Session, parent: Parent, check: DailyCheck, button_id: str) -> None:
    if button_id == "checkin_ok":
        checkin_service.send_greeting(session, parent)
        return
    match = re.fullmatch(r"med_(taken|notyet)_(morning|afternoon|night)", button_id)
    if not match:
        return
    status, slot = match.groups()
    names = [m.name for m in MedicineDAO(session).due_at(parent.id, slot)]
    if status == "taken":
        check.medicines_taken = sorted(set(check.medicines_taken) | set(names))
        check.medicines_missed = sorted(set(check.medicines_missed) - set(names))
        convo.send_text(session, convo.parent_party(parent), f"Very good {parent.call_name} 👍")
    else:
        check.medicines_missed = sorted(set(check.medicines_missed) | set(names))
        convo.send_text(session, convo.parent_party(parent), f"Okay {parent.call_name}, please take it when you can 🙏")


def _analyse_and_respond(
    session: Session,
    parent: Parent,
    check: DailyCheck,
    inbound: Message,
    text: str | None = None,
    audio: tuple[bytes, str] | None = None,
) -> None:
    profile = profile_service.get_profile(session, parent)
    medicines = [f"{m.name} ({', '.join(m.times)}){' CRITICAL' if m.critical else ''}"
                 for m in MedicineDAO(session).list_for_parent(parent.id)]
    memories = [m.fact for m in MemoryDAO(session).recent(parent.id)]
    conversation = _recent_conversation(session, parent, exclude_id=inbound.id)

    try:
        result = ai.understand_reply(
            profile, medicines, memories, parent_today().isoformat(),
            audio=audio, text=text, child_name=parent.family.child_name.strip(), conversation=conversation,
        )
    except Exception:
        log.exception("AI could not understand reply from %s", parent.id)
        notify_admin(f"AI failed on a reply from {parent.name}. Please check it manually.")
        result = ReplyAnalysis(transcript=text or "", reply_text=f"Thank you {parent.call_name} 🙏")

    # Keyword safety net on top of the AI: never miss an obvious emergency.
    keyword = contains_danger_keyword(f"{text or ''} {result.transcript}")
    if keyword and result.danger_level != "URGENT":
        result.danger_level = "URGENT"
        result.danger_reason = result.danger_reason or f'{parent.call_name} said "{keyword}".'

    inbound.transcript = result.transcript or None

    _merge_into_check(check, result)
    MemoryDAO(session).add_many(parent.id, result.new_memories)

    if result.wants_to_stop:
        _stop(session, parent)
        return

    if result.family_request:
        _forward_to_family(session, parent, result.family_request, result.transcript or text or "")

    if result.danger_level in ("URGENT", "HIGH"):
        alert_service.raise_alert(session, parent, result.danger_level, result.danger_reason or "Possible problem reported.")

    if result.reply_text:
        convo.send_spoken(session, convo.parent_party(parent), result.reply_text)


CONTEXT_MESSAGES = 10  # how many earlier messages the AI sees


def _recent_conversation(session: Session, parent: Parent, exclude_id: uuid.UUID) -> str:
    """Last few messages between the parent and ParentVox, as plain lines for the AI prompt."""
    lines = []
    for m in MessageDAO(session).history(parent_id=parent.id, limit=CONTEXT_MESSAGES + 1):
        if m.id == exclude_id or m.party != "parent" or m.status == "failed":
            continue
        text = (m.transcript or m.content or "").replace("\n", " ").strip()
        if not text or text.startswith(("consent_", "med_", "checkin_", "ack_", "child_welcome_")) or text == "help":
            continue  # button ids carry no conversational meaning
        who = parent.call_name if m.direction == "inbound" else "ParentVox"
        lines.append(f"- {who}: {text[:300]}")
    return "\n".join(lines[-CONTEXT_MESSAGES:])


def _forward_to_family(session: Session, parent: Parent, request: str, transcript: str) -> None:
    """The parent asked us to pass something to their child: send it right away (never just promise it)."""
    child = convo.child_party(parent)
    body = prompt.FAMILY_REQUEST_TEXT.format(call_name=parent.call_name, request=request, transcript=transcript[:300])
    if convo.window_open(session, child) and convo.try_send_text(session, child, body):
        return
    # Outside the 24h window only an approved template reaches them, so reuse the alert template.
    try:
        convo.send_template(
            session, child, settings.wa_template_alert,
            ["MESSAGE", parent.name, f"{parent.call_name} asked: {request}", parent.address, "-"],
        )
    except Exception:
        notify_admin(f"Could not pass {parent.name}'s message to {child.name} ({child.phone}): {request}")


def _merge_into_check(check: DailyCheck, r: ReplyAnalysis) -> None:
    check.sleep = r.sleep or check.sleep
    check.food = r.food or check.food
    check.pain = r.pain or check.pain
    check.mood = r.mood or check.mood
    if r.notes:
        check.notes = f"{check.notes}; {r.notes}" if check.notes else r.notes
    check.medicines_taken = sorted(set(check.medicines_taken) | set(r.medicines_taken))
    check.medicines_missed = sorted((set(check.medicines_missed) | set(r.medicines_missed)) - set(check.medicines_taken))


# ── contacts, children, founder ────────────────────────────────


def _handle_contact_or_child(session: Session, phone: str, msg: dict) -> bool:
    kind, value, _ = _extract(msg)
    alert_id = (
        value[len(alert_service.ACK_PREFIX):]
        if kind == "button" and value and value.startswith(alert_service.ACK_PREFIX)
        else None
    )
    is_ack = alert_id is not None or (kind == "text" and _is(value, prompt.ACK_KEYWORDS))

    family = FamilyDAO(session).get_by_whatsapp(phone)
    contacts = ContactDAO(session).list_by_phone(phone)

    # Founder can acknowledge any alert by tapping its button (founder messages are not family history).
    if phone == settings.admin_whatsapp and alert_id and not (family or contacts):
        alert_uuid = _uuid_or_none(alert_id)
        alert = AlertDAO(session).get(alert_uuid) if alert_uuid else None
        if alert:
            alert_service.acknowledge(session, alert, "ParentVox team", phone)
        return True

    if not (family or contacts):
        return False

    # Record the message in every family conversation this number belongs to.
    senders: list[Party] = []
    if family:
        senders.append(Party(family.id, None, "child", phone, family.child_name))
    senders += [Party(c.family_id, None, "contact", phone, c.name) for c in contacts]
    recorded = [convo.record_inbound(session, s, kind, value, msg.get("id")) for s in senders]

    if is_ack:
        parent_ids = [p.id for p in family.parents] if family else []
        for c in contacts:
            parent_ids += [p.id for p in c.family.parents]
        alert = alert_service.acknowledge_from(session, senders[0].name, phone, parent_ids, alert_id)
        if alert:
            for message in recorded:  # attach the reply to the parent the alert was about
                parent = session.get(Parent, alert.parent_id)
                if parent and message.family_id == parent.family_id:
                    message.parent_id = parent.id
            return True

    # Child confirming the welcome message: from now on we can send them updates.
    if family and kind == "button" and value == "child_welcome_yes":
        parent = family.parents[0] if family.parents else None
        convo.try_send_text(
            session,
            Party(family.id, parent.id if parent else None, "child", phone, family.child_name),
            prompt.CHILD_WELCOME_THANKS.format(
                child_name=family.child_name, call_name=parent.call_name if parent else "your parent"
            ),
        )
        return True

    # Emergency contact accepting the invite.
    if contacts and ((kind == "button" and value == "contact_yes") or (kind == "text" and _is(value, prompt.YES_KEYWORDS))):
        for c in contacts:
            if c.consent_status != "pending":
                continue
            ContactDAO(session).set_consent(c, "accepted")
            parent = c.family.parents[0] if c.family.parents else None
            convo.try_send_text(
                session,
                convo.contact_party(c, parent),
                prompt.CONTACT_ACCEPTED_TEXT.format(
                    contact_name=c.name, parent_name=parent.name if parent else "your family member"
                ),
            )
    return True


def _uuid_or_none(value: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(value)
    except ValueError:
        return None
