"""Family dashboard API: the son / daughter sees and manages their own parents (never anyone else's)."""

import logging
import uuid
from datetime import date, datetime

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import Parent
from app.routes import admin_routes, details_routes
from app.routes.deps import current_family_id
from app.schemas.auth import ChangePasswordRequest
from app.schemas.conversation import ConversationDay, ConversationOut
from app.schemas.details import ContactsReplace, FamilyDetail, FamilyUpdate, MedicineEdit
from app.schemas.family import FamilyLoginOut, FamilyLoginRequest, FamilyParentUpdate, FamilySelfUpdate
from app.schemas.signup import ParentBundleIn
from app.services import auth_service, signup_service
from app.services.monitoring_service import notify_admin

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/family", tags=["family dashboard"])


def _own_parent(session: Session, family_id: uuid.UUID, parent_id: uuid.UUID) -> Parent:
    parent = session.get(Parent, parent_id)
    if parent is None or parent.family_id != family_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Parent not found")
    return parent


def _send_pending_invites(family_id: uuid.UUID) -> None:
    """New emergency contacts get their invite right away."""
    with get_session() as session:
        family = details_routes._family_or_404(session, family_id)
        if family.parents:
            signup_service.send_invites(session, family.parents[0])


@router.post("/login", response_model=FamilyLoginOut)
def login(body: FamilyLoginRequest) -> FamilyLoginOut:
    try:
        family_id, child_name, token = auth_service.authenticate_family(body.email, body.password)
    except auth_service.AuthError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(exc)) from exc
    return FamilyLoginOut(access_token=token, family_id=family_id, child_name=child_name)


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(body: ChangePasswordRequest, family_id: uuid.UUID = Depends(current_family_id)) -> None:
    try:
        auth_service.change_family_password(family_id, body.current_password, body.new_password)
    except auth_service.AuthError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc


@router.get("/me", response_model=FamilyDetail)
def me(family_id: uuid.UUID = Depends(current_family_id)) -> FamilyDetail:
    return details_routes.family_details(family_id)


@router.patch("/me", response_model=FamilyDetail)
def update_me(body: FamilySelfUpdate, family_id: uuid.UUID = Depends(current_family_id)) -> FamilyDetail:
    return details_routes.update_family(family_id, FamilyUpdate(**body.model_dump(exclude_unset=True)))


@router.post("/parents", response_model=FamilyDetail, status_code=status.HTTP_201_CREATED)
def add_parent(
    body: ParentBundleIn, background: BackgroundTasks, family_id: uuid.UUID = Depends(current_family_id)
) -> FamilyDetail:
    """Add one more parent to this family. They get their own consent request; contacts are shared."""
    try:
        parent_id = signup_service.add_parent(family_id, body)
    except signup_service.SignupError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    background.add_task(signup_service.onboard_added_parent, parent_id)
    return details_routes.family_details(family_id)


@router.patch("/parents/{parent_id}", response_model=FamilyDetail)
def update_parent(
    parent_id: uuid.UUID, body: FamilyParentUpdate, background: BackgroundTasks,
    family_id: uuid.UUID = Depends(current_family_id),
) -> FamilyDetail:
    with get_session() as session:
        _own_parent(session, family_id, parent_id)
    changes = body.model_dump(exclude_unset=True)
    changes.pop("whatsapp", None)
    return details_routes.update_parent(parent_id, details_routes.ParentUpdate(**changes), background)


@router.delete("/parents/{parent_id}", response_model=FamilyDetail)
def remove_parent(parent_id: uuid.UUID, family_id: uuid.UUID = Depends(current_family_id)) -> FamilyDetail:
    """Remove a parent for good: their medicines, check-ins, alerts and messages go too. No message is sent to them."""
    with get_session() as session:
        parent = _own_parent(session, family_id, parent_id)
        name, child = parent.name, parent.family.child_name
        session.delete(parent)
    log.info("Family %s removed parent %s (%s)", family_id, parent_id, name)
    notify_admin(f"🗑️ {child} removed a parent: {name}")
    return details_routes.family_details(family_id)


@router.put("/parents/{parent_id}/medicines", response_model=FamilyDetail)
def replace_medicines(
    parent_id: uuid.UUID, body: list[MedicineEdit], background: BackgroundTasks,
    family_id: uuid.UUID = Depends(current_family_id),
) -> FamilyDetail:
    with get_session() as session:
        _own_parent(session, family_id, parent_id)
    return details_routes.replace_medicines(parent_id, body, background)


@router.put("/contacts", response_model=FamilyDetail)
def replace_contacts(
    body: ContactsReplace, background: BackgroundTasks, family_id: uuid.UUID = Depends(current_family_id)
) -> FamilyDetail:
    detail = details_routes.replace_contacts(family_id, body)
    if any(c.consent_status == "pending" for c in detail.contacts):
        background.add_task(_send_pending_invites, family_id)
    return detail


@router.get("/parents/{parent_id}/conversation", response_model=ConversationOut)
def parent_conversation(
    parent_id: uuid.UUID,
    before: datetime | None = Query(default=None),
    day: date | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=300),
    family_id: uuid.UUID = Depends(current_family_id),
) -> ConversationOut:
    with get_session() as session:
        _own_parent(session, family_id, parent_id)
    out = admin_routes.parent_conversation(parent_id, before=before, day=day, limit=limit)
    for m in out.messages:
        m.ai_calls = []  # AI cost is for the ParentVox team only
    return out


@router.get("/parents/{parent_id}/conversation/days", response_model=list[ConversationDay])
def parent_conversation_days(
    parent_id: uuid.UUID, family_id: uuid.UUID = Depends(current_family_id)
) -> list[ConversationDay]:
    """Days that have messages (newest first), for the calendar on the Messages tab."""
    with get_session() as session:
        _own_parent(session, family_id, parent_id)
    return admin_routes.parent_conversation_days(parent_id)
