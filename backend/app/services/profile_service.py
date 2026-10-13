"""Care profile ("catalogue"): built by AI from the sign-up form, with a safe non-AI fallback."""

import logging

from sqlalchemy.orm import Session

from app.dao import MedicineDAO, ProfileDAO
from app.models import Family, Medicine, Parent
from app.schemas import CareProfile
from app.services import usage_service
from app.services.ai_service import ai

log = logging.getLogger(__name__)

LIVES_WITH = {"alone": "Lives alone", "spouse": "Lives with spouse", "helper": "Lives with a helper", "family": "Lives with family"}


def form_snapshot(family: Family, parent: Parent, medicines: list[Medicine]) -> dict:
    """The sign-up data the AI sees (no phone numbers or address: it does not need them)."""
    return {
        "child": {"name": family.child_name, "relation": family.relation, "country": family.country},
        "parent": {
            "name": parent.name,
            "call_name": parent.call_name,
            "language": parent.language,
            "lives_with": parent.lives_with,
        },
        "health": {"conditions": parent.conditions, "other": parent.other_conditions},
        "medicines": [
            {"name": m.name, "kind": m.kind, "dose": m.dose, "times": m.times, "critical": m.critical} for m in medicines
        ],
    }


def fallback_profile(family: Family, parent: Parent, medicines: list[Medicine]) -> CareProfile:
    """Used when the AI is unavailable, so sign-up never fails."""

    def part_of_day(hhmm: str) -> str:
        hour = int(hhmm[:2])
        return "morning" if hour < 12 else "afternoon" if hour < 17 else "night"

    def due(slot: str) -> list[str]:
        names = [m.name for m in medicines if any(part_of_day(t) == slot for t in m.times)]
        return [f"Did you take {', '.join(names)}?"] if names else []

    return CareProfile(
        call_name=parent.call_name,
        language=parent.language,
        tone="Warm, slow, respectful, simple words",
        lives=LIVES_WITH.get(parent.lives_with, parent.lives_with),
        conditions_to_watch=[*parent.conditions, *([parent.other_conditions] if parent.other_conditions else [])],
        morning_questions=["How did you sleep?", "How are you feeling today?", *due("morning")],
        afternoon_questions=["Did you have lunch?", *due("afternoon")],
        night_questions=["Did you have dinner?", *due("night")],
        critical_medicines=[m.name for m in medicines if m.critical],
        family_to_mention=[f"{family.child_name} ({family.relation})"],
        safety_notes=["Lives alone"] if parent.lives_with == "alone" else [],
    )


def build_and_save(session: Session, family: Family, parent: Parent) -> dict:
    medicines = MedicineDAO(session).list_for_parent(parent.id)
    try:
        with usage_service.track(family.id, parent.id):
            profile = ai.build_profile(form_snapshot(family, parent, medicines))
    except Exception:
        log.exception("AI profile build failed for parent %s; using fallback", parent.id)
        profile = fallback_profile(family, parent, medicines)
    data = profile.model_dump()
    ProfileDAO(session).upsert(parent.id, data)
    return data


def get_profile(session: Session, parent: Parent) -> dict:
    stored = ProfileDAO(session).get(parent.id)
    if stored:
        return stored.profile_json
    return build_and_save(session, parent.family, parent)
