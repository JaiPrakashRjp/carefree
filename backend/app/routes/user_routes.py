"""Team management. Super admin only."""

import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, status

from app.dao import UserDAO
from app.db import get_session
from app.models import User
from app.routes.deps import super_admin_only
from app.schemas.auth import UserCreate, UserOut, UserUpdate
from app.services.auth_service import hash_password

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/admin/users", tags=["users"])


@router.get("", response_model=list[UserOut])
def list_users(_: User = Depends(super_admin_only)) -> list[UserOut]:
    with get_session() as session:
        return [UserOut.model_validate(u) for u in UserDAO(session).list_all()]


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(body: UserCreate, me: User = Depends(super_admin_only)) -> UserOut:
    with get_session() as session:
        users = UserDAO(session)
        if users.get_by_email(body.email):
            raise HTTPException(status.HTTP_409_CONFLICT, "A user with this email already exists")
        user = users.add(
            User(email=body.email, name=body.name, password_hash=hash_password(body.password), role=body.role, is_active=True)
        )
        log.info("Team user %s (%s) created by %s", user.email, user.role, me.email)
        return UserOut.model_validate(user)


@router.patch("/{user_id}", response_model=UserOut)
def update_user(user_id: uuid.UUID, body: UserUpdate, me: User = Depends(super_admin_only)) -> UserOut:
    with get_session() as session:
        users = UserDAO(session)
        user = users.get(user_id)
        if user is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")

        demoting = body.role is not None and body.role != "super_admin" and user.role == "super_admin"
        disabling = body.is_active is False and user.is_active and user.role == "super_admin"
        if (demoting or disabling) and users.count_active_super_admins() <= 1:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "There must always be at least one active super admin")
        if user.id == me.id and body.is_active is False:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "You cannot disable your own account")

        if body.role is not None:
            user.role = body.role
        if body.is_active is not None:
            user.is_active = body.is_active
        session.flush()
        log.info("Team user %s updated by %s: role=%s, active=%s", user.email, me.email, user.role, user.is_active)
        return UserOut.model_validate(user)
