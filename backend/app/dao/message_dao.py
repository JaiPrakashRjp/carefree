import uuid
from datetime import date, datetime

from sqlalchemy import func, select

from app.dao.base_dao import BaseDAO
from app.models import Message


class MessageDAO(BaseDAO[Message]):
    model = Message

    def log(
        self,
        *,
        family_id: uuid.UUID,
        parent_id: uuid.UUID | None,
        party: str,
        phone: str | None,
        direction: str,
        kind: str,
        content: str | None = None,
        transcript: str | None = None,
        status: str = "sent",
        wa_message_id: str | None = None,
    ) -> Message:
        return self.add(
            Message(
                family_id=family_id,
                parent_id=parent_id,
                party=party,
                phone=phone,
                direction=direction,
                kind=kind,
                content=content,
                transcript=transcript,
                status=status,
                wa_message_id=wa_message_id,
            )
        )

    def exists_wa_id(self, wa_message_id: str) -> bool:
        """WhatsApp can deliver the same webhook twice; used to skip duplicates."""
        if not wa_message_id:
            return False
        stmt = select(Message.id).where(Message.wa_message_id == wa_message_id, Message.direction == "inbound")
        return self.session.scalar(stmt) is not None

    def last_inbound_at(self, phone: str) -> datetime | None:
        """Last time this phone number messaged us (opens WhatsApp's 24h free-message window)."""
        stmt = select(func.max(Message.created_at)).where(Message.direction == "inbound", Message.phone == phone)
        return self.session.scalar(stmt)

    def get_outbound_by_wa_id(self, wa_message_id: str) -> Message | None:
        stmt = select(Message).where(Message.wa_message_id == wa_message_id, Message.direction == "outbound")
        return self.session.scalar(stmt)

    def history(
        self,
        *,
        family_id: uuid.UUID | None = None,
        parent_id: uuid.UUID | None = None,
        before: datetime | None = None,
        start: datetime | None = None,
        end: datetime | None = None,
        limit: int = 200,
    ) -> list[Message]:
        """Conversation for one parent or a whole family, oldest first. Page backwards with `before`."""
        stmt = select(Message)
        if parent_id is not None:
            stmt = stmt.where(Message.parent_id == parent_id)
        if family_id is not None:
            stmt = stmt.where(Message.family_id == family_id)
        if before is not None:
            stmt = stmt.where(Message.created_at < before)
        if start is not None:
            stmt = stmt.where(Message.created_at >= start)
        if end is not None:
            stmt = stmt.where(Message.created_at < end)
        rows = list(self.session.scalars(stmt.order_by(Message.created_at.desc()).limit(limit)))
        rows.reverse()
        return rows

    def search(
        self,
        *,
        family_id: uuid.UUID | None = None,
        parent_id: uuid.UUID | None = None,
        direction: str | None = None,
        start: datetime | None = None,
        end: datetime | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[Message]:
        """Every message across all families (staff table), newest first, with optional filters."""
        stmt = select(Message)
        if family_id is not None:
            stmt = stmt.where(Message.family_id == family_id)
        if parent_id is not None:
            stmt = stmt.where(Message.parent_id == parent_id)
        if direction is not None:
            stmt = stmt.where(Message.direction == direction)
        if start is not None:
            stmt = stmt.where(Message.created_at >= start)
        if end is not None:
            stmt = stmt.where(Message.created_at < end)
        stmt = stmt.order_by(Message.created_at.desc(), Message.id).offset(offset).limit(limit)
        return list(self.session.scalars(stmt))

    def days(
        self, *, tz: str, family_id: uuid.UUID | None = None, parent_id: uuid.UUID | None = None, limit: int = 90
    ) -> list[tuple[date, int]]:
        """Days (in the given time zone) that have messages, newest first, with message counts."""
        day = func.date(func.timezone(tz, Message.created_at))
        stmt = select(day, func.count()).group_by(day).order_by(day.desc()).limit(limit)
        if parent_id is not None:
            stmt = stmt.where(Message.parent_id == parent_id)
        if family_id is not None:
            stmt = stmt.where(Message.family_id == family_id)
        return [(d, n) for d, n in self.session.execute(stmt)]
