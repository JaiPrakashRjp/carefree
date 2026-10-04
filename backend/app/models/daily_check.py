import uuid
from datetime import date, datetime

from sqlalchemy import ARRAY, Boolean, Date, DateTime, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.models._types import uuid_pk


class DailyCheck(Base):
    """One row per parent per day, merged as replies arrive. Source of the daily summary."""

    __tablename__ = "daily_checks"
    __table_args__ = (UniqueConstraint("parent_id", "check_date"),)

    id: Mapped[uuid.UUID] = uuid_pk()
    parent_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parents.id", ondelete="CASCADE"), index=True
    )
    check_date: Mapped[date] = mapped_column(Date)
    sleep: Mapped[str | None] = mapped_column(Text)
    food: Mapped[str | None] = mapped_column(Text)
    medicines_taken: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    medicines_missed: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    pain: Mapped[str | None] = mapped_column(Text)
    mood: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    replied: Mapped[bool] = mapped_column(Boolean, default=False)
    med_slots_asked: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)  # medicine questions already sent today
    followup_alerted: Mapped[bool] = mapped_column(Boolean, default=False)  # no-reply / missed-medicine alert already raised
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
