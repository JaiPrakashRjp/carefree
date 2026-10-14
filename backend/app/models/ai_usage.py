import uuid
from datetime import datetime

from sqlalchemy import Index, Integer, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.models._types import created_at, uuid_pk


class AIUsage(Base):
    """One Gemini call: what it was for, which model, tokens in/out, time taken and cost.

    No foreign keys on purpose: rows are saved in their own transaction (the money is spent even if the
    caller's work rolls back), sometimes before the parent or message they belong to is committed.
    message_id — the WhatsApp message this call produced (e.g. the voice reply), when there is one.
    """

    __tablename__ = "ai_usage"
    __table_args__ = (
        Index("ix_ai_usage_created", "created_at"),
        Index("ix_ai_usage_message", "message_id"),
        Index("ix_ai_usage_parent_created", "parent_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    family_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    parent_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    message_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    purpose: Mapped[str] = mapped_column(String(20))  # reply | greeting | summary | profile | translate | voice
    model: Mapped[str] = mapped_column(String(80))
    text_in_tokens: Mapped[int] = mapped_column(Integer, default=0)
    audio_in_tokens: Mapped[int] = mapped_column(Integer, default=0)
    out_tokens: Mapped[int] = mapped_column(Integer, default=0)  # answer + thinking (both billed as output)
    thinking_tokens: Mapped[int] = mapped_column(Integer, default=0)  # the thinking part of out_tokens
    cost_usd: Mapped[float] = mapped_column(Numeric(12, 6), default=0)
    usd_to_inr: Mapped[float | None] = mapped_column(Numeric(10, 4))  # live rate when the call was made
    duration_ms: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = created_at()
