import re
import uuid
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

E164 = re.compile(r"^\+[1-9]\d{7,14}$")
INDIA_MOBILE = re.compile(r"^\+91[6-9]\d{9}$")
HHMM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")

Condition = Literal["diabetes", "bp", "heart", "thyroid", "arthritis", "asthma", "memory", "other"]
MedTime = Literal["morning", "afternoon", "night"]


def _phone(v: str) -> str:
    v = re.sub(r"[\s\-()]", "", v)
    if not E164.match(v):
        raise ValueError("Phone must include country code, e.g. +919876543210")
    if v.startswith("+91") and not INDIA_MOBILE.match(v):
        raise ValueError("Indian mobile numbers need 10 digits after +91, e.g. +919876543210")
    return v


class ChildIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    relation: str = Field(min_length=2, max_length=40)
    whatsapp: str
    country: str = Field(min_length=2, max_length=80)
    city: str | None = Field(default=None, max_length=80)
    timezone: str = "Asia/Kolkata"  # filled automatically from the browser

    _v_phone = field_validator("whatsapp")(_phone)


class ParentIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    call_name: str = Field(min_length=1, max_length=60)
    whatsapp: str
    language: str = Field(min_length=2, max_length=40)
    lives_with: Literal["alone", "spouse", "helper", "family"]
    address: str = Field(min_length=5, max_length=500)
    checkin_time: str = "09:00"

    _v_phone = field_validator("whatsapp")(_phone)

    @field_validator("checkin_time")
    @classmethod
    def _v_time(cls, v: str) -> str:
        if not HHMM.match(v):
            raise ValueError("Time must be HH:MM")
        return v


class HealthIn(BaseModel):
    conditions: list[Condition] = []
    other_conditions: str | None = Field(default=None, max_length=300)
    hospital_name: str | None = Field(default=None, max_length=160)
    hospital_phone: str | None = None

    @field_validator("hospital_phone")
    @classmethod
    def _v_hospital_phone(cls, v: str | None) -> str | None:
        """Hospitals often have landlines, so only the international format is checked (no mobile rule)."""
        if not v:
            return None
        v = re.sub(r"[\s\-()]", "", v)
        if not E164.match(v):
            raise ValueError("Phone must include country code, e.g. +915221234567")
        return v


class MedicineIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    times: list[MedTime] = Field(min_length=1)
    critical: bool = False


class ContactIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str
    relation: str | None = Field(default=None, max_length=40)
    near_parent: bool = False

    _v_phone = field_validator("phone")(_phone)


class ConsentIn(BaseModel):
    parent_agrees: bool
    not_medical_advice: bool


class SignupRequest(BaseModel):
    child: ChildIn
    parent: ParentIn
    health: HealthIn
    medicines: list[MedicineIn] = []
    contacts: list[ContactIn] = Field(min_length=2, max_length=5)
    consent: ConsentIn

    @model_validator(mode="after")
    def _checks(self) -> "SignupRequest":
        if not (self.consent.parent_agrees and self.consent.not_medical_advice):
            raise ValueError("Both consent boxes must be ticked")
        if self.child.whatsapp == self.parent.whatsapp:
            raise ValueError("Parent and child WhatsApp numbers must be different")
        if len({c.phone for c in self.contacts}) != len(self.contacts):
            raise ValueError("Emergency contacts must have different phone numbers")
        return self


class SignupResponse(BaseModel):
    family_id: uuid.UUID
    parent_id: uuid.UUID
    message: str
