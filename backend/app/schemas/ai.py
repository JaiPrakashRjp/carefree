import typing
from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator

DangerLevel = Literal["URGENT", "HIGH", "WATCH", "NONE"]


class AIModel(BaseModel):
    """Tolerates small AI formatting slips: a sentence where a list was expected becomes a one-item list,
    and null for a list becomes []."""

    @model_validator(mode="before")
    @classmethod
    def _coerce_lists(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        for name, field in cls.model_fields.items():
            if typing.get_origin(field.annotation) is list and name in data:
                value = data[name]
                if value is None:
                    data[name] = []
                elif isinstance(value, str):
                    data[name] = [part.strip() for part in value.split(";") if part.strip()] or []
        return data


class CareProfile(AIModel):
    """The "catalogue": generated once from the sign-up form, then enriched by memories."""

    call_name: str
    language: str
    tone: str
    lives: str
    conditions_to_watch: list[str] = []
    morning_questions: list[str] = []
    afternoon_questions: list[str] = []
    night_questions: list[str] = []
    critical_medicines: list[str] = []
    family_to_mention: list[str] = []
    safety_notes: list[str] = []


class ReplyAnalysis(AIModel):
    """What the AI extracted from one parent reply (voice or text)."""

    transcript: str = ""
    sleep: str | None = None
    food: str | None = None
    medicines_taken: list[str] = []
    medicines_missed: list[str] = []
    pain: str | None = None
    mood: str | None = None
    notes: str | None = None
    danger_level: DangerLevel = "NONE"
    danger_reason: str | None = None
    wants_to_stop: bool = False
    family_request: str | None = None  # parent asked to pass something to the family
    new_memories: list[str] = Field(default_factory=list)
    reply_text: str = ""  # what the AI says back, in the parent's language
