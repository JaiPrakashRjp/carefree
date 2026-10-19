"""Staff API: families and their full conversation history. Requires login (super_admin or admin)."""

import logging
import uuid
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.dao import FamilyDAO, MessageDAO, UsageDAO
from app.config import settings
from app.db import get_session
from app.models import Family, Message, Parent, User
from app.routes.deps import any_staff, super_admin_only
from app.routes.usage_routes import ai_call_out
from app.schemas.conversation import (
    ConversationDay, ConversationOut, FamilyOut, MessageOut, MessageRow, MessageTable, ParentBrief,
)
from app.services import signup_service
from app.services.monitoring_service import notify_admin

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(any_staff)])

DAY_QUERY = Query(default=None, description="Only this day (YYYY-MM-DD, India time)")


def _day_range(day: date | None) -> tuple[datetime | None, datetime | None]:
    """A calendar day in India time as a [start, end) UTC-aware range."""
    if day is None:
        return None, None
    start = datetime.combine(day, time.min, tzinfo=ZoneInfo(settings.parent_timezone))
    return start, start + timedelta(days=1)


def _parent_brief(p: Parent) -> ParentBrief:
    state = "stopped" if p.stopped_at else "active" if p.consent_at else "awaiting_consent"
    return ParentBrief(
        id=p.id, name=p.name, call_name=p.call_name, whatsapp=p.whatsapp,
        language=p.language, status=state, last_inbound_at=p.last_inbound_at,
    )


def _messages_out(session: Session, rows: list[Message]) -> list[MessageOut]:
    """Messages with the Gemini calls that made them (model, tokens, time, cost)."""
    calls = UsageDAO(session).for_messages([m.id for m in rows])
    return [
        MessageOut.model_validate(m).model_copy(update={"ai_calls": [ai_call_out(u) for u in calls.get(m.id, [])]})
        for m in rows
    ]


def _family_out(f: Family) -> FamilyOut:
    return FamilyOut(
        id=f.id, child_name=f.child_name, relation=f.relation, whatsapp=f.whatsapp, country=f.country,
        timezone=f.timezone, created_at=f.created_at, parents=[_parent_brief(p) for p in f.parents],
    )


@router.get("/families", response_model=list[FamilyOut])
def list_families() -> list[FamilyOut]:
    with get_session() as session:
        families = session.scalars(select(Family).order_by(Family.created_at.desc()))
        return [_family_out(f) for f in families]


@router.get("/messages", response_model=MessageTable)
def all_messages(
    family_id: uuid.UUID | None = Query(default=None),
    parent_id: uuid.UUID | None = Query(default=None),
    direction: str | None = Query(default=None, pattern="^(inbound|outbound)$"),
    day: date | None = DAY_QUERY,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
) -> MessageTable:
    """Every WhatsApp message across all families, newest first (the "All conversations" table)."""
    start, end = _day_range(day)
    with get_session() as session:
        rows = MessageDAO(session).search(
            family_id=family_id, parent_id=parent_id, direction=direction,
            start=start, end=end, limit=limit + 1, offset=offset,
        )
        page = rows[:limit]
        family_ids = {m.family_id for m in page}
        parent_ids = {m.parent_id for m in page if m.parent_id}
        families = {f.id: f.child_name for f in session.scalars(select(Family).where(Family.id.in_(family_ids)))} if family_ids else {}
        parents = {p.id: p.call_name for p in session.scalars(select(Parent).where(Parent.id.in_(parent_ids)))} if parent_ids else {}
        return MessageTable(
            messages=[
                MessageRow(
                    **m.model_dump(),
                    family_name=families.get(m.family_id, "?"),
                    parent_name=parents.get(m.parent_id) if m.parent_id else None,
                )
                for m in _messages_out(session, page)
            ],
            has_more=len(rows) > limit,
        )


@router.get("/families/{family_id}/conversation", response_model=ConversationOut)
def family_conversation(
    family_id: uuid.UUID,
    before: datetime | None = Query(default=None, description="Load messages older than this time"),
    day: date | None = DAY_QUERY,
    limit: int = Query(default=200, ge=1, le=500),
) -> ConversationOut:
    """Everything for one account: all parents, the child and the emergency contacts."""
    with get_session() as session:
        family = FamilyDAO(session).get(family_id)
        if family is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Family not found")
        start, end = _day_range(day)
        rows = MessageDAO(session).history(family_id=family_id, before=before, start=start, end=end, limit=limit + 1)
        return ConversationOut(
            family=_family_out(family),
            parent=None,
            messages=_messages_out(session, rows[-limit:]),
            has_more=len(rows) > limit,
        )


@router.get("/parents/{parent_id}/conversation", response_model=ConversationOut)
def parent_conversation(
    parent_id: uuid.UUID,
    before: datetime | None = Query(default=None, description="Load messages older than this time"),
    day: date | None = DAY_QUERY,
    limit: int = Query(default=200, ge=1, le=500),
) -> ConversationOut:
    """One parent's full history: their chats plus every alert / summary sent to the family about them."""
    with get_session() as session:
        parent = session.get(Parent, parent_id)
        if parent is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Parent not found")
        start, end = _day_range(day)
        rows = MessageDAO(session).history(parent_id=parent_id, before=before, start=start, end=end, limit=limit + 1)
        return ConversationOut(
            family=_family_out(parent.family),
            parent=_parent_brief(parent),
            messages=_messages_out(session, rows[-limit:]),
            has_more=len(rows) > limit,
        )


@router.post("/parents/{parent_id}/resend-invites")
def resend_invites(parent_id: uuid.UUID) -> dict[str, int]:
    """Re-send the consent request (if still awaiting) and invites to pending emergency contacts."""
    with get_session() as session:
        parent = session.get(Parent, parent_id)
        if parent is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Parent not found")
        sent = signup_service.send_invites(session, parent)
        log.info("Invites re-sent for parent %s: %s", parent_id, sent)
        return sent


@router.delete("/parents/{parent_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_parent(parent_id: uuid.UUID, staff: User = Depends(super_admin_only)) -> Response:
    """Super admin only: delete a parent and everything about them (medicines, check-ins, alerts, messages).
    The family stays. AI usage rows are kept for the cost report. Nobody is messaged."""
    with get_session() as session:
        parent = session.get(Parent, parent_id)
        if parent is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Parent not found")
        name, family_name = parent.name, parent.family.child_name
        session.delete(parent)
    log.warning("Parent %s (%s) deleted by %s", parent_id, name, staff.email)
    notify_admin(f"🗑️ {staff.email} deleted parent {name} ({family_name}'s family)")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/families/{family_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_family(family_id: uuid.UUID, staff: User = Depends(super_admin_only)) -> Response:
    """Super admin only: delete a family, all its parents, emergency contacts and messages. Nobody is messaged."""
    with get_session() as session:
        family = FamilyDAO(session).get(family_id)
        if family is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Family not found")
        name, parents = family.child_name, len(family.parents)
        session.delete(family)
    log.warning("Family %s (%s, %d parent(s)) deleted by %s", family_id, name, parents, staff.email)
    notify_admin(f"🗑️ {staff.email} deleted {name}'s family ({parents} parent(s))")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/families/{family_id}/conversation/days", response_model=list[ConversationDay])
def family_conversation_days(family_id: uuid.UUID) -> list[ConversationDay]:
    with get_session() as session:
        rows = MessageDAO(session).days(tz=settings.parent_timezone, family_id=family_id)
        return [ConversationDay(day=d, count=n) for d, n in rows]


@router.get("/parents/{parent_id}/conversation/days", response_model=list[ConversationDay])
def parent_conversation_days(parent_id: uuid.UUID) -> list[ConversationDay]:
    with get_session() as session:
        rows = MessageDAO(session).days(tz=settings.parent_timezone, parent_id=parent_id)
        return [ConversationDay(day=d, count=n) for d, n in rows]
