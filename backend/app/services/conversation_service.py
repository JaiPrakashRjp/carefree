"""Send-and-record: every WhatsApp message goes through here so the full history is kept per family and parent.

Use these functions instead of calling whatsapp_service directly from other services.
"""

import logging
import uuid
from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy.orm import Session

from app.dao import MessageDAO
from app.models import Contact, Message, Parent
from app.services import usage_service
from app.services.voice_service import send_spoken as _send_spoken
from app.services.whatsapp_service import whatsapp
from app.utils import now_utc

log = logging.getLogger(__name__)

WINDOW = timedelta(hours=23, minutes=30)  # stay safely inside WhatsApp's 24h customer-service window


@dataclass(frozen=True)
class Party:
    """Who we are talking to, and which family / parent the conversation belongs to."""

    family_id: uuid.UUID
    parent_id: uuid.UUID | None
    role: str  # parent | child | contact
    phone: str
    name: str


def parent_party(parent: Parent) -> Party:
    return Party(parent.family_id, parent.id, "parent", parent.whatsapp, parent.call_name)


def child_party(parent: Parent) -> Party:
    """The child (account owner), in the context of one parent."""
    family = parent.family
    return Party(family.id, parent.id, "child", family.whatsapp, family.child_name)


def contact_party(contact: Contact, parent: Parent | None) -> Party:
    return Party(contact.family_id, parent.id if parent else None, "contact", contact.phone, contact.name)


def window_open(session: Session, party: "Party") -> bool:
    """True if this person messaged us in the last ~24h, so we may send normal (non-template) messages."""
    last = MessageDAO(session).last_inbound_at(party.phone)
    return last is not None and now_utc() - last < WINDOW


# ── recording ──────────────────────────────────────────────────


def _record(session: Session, party: Party, *, direction: str, kind: str, content: str | None,
            status: str, wa_id: str | None = None, transcript: str | None = None) -> Message:
    # Who / what kind / result only: the message text stays in the database, not in the logs.
    log.log(
        logging.WARNING if status == "failed" else logging.INFO,
        "WhatsApp %s %s %s %s (%s, family %s) %s%s",
        "IN " if direction == "inbound" else "OUT", kind, "from" if direction == "inbound" else "to",
        party.phone, party.role, party.family_id, status, f" [{wa_id}]" if wa_id else "",
    )
    return MessageDAO(session).log(
        family_id=party.family_id,
        parent_id=party.parent_id,
        party=party.role,
        phone=party.phone,
        direction=direction,
        kind=kind,
        content=content,
        transcript=transcript,
        status=status,
        wa_message_id=wa_id,
    )


def record_inbound(session: Session, party: Party, kind: str, content: str | None, wa_id: str | None) -> Message:
    return _record(session, party, direction="inbound", kind=kind, content=content, status="received", wa_id=wa_id)


def _send(session: Session, party: Party, kind: str, content: str, send_fn, from_ai: bool = False) -> str:
    """Runs send_fn(); records the message as sent or failed. Re-raises failures for the caller.
    from_ai: the message was written by Gemini, so the AI calls that made it are linked to it (tokens and cost)."""
    try:
        result = send_fn()
    except Exception as exc:
        log.warning("WhatsApp send of %s to %s failed: %s", kind, party.phone, exc)
        message = _record(session, party, direction="outbound", kind=kind, content=content, status="failed")
        if from_ai:
            usage_service.attach(message.id)
        raise
    wa_id, kind = result if isinstance(result, tuple) else (result, kind)
    message = _record(session, party, direction="outbound", kind=kind, content=content, status="sent", wa_id=wa_id)
    if from_ai:
        usage_service.attach(message.id)
    return wa_id


# ── sending ────────────────────────────────────────────────────


def send_text(session: Session, party: Party, body: str, from_ai: bool = False) -> str:
    return _send(session, party, "text", body, lambda: whatsapp.send_text(party.phone, body), from_ai)


def send_buttons(session: Session, party: Party, body: str, buttons: list[tuple[str, str]]) -> str:
    content = f"{body}\n[{' | '.join(title for _, title in buttons)}]"
    return _send(session, party, "button", content, lambda: whatsapp.send_buttons(party.phone, body, buttons))


def send_template(session: Session, party: Party, name: str, params: list[str],
                  button_payloads: list[str] | None = None, from_ai: bool = False) -> str:
    content = f"[{name}] " + " | ".join(params)
    return _send(
        session, party, "template", content,
        lambda: whatsapp.send_template(party.phone, name, params, button_payloads=button_payloads),
        from_ai,
    )


def send_spoken(session: Session, party: Party, text: str) -> str:
    """Voice note with automatic text fallback; recorded as 'voice' or 'text' accordingly.
    Always AI-made: the text (reply / greeting) and the voice both come from Gemini."""
    return _send(session, party, "voice", text, lambda: _send_spoken(party.phone, text), from_ai=True)


def try_send_text(session: Session, party: Party, body: str, from_ai: bool = False) -> bool:
    """For non-critical notices: failure is recorded and logged, never raised."""
    try:
        send_text(session, party, body, from_ai)
        return True
    except Exception:
        log.warning("Could not message %s %s (outside 24h window?)", party.role, party.phone)
        return False
