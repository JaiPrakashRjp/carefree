"""Auth dependencies: who is calling, and are they allowed?"""

import uuid
from collections.abc import Callable

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.models import User
from app.services import auth_service

_bearer = HTTPBearer(auto_error=False)


def current_user(request: Request, creds: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> User:
    if creds is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not logged in", headers={"WWW-Authenticate": "Bearer"})
    try:
        user = auth_service.user_from_token(creds.credentials)
        request.state.actor = user.email  # shown on the request's log line
        return user
    except auth_service.AuthError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(exc), headers={"WWW-Authenticate": "Bearer"}) from exc


def require_roles(*roles: str) -> Callable[[User], User]:
    def checker(user: User = Depends(current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You do not have permission to do this")
        return user

    return checker


any_staff = require_roles("super_admin", "admin")
super_admin_only = require_roles("super_admin")


def current_family_id(request: Request, creds: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> uuid.UUID:
    """The family (son / daughter) logged in to the family dashboard."""
    if creds is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not logged in", headers={"WWW-Authenticate": "Bearer"})
    try:
        family_id = auth_service.family_id_from_token(creds.credentials)
        request.state.actor = f"family {family_id}"
        return family_id
    except auth_service.AuthError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(exc), headers={"WWW-Authenticate": "Bearer"}) from exc
