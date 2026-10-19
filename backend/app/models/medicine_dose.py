import uuid
from datetime import date, datetime

from sqlalchemy import ARRAY, Boolean, Date, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.models._types import created_at, uuid_pk

DOSE_STATUSES = ("sent", "taken", "not_yet", "missed")


class MedicineDose(Base):
    """One medicine reminder: all of a parent's medicines due at the same time on one day.

    sent → (reminded every 10 min until Taken, 3 reminders in all) → taken | missed (the child is alerted)
    """

    __tablename__ = "medicine_doses"
    __table_args__ = (UniqueConstraint("parent_id", "dose_date", "dose_time"),)

    id: Mapped[uuid.UUID] = uuid_pk()
    parent_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parents.id", ondelete="CASCADE"), index=True
    )
    dose_date: Mapped[date] = mapped_column(Date)  # the parent's local date
    dose_time: Mapped[str] = mapped_column(String(5))  # HH:MM, parent's local time
    medicines: Mapped[list[str]] = mapped_column(ARRAY(String))  # e.g. ["Dolo 650 (1 tablet)"]
    critical: Mapped[bool] = mapped_column(Boolean, default=False)  # any of them critical
    status: Mapped[str] = mapped_column(String(10), default="sent")
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    followup_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # the latest follow-up
    reminders_sent: Mapped[int] = mapped_column(Integer, default=1, server_default="1")  # first reminder included
    created_at: Mapped[datetime] = created_at()
