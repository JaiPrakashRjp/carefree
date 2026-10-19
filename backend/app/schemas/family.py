"""Family dashboard (the son / daughter): login and what they may change themselves."""

import uuid

from pydantic import BaseModel, Field, field_validator

from app.schemas.auth import _email
from app.schemas.signup import _hhmm, _tz
from app.schemas.details import ParentUpdate


class FamilyLoginRequest(BaseModel):
    email: str
    password: str = Field(min_length=1, max_length=256)

    _v_email = field_validator("email")(_email)


class FamilyLoginOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    family_id: uuid.UUID
    child_name: str


class FamilySelfUpdate(BaseModel):
    """WhatsApp numbers are not editable here: a new number must go through consent (ask the ParentVox team)."""

    child_name: str | None = Field(default=None, min_length=2, max_length=120)
    relation: str | None = Field(default=None, min_length=2, max_length=40)
    city: str | None = Field(default=None, max_length=80)
    timezone: str | None = Field(default=None, max_length=64)
    summary_time: str | None = None

    @field_validator("timezone")
    @classmethod
    def _v_tz(cls, v: str | None) -> str | None:
        return _tz(v) if v else v

    @field_validator("summary_time")
    @classmethod
    def _v_summary(cls, v: str | None) -> str | None:
        return _hhmm(v) if v else v


class FamilyParentUpdate(ParentUpdate):
    """Everything the staff can change about a parent, except their WhatsApp number."""

    whatsapp: None = None
