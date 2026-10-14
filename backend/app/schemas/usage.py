import uuid
from datetime import date, datetime

from pydantic import BaseModel


class AICallOut(BaseModel):
    """One Gemini call, as shown under a message and in the AI usage list."""

    model: str
    purpose: str
    text_in_tokens: int
    audio_in_tokens: int
    out_tokens: int
    thinking_tokens: int
    duration_ms: int
    cost_usd: float
    cost_inr: float
    usd_to_inr: float  # the rate used for cost_inr (the rate on the day of the call)
    created_at: datetime


class UsageTotals(BaseModel):
    calls: int = 0
    in_tokens: int = 0  # text + audio input
    out_tokens: int = 0
    cost_usd: float = 0
    cost_inr: float = 0


class UsageDay(UsageTotals):
    day: date


class UsageParent(UsageTotals):
    parent_id: uuid.UUID | None
    family_id: uuid.UUID | None
    parent_name: str
    family_name: str


class UsageGroup(UsageTotals):
    key: str  # model name or purpose


class UsageReport(BaseModel):
    start: date
    end: date  # inclusive
    usd_to_inr: float  # today's live rate
    rate_source: str  # where it came from, or "fixed" if no live rate could be fetched yet
    rate_updated_at: datetime | None
    totals: UsageTotals
    days: list[UsageDay]  # newest first
    parents: list[UsageParent]  # most expensive first
    models: list[UsageGroup]
    purposes: list[UsageGroup]


class UsageCall(AICallOut):
    id: uuid.UUID
    parent_id: uuid.UUID | None
    family_id: uuid.UUID | None
    parent_name: str | None
    family_name: str | None
    message_id: uuid.UUID | None
    message_text: str | None  # what ParentVox sent, shortened


class UsageCallsOut(BaseModel):
    calls: list[UsageCall]
    has_more: bool
