import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.usage import AICallOut


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    family_id: uuid.UUID
    parent_id: uuid.UUID | None
    party: str
    phone: str | None
    direction: str
    kind: str
    content: str | None
    transcript: str | None
    status: str
    error: str | None = None
    created_at: datetime
    ai_calls: list[AICallOut] = []  # Gemini calls that made this message (staff only)


class ParentBrief(BaseModel):
    id: uuid.UUID
    name: str
    call_name: str
    whatsapp: str
    language: str
    status: str  # awaiting_consent | active | stopped
    last_inbound_at: datetime | None


class FamilyOut(BaseModel):
    id: uuid.UUID
    child_name: str
    relation: str
    whatsapp: str
    country: str
    timezone: str
    created_at: datetime
    parents: list[ParentBrief]


class ConversationOut(BaseModel):
    family: FamilyOut
    parent: ParentBrief | None
    messages: list[MessageOut]
    has_more: bool


class MessageRow(MessageOut):
    """A message in the all-families table, with who it belongs to."""

    family_name: str
    parent_name: str | None


class MessageTable(BaseModel):
    messages: list[MessageRow]  # newest first
    has_more: bool


class ConversationDay(BaseModel):
    day: date
    count: int
