import re
import uuid
from datetime import date
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, Field, field_validator, model_validator

E164 = re.compile(r"^\+[1-9]\d{7,14}$")
INDIA_MOBILE = re.compile(r"^\+91[6-9]\d{9}$")
HHMM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")

Condition = Literal["diabetes", "bp", "heart", "thyroid", "arthritis", "asthma", "memory", "other"]
MedicineKind = Literal["tablet", "capsule", "syrup", "injection", "drops", "inhaler", "ointment", "other"]
Food = Literal["before", "after", "with"]


def _phone(v: str) -> str:
    v = re.sub(r"[\s\-()]", "", v)
    if not E164.match(v):
        raise ValueError("Phone must include country code, e.g. +919876543210")
    if v.startswith("+91") and not INDIA_MOBILE.match(v):
        raise ValueError("Indian mobile numbers need 10 digits after +91, e.g. +919876543210")
    return v


def _hhmm(v: str) -> str:
    v = v.strip()
    if re.fullmatch(r"\d{2}:\d{2}:\d{2}", v):  # some browsers send seconds: "19:00:00" → "19:00"
        v = v[:5]
    if not HHMM.match(v):
        raise ValueError("Time must be HH:MM")
    return v


# Old time zone names some browsers (e.g. Chrome on Windows) still report. Newer servers may not know them.
LEGACY_ZONES = {
    "Asia/Calcutta": "Asia/Kolkata", "Asia/Katmandu": "Asia/Kathmandu", "Asia/Saigon": "Asia/Ho_Chi_Minh",
    "Asia/Rangoon": "Asia/Yangon", "Asia/Dacca": "Asia/Dhaka", "Asia/Thimbu": "Asia/Thimphu",
    "Asia/Ujung_Pandang": "Asia/Makassar", "Asia/Ulan_Bator": "Asia/Ulaanbaatar", "Asia/Chongqing": "Asia/Shanghai",
    "Asia/Istanbul": "Europe/Istanbul", "Europe/Kiev": "Europe/Kyiv", "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
    "Atlantic/Faeroe": "Atlantic/Faroe", "Pacific/Truk": "Pacific/Chuuk", "Pacific/Ponape": "Pacific/Pohnpei",
    "US/Eastern": "America/New_York", "US/Central": "America/Chicago", "US/Mountain": "America/Denver",
    "US/Pacific": "America/Los_Angeles", "US/Alaska": "America/Anchorage", "US/Hawaii": "Pacific/Honolulu",
    "GB": "Europe/London", "Australia/Canberra": "Australia/Sydney", "Australia/ACT": "Australia/Sydney",
}


def _tz(v: str) -> str:
    v = LEGACY_ZONES.get(v.strip(), v.strip())
    try:
        ZoneInfo(v)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise ValueError("Unknown time zone") from exc
    return v


def _email(v: str) -> str:
    v = v.strip().lower()
    if "@" not in v or "." not in v.split("@")[-1] or len(v) > 254:
        raise ValueError("Enter a valid email address")
    return v


class ChildIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    relation: str = Field(min_length=2, max_length=40)
    whatsapp: str
    country: str = Field(min_length=2, max_length=80)
    city: str | None = Field(default=None, max_length=80)
    timezone: str = "Asia/Kolkata"  # chosen with the phone number's country
    summary_time: str = "19:00"  # when the daily summary arrives, in the child's time zone
    email: str  # family dashboard login
    password: str = Field(min_length=8, max_length=256)

    _v_phone = field_validator("whatsapp")(_phone)
    _v_tz = field_validator("timezone")(_tz)
    _v_time = field_validator("summary_time")(_hhmm)
    _v_email = field_validator("email")(_email)


class ParentIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    call_name: str = Field(min_length=1, max_length=60)
    whatsapp: str
    language: str = Field(min_length=2, max_length=40)
    lives_with: Literal["alone", "spouse", "helper", "family"]
    address: str = Field(min_length=5, max_length=500)
    checkin_time: str = "09:00"  # good-morning message, in the parent's time zone
    timezone: str = "Asia/Kolkata"  # chosen with the phone number's country

    _v_phone = field_validator("whatsapp")(_phone)
    _v_time = field_validator("checkin_time")(_hhmm)
    _v_tz = field_validator("timezone")(_tz)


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
    kind: MedicineKind = "tablet"
    dose: str | None = Field(default=None, max_length=60)  # e.g. "1 tablet", "5 ml"
    times: list[str] = Field(min_length=1, max_length=8)  # HH:MM in the parent's time zone
    critical: bool = False
    food: Food | None = None  # before / after / with food; None = doesn't matter
    start_date: date | None = None  # From–To course (parent's dates); both None = every day, ongoing
    end_date: date | None = None

    @model_validator(mode="after")
    def _v_course(self) -> "MedicineIn":
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("The To date must be on or after the From date")
        return self

    @field_validator("times")
    @classmethod
    def _v_times(cls, v: list[str]) -> list[str]:
        return sorted({_hhmm(t) for t in v})

    @field_validator("dose")
    @classmethod
    def _v_dose(cls, v: str | None) -> str | None:
        return v.strip() or None if v else None


class ContactIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str
    relation: str | None = Field(default=None, max_length=40)
    near_parent: bool = False

    _v_phone = field_validator("phone")(_phone)


class ConsentIn(BaseModel):
    parent_agrees: bool
    not_medical_advice: bool


class ParentBundleIn(BaseModel):
    """One more parent in the same sign-up (e.g. Appa after Amma), with their own health and medicines."""

    parent: ParentIn
    health: HealthIn = HealthIn()
    medicines: list[MedicineIn] = []


MAX_PARENTS = 4


class SignupRequest(BaseModel):
    child: ChildIn
    parent: ParentIn
    health: HealthIn
    medicines: list[MedicineIn] = []
    more_parents: list[ParentBundleIn] = Field(default=[], max_length=MAX_PARENTS - 1)
    contacts: list[ContactIn] = Field(min_length=2, max_length=5)
    consent: ConsentIn

    def bundles(self) -> list[ParentBundleIn]:
        """Every parent in this sign-up, the first one included."""
        first = ParentBundleIn(parent=self.parent, health=self.health, medicines=self.medicines)
        return [first, *self.more_parents]

    @model_validator(mode="after")
    def _checks(self) -> "SignupRequest":
        if not (self.consent.parent_agrees and self.consent.not_medical_advice):
            raise ValueError("Both consent boxes must be ticked")
        numbers = [b.parent.whatsapp for b in self.bundles()]
        if self.child.whatsapp in numbers:
            raise ValueError("Parent and child WhatsApp numbers must be different")
        if len(set(numbers)) != len(numbers):
            raise ValueError("Each parent needs their own WhatsApp number")
        if len({c.phone for c in self.contacts}) != len(self.contacts):
            raise ValueError("Emergency contacts must have different phone numbers")
        return self


class SignupResponse(BaseModel):
    family_id: uuid.UUID
    parent_id: uuid.UUID  # the first parent
    parent_ids: list[uuid.UUID] = []  # every parent added by this sign-up, in form order
    message: str
