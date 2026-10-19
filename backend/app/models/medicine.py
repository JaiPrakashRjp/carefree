import uuid
from datetime import date, datetime

from sqlalchemy import ARRAY, Boolean, Date, ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.models._types import created_at, uuid_pk


class Medicine(Base):
    __tablename__ = "medicines"

    id: Mapped[uuid.UUID] = uuid_pk()
    parent_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parents.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(120))
    kind: Mapped[str] = mapped_column(String(30), default="tablet")  # tablet | capsule | syrup | injection | drops | inhaler | other
    dose: Mapped[str | None] = mapped_column(String(60))  # e.g. "1 tablet", "5 ml"
    times: Mapped[list[str]] = mapped_column(ARRAY(String))  # HH:MM in the parent's time zone, e.g. ["08:00", "21:00"]
    critical: Mapped[bool] = mapped_column(Boolean, default=False)
    food: Mapped[str | None] = mapped_column(String(10))  # before | after | with; None = doesn't matter
    start_date: Mapped[date | None] = mapped_column(Date)  # first day of reminders (parent's date); None = from now
    end_date: Mapped[date | None] = mapped_column(Date)  # last day of reminders; None = every day, ongoing
    created_at: Mapped[datetime] = created_at()

    parent: Mapped["Parent"] = relationship(back_populates="medicines")  # noqa: F821

    def active_on(self, day: date) -> bool:
        """Reminders go out on this day (inside the From–To course, if one is set)."""
        return (self.start_date is None or self.start_date <= day) and (self.end_date is None or day <= self.end_date)
