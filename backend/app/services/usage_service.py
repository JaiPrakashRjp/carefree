"""Records tokens, time and cost of every Gemini call, and links each call to the family, parent and message.

Callers wrap their work in `track(family_id, parent_id)`; ai_service calls `record(...)` after each Gemini call;
conversation_service calls `attach(message_id)` when it sends the message those calls produced.
Saving usage never breaks the real work: failures are only logged.
"""

import logging
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field

from app import pricing
from app.db import get_session
from app.models import AIUsage
from app.services import fx_service

log = logging.getLogger(__name__)


@dataclass
class _Scope:
    family_id: uuid.UUID | None
    parent_id: uuid.UUID | None
    pending: list[AIUsage] = field(default_factory=list)  # calls not yet linked to a message


_scope: ContextVar[_Scope | None] = ContextVar("ai_usage_scope", default=None)


@contextmanager
def track(family_id: uuid.UUID | None, parent_id: uuid.UUID | None = None) -> Iterator[None]:
    """Gemini calls made inside this block are counted for this family / parent."""
    scope = _Scope(family_id, parent_id)
    token = _scope.set(scope)
    try:
        yield
    finally:
        _scope.reset(token)
        _save(scope.pending)  # calls that produced no message (e.g. a profile) are still counted


def record(*, purpose: str, model: str, text_in: int, audio_in: int, out: int, thinking: int, duration_ms: int) -> None:
    scope = _scope.get()
    row = AIUsage(
        family_id=scope.family_id if scope else None,
        parent_id=scope.parent_id if scope else None,
        purpose=purpose,
        model=model,
        text_in_tokens=text_in,
        audio_in_tokens=audio_in,
        out_tokens=out,
        thinking_tokens=thinking,
        cost_usd=round(pricing.cost_usd(model, text_in, audio_in, out), 6),
        usd_to_inr=_rate(),
        duration_ms=duration_ms,
    )
    log.info(
        "AI %s %s: in %d (+%d audio), out %d, %dms, $%.6f",
        purpose, model, text_in, audio_in, out, duration_ms, row.cost_usd,
    )
    if scope:
        scope.pending.append(row)
    else:
        _save([row])


def _rate() -> float | None:
    try:
        return fx_service.usd_to_inr()
    except Exception:
        log.exception("Could not get the USD→INR rate")
        return None


def attach(message_id: uuid.UUID) -> None:
    """The message just sent was made by the Gemini calls so far: link them to it and save."""
    scope = _scope.get()
    if not scope or not scope.pending:
        return
    for row in scope.pending:
        row.message_id = message_id
    _save(scope.pending)
    scope.pending = []


def _save(rows: list[AIUsage]) -> None:
    if not rows:
        return
    try:
        with get_session() as session:  # own transaction: kept even if the caller's work rolls back
            session.add_all(rows)
    except Exception:
        log.exception("Could not save AI usage (%d calls)", len(rows))
