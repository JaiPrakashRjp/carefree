import uuid
from datetime import date, datetime

from sqlalchemy import Date, DateTime, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.models._types import created_at, uuid_pk


class Family(Base):
    """The child who signs up and pays (account owner)."""

    __tablename__ = "families"

    id: Mapped[uuid.UUID] = uuid_pk()
    child_name: Mapped[str] = mapped_column(String(120))
    relation: Mapped[str] = mapped_column(String(40))
    whatsapp: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    country: Mapped[str] = mapped_column(String(80))
    city: Mapped[str | None] = mapped_column(String(80))
    timezone: Mapped[str] = mapped_column(String(64), default="Asia/Kolkata")
    summary_time: Mapped[str] = mapped_column(String(5), default="19:00")  # HH:MM in the child's time zone
    email: Mapped[str | None] = mapped_column(String(254), unique=True, index=True)  # family dashboard login, lower-case
    password_hash: Mapped[str | None] = mapped_column(String(255))
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_summary_date: Mapped[date | None] = mapped_column(Date)
    created_at: Mapped[datetime] = created_at()

    parents: Mapped[list["Parent"]] = relationship(back_populates="family", cascade="all, delete-orphan")  # noqa: F821
    contacts: Mapped[list["Contact"]] = relationship(  # noqa: F821
        back_populates="family", cascade="all, delete-orphan", order_by="Contact.priority"
    )
