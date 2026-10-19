"""Staff portal: view and edit everything stored about a family."""

import logging
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.dao import AlertDAO, ContactDAO, DailyCheckDAO, FamilyDAO, MedicineDAO, MedicineDoseDAO, MemoryDAO
from app.db import get_session
from app.models import Contact, Family, Medicine, Parent
from app.routes.deps import any_staff
from app.schemas.details import (
    AlertOut,
    ContactOut,
    ContactsReplace,
    DailyCheckOut,
    DoseOut,
    FamilyDetail,
    FamilyUpdate,
    MedicineEdit,
    MedicineOut,
    MemoryOut,
    ParentDetail,
    ParentUpdate,
)
from app.services import profile_service
from app.utils import parent_today

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/admin", tags=["family details"], dependencies=[Depends(any_staff)])


def _status(p: Parent) -> str:
    return "stopped" if p.stopped_at else "active" if p.consent_at else "awaiting_consent"


def _detail(session: Session, family: Family) -> FamilyDetail:
    parents = []
    for p in family.parents:
        parents.append(
            ParentDetail(
                **{k: getattr(p, k) for k in (
                    "id", "name", "call_name", "whatsapp", "language", "lives_with", "address", "conditions",
                    "other_conditions", "hospital_name", "hospital_phone", "checkin_time", "timezone", "consent_at",
                    "last_inbound_at", "created_at",
                )},
                status=_status(p),
                medicines=[MedicineOut.model_validate(m) for m in MedicineDAO(session).list_for_parent(p.id)],
                today_doses=[DoseOut.model_validate(d) for d in MedicineDoseDAO(session).for_day(p.id, parent_today(p))],
                recent_checks=[DailyCheckOut.model_validate(c) for c in DailyCheckDAO(session).recent(p.id)],
                memories=[MemoryOut.model_validate(m) for m in MemoryDAO(session).recent(p.id, limit=30)],
                alerts=[AlertOut.model_validate(a) for a in AlertDAO(session).recent_for_parent(p.id)],
            )
        )
    return FamilyDetail(
        id=family.id, child_name=family.child_name, relation=family.relation, whatsapp=family.whatsapp,
        country=family.country, city=family.city, timezone=family.timezone, summary_time=family.summary_time,
        email=family.email, created_at=family.created_at,
        parents=parents,
        contacts=[ContactOut.model_validate(c) for c in ContactDAO(session).list_for_family(family.id)],
    )


def _family_or_404(session: Session, family_id: uuid.UUID) -> Family:
    family = FamilyDAO(session).get(family_id)
    if family is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Family not found")
    return family


def _parent_or_404(session: Session, parent_id: uuid.UUID) -> Parent:
    parent = session.get(Parent, parent_id)
    if parent is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Parent not found")
    return parent


def _rebuild_profile(parent_id: uuid.UUID) -> None:
    """Health / medicine changes must reach the AI's care profile."""
    try:
        with get_session() as session:
            parent = session.get(Parent, parent_id)
            if parent:
                profile_service.build_and_save(session, parent.family, parent)
    except Exception:
        log.exception("Profile rebuild failed for %s", parent_id)


def _commit_or_conflict(session: Session) -> None:
    try:
        session.flush()
    except IntegrityError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, "That WhatsApp number is already used by someone else") from exc


# ── read ───────────────────────────────────────────────────────


@router.get("/families/{family_id}/details", response_model=FamilyDetail)
def family_details(family_id: uuid.UUID) -> FamilyDetail:
    with get_session() as session:
        return _detail(session, _family_or_404(session, family_id))


# ── edit ───────────────────────────────────────────────────────


@router.patch("/families/{family_id}", response_model=FamilyDetail)
def update_family(family_id: uuid.UUID, body: FamilyUpdate) -> FamilyDetail:
    with get_session() as session:
        family = _family_or_404(session, family_id)
        changes = body.model_dump(exclude_unset=True)
        for field, value in changes.items():
            setattr(family, field, value)
        _commit_or_conflict(session)
        log.info("Family %s updated: %s", family_id, ", ".join(changes) or "nothing")
        return _detail(session, family)


@router.patch("/parents/{parent_id}", response_model=FamilyDetail)
def update_parent(parent_id: uuid.UUID, body: ParentUpdate, background: BackgroundTasks) -> FamilyDetail:
    with get_session() as session:
        parent = _parent_or_404(session, parent_id)
        changes = body.model_dump(exclude_unset=True)
        if "hospital_phone" in changes and changes["hospital_phone"] == "":
            changes["hospital_phone"] = None
        for field, value in changes.items():
            setattr(parent, field, list(value) if field == "conditions" else value)
        _commit_or_conflict(session)
        log.info("Parent %s updated: %s", parent_id, ", ".join(changes) or "nothing")
        if changes.keys() & {"name", "call_name", "language", "lives_with", "conditions", "other_conditions"}:
            background.add_task(_rebuild_profile, parent.id)
        return _detail(session, parent.family)


@router.put("/parents/{parent_id}/medicines", response_model=FamilyDetail)
def replace_medicines(parent_id: uuid.UUID, body: list[MedicineEdit], background: BackgroundTasks) -> FamilyDetail:
    with get_session() as session:
        parent = _parent_or_404(session, parent_id)
        session.execute(delete(Medicine).where(Medicine.parent_id == parent.id))
        for m in body:
            session.add(Medicine(
                parent_id=parent.id, name=m.name.strip(), kind=m.kind, dose=m.dose, times=list(m.times), critical=m.critical,
                food=m.food, start_date=m.start_date, end_date=m.end_date,
            ))
        session.flush()
        log.info("Parent %s medicines replaced: %d medicine(s), %d dose time(s)",
                 parent_id, len(body), sum(len(m.times) for m in body))
        background.add_task(_rebuild_profile, parent.id)
        return _detail(session, parent.family)


@router.put("/families/{family_id}/contacts", response_model=FamilyDetail)
def replace_contacts(family_id: uuid.UUID, body: ContactsReplace) -> FamilyDetail:
    """Replace the emergency contact list (order = escalation priority). Keeps consent for unchanged numbers."""
    with get_session() as session:
        family = _family_or_404(session, family_id)
        if len({c.phone for c in body.contacts}) != len(body.contacts):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Emergency contacts must have different numbers")
        consent = {c.phone: c.consent_status for c in ContactDAO(session).list_for_family(family.id)}
        session.execute(delete(Contact).where(Contact.family_id == family.id))
        for priority, c in enumerate(body.contacts, start=1):
            session.add(
                Contact(
                    family_id=family.id, name=c.name.strip(), phone=c.phone, relation=c.relation,
                    near_parent=c.near_parent, priority=priority, consent_status=consent.get(c.phone, "pending"),
                )
            )
        session.flush()
        session.refresh(family)
        log.info("Family %s emergency contacts replaced: %d contact(s)", family_id, len(body.contacts))
        return _detail(session, family)
