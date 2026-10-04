import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, Index, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.models._types import created_at, uuid_pk


class Message(Base):
    """Full conversation history: every WhatsApp message in or out, for every family.

    family_id  — always set: the account (child) the conversation belongs to.
    parent_id  — the parent the message is about (null only for family-level messages).
    party      — who we were talking to: parent | child | contact.
    """

    __tablename__ = "messages"
    __table_args__ = (
        Index("ix_messages_family_created", "family_id", "created_at"),
        Index("ix_messages_parent_created", "parent_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    family_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("families.id", ondelete="CASCADE"))
    parent_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("parents.id", ondelete="CASCADE"))
    party: Mapped[str] = mapped_column(String(10))  # parent | child | contact
    phone: Mapped[str | None] = mapped_column(String(20))
    direction: Mapped[str] = mapped_column(String(10))  # inbound | outbound
    kind: Mapped[str] = mapped_column(String(10))  # text | voice | button | template
    content: Mapped[str | None] = mapped_column(Text)
    transcript: Mapped[str | None] = mapped_column(Text)  # what the parent said in a voice note
    status: Mapped[str] = mapped_column(String(10), default="sent")  # received | sent | delivered | read | failed
    error: Mapped[str | None] = mapped_column(Text)  # why WhatsApp could not deliver it (from status webhooks)
    wa_message_id: Mapped[str | None] = mapped_column(String(128), index=True)
    created_at: Mapped[datetime] = created_at()
