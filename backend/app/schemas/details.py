"""Family details for the staff portal: full read view + edit payloads."""

import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.signup import HHMM, Condition, MedTime, _phone

LivesWith = Literal["alone", "spouse", "helper", "family"]


# ── read ───────────────────────────────────────────────────────


class _Orm(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class MedicineOut(_Orm):
    id: uuid.UUID
    name: str
    times: list[str]
    critical: bool


class ContactOut(_Orm):
    id: uuid.UUID
    name: str
    phone: str
    relation: str | None
    near_parent: bool
    priority: int
    consent_status: str


class DailyCheckOut(_Orm):
    check_date: date
    replied: bool
    sleep: str | None
    food: str | None
    pain: str | None
    mood: str | None
    notes: str | None
    medicines_taken: list[str]
    medicines_missed: list[str]


class MemoryOut(_Orm):
    fact: str
    created_at: datetime


class AlertOut(_Orm):
    level: str
    reason: str
    acknowledged_by: str | None
    acknowledged_at: datetime | None
    created_at: datetime


class ParentDetail(_Orm):
    id: uuid.UUID
    name: str
    call_name: str
    whatsapp: str
    language: str
    lives_with: str
    address: str
    conditions: list[str]
    other_conditions: str | None
    hospital_name: str | None
    hospital_phone: str | None
    checkin_time: str
    status: str  # awaiting_consent | active | stopped
    consent_at: datetime | None
    last_inbound_at: datetime | None
    created_at: datetime
    medicines: list[MedicineOut]
    recent_checks: list[DailyCheckOut]
    memories: list[MemoryOut]
    alerts: list[AlertOut]


class FamilyDetail(BaseModel):
    id: uuid.UUID
    child_name: str
    relation: str
    whatsapp: str
    country: str
    city: str | None
    timezone: str
    created_at: datetime
    parents: list[ParentDetail]
    contacts: list[ContactOut]


# ── edit ───────────────────────────────────────────────────────


class FamilyUpdate(BaseModel):
    child_name: str | None = Field(default=None, min_length=2, max_length=120)
    relation: str | None = Field(default=None, min_length=2, max_length=40)
    whatsapp: str | None = None
    country: str | None = Field(default=None, min_length=2, max_length=80)
    city: str | None = Field(default=None, max_length=80)
    timezone: str | None = Field(default=None, max_length=64)

    @field_validator("whatsapp")
    @classmethod
    def _v_phone(cls, v: str | None) -> str | None:
        return _phone(v) if v else v


class ParentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    call_name: str | None = Field(default=None, min_length=1, max_length=60)
    whatsapp: str | None = None
    language: str | None = Field(default=None, min_length=2, max_length=40)
    lives_with: LivesWith | None = None
    address: str | None = Field(default=None, min_length=5, max_length=500)
    conditions: list[Condition] | None = None
    other_conditions: str | None = Field(default=None, max_length=300)
    hospital_name: str | None = Field(default=None, max_length=160)
    hospital_phone: str | None = None
    checkin_time: str | None = None

    @field_validator("whatsapp")
    @classmethod
    def _v_phone(cls, v: str | None) -> str | None:
        return _phone(v) if v else v

    @field_validator("checkin_time")
    @classmethod
    def _v_time(cls, v: str | None) -> str | None:
        if v and not HHMM.match(v):
            raise ValueError("Time must be HH:MM")
        return v


class MedicineEdit(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    times: list[MedTime] = Field(min_length=1)
    critical: bool = False


class ContactEdit(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str
    relation: str | None = Field(default=None, max_length=40)
    near_parent: bool = False

    _v_phone = field_validator("phone")(_phone)


class ContactsReplace(BaseModel):
    contacts: list[ContactEdit] = Field(min_length=1, max_length=5)
