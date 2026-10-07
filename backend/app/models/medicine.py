import uuid
from datetime import datetime

from sqlalchemy import ARRAY, Boolean, ForeignKey, String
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
    created_at: Mapped[datetime] = created_at()

    parent: Mapped["Parent"] = relationship(back_populates="medicines")  # noqa: F821
