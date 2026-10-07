import uuid
from datetime import datetime

from sqlalchemy import ARRAY, DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.models._types import created_at, uuid_pk


class Parent(Base):
    """The elderly parent who receives the daily check-ins."""

    __tablename__ = "parents"

    id: Mapped[uuid.UUID] = uuid_pk()
    family_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("families.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(120))
    call_name: Mapped[str] = mapped_column(String(60))
    whatsapp: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    language: Mapped[str] = mapped_column(String(40))
    lives_with: Mapped[str] = mapped_column(String(20))  # alone | spouse | helper | family
    address: Mapped[str] = mapped_column(Text)
    conditions: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    other_conditions: Mapped[str | None] = mapped_column(Text)
    hospital_name: Mapped[str | None] = mapped_column(String(160))
    hospital_phone: Mapped[str | None] = mapped_column(String(20))
    checkin_time: Mapped[str] = mapped_column(String(5), default="09:00")  # HH:MM in the parent's local time
    timezone: Mapped[str] = mapped_column(String(64), default="Asia/Kolkata")  # IANA name, e.g. Asia/Kolkata
    consent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    stopped_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_checkin_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_inbound_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = created_at()

    family: Mapped["Family"] = relationship(back_populates="parents")  # noqa: F821
    medicines: Mapped[list["Medicine"]] = relationship(  # noqa: F821
        back_populates="parent", cascade="all, delete-orphan"
    )

    @property
    def is_active(self) -> bool:
        """Receives check-ins only after consent and until they reply STOP."""
        return self.consent_at is not None and self.stopped_at is None
