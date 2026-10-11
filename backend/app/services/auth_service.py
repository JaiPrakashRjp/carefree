"""Passwords (scrypt), login tokens (JWT) and a simple brute-force lock."""

import base64
import hashlib
import hmac
import logging
import secrets
import uuid
from datetime import timedelta

import jwt

from app.config import settings
from app.dao import FamilyDAO, UserDAO
from app.db import get_session
from app.models import User
from app.utils import now_utc

log = logging.getLogger(__name__)

# scrypt parameters: ~16 MB memory per hash, strong for password storage.
_N, _R, _P, _DKLEN = 2**14, 8, 1, 64
MIN_PASSWORD_LENGTH = 8

# Brute-force protection: 5 wrong passwords → locked for 10 minutes (per email, in memory).
_MAX_FAILURES, _LOCK = 5, timedelta(minutes=10)
_failures: dict[str, tuple[int, object]] = {}


class AuthError(Exception):
    pass


# ── passwords ──────────────────────────────────────────────────


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=_DKLEN)
    b64 = lambda b: base64.b64encode(b).decode()  # noqa: E731
    return f"scrypt${_N}${_R}${_P}${b64(salt)}${b64(digest)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, digest = stored.split("$")
        expected = base64.b64decode(digest)
        actual = hashlib.scrypt(
            password.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p), dklen=len(expected)
        )
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


def validate_new_password(password: str) -> None:
    if len(password) < MIN_PASSWORD_LENGTH:
        raise AuthError(f"Password must be at least {MIN_PASSWORD_LENGTH} characters")


# ── tokens ─────────────────────────────────────────────────────


def create_token(user: User) -> str:
    if not settings.jwt_secret:
        raise AuthError("JWT_SECRET is not set in .env")
    now = now_utc()
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "iat": now,
        "exp": now + timedelta(hours=settings.jwt_expire_hours),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


FAMILY_ROLE = "family"  # family dashboard tokens: never accepted by staff endpoints


def _decode(token: str) -> dict:
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
        uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise AuthError("Invalid or expired session. Please log in again.") from exc
    return payload


def _token(subject: uuid.UUID, role: str) -> str:
    if not settings.jwt_secret:
        raise AuthError("JWT_SECRET is not set in .env")
    now = now_utc()
    payload = {"sub": str(subject), "role": role, "iat": now, "exp": now + timedelta(hours=settings.jwt_expire_hours)}
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def family_id_from_token(token: str) -> uuid.UUID:
    payload = _decode(token)
    if payload.get("role") != FAMILY_ROLE:
        raise AuthError("Please log in with your family account.")
    family_id = uuid.UUID(payload["sub"])
    with get_session() as session:
        if FamilyDAO(session).get(family_id) is None:
            raise AuthError("Account not found. Please sign up again.")
    return family_id


def user_from_token(token: str) -> User:
    """Validates the token AND re-checks the user in the database (deactivated users are rejected at once)."""
    payload = _decode(token)
    if payload.get("role") == FAMILY_ROLE:
        raise AuthError("Please log in with a team account.")
    with get_session() as session:
        user = UserDAO(session).get(uuid.UUID(payload["sub"]))
        if user is None or not user.is_active:
            raise AuthError("Account disabled. Please contact a super admin.")
        return user


# ── login ──────────────────────────────────────────────────────


def authenticate(email: str, password: str) -> tuple[User, str]:
    key = email.strip().lower()
    count, locked_until = _failures.get(key, (0, None))
    if locked_until and now_utc() < locked_until:
        log.warning("Team login refused for %s: locked until %s", key, locked_until)
        raise AuthError("Too many attempts. Try again in 10 minutes.")

    with get_session() as session:
        user = UserDAO(session).get_by_email(key)
        reason = (
            "no team account with this email" if user is None
            else "account disabled" if not user.is_active
            else "wrong password" if not verify_password(password, user.password_hash)
            else None
        )
        if reason:
            count += 1
            _failures[key] = (count, now_utc() + _LOCK if count >= _MAX_FAILURES else None)
            log.warning("Team login failed for %s: %s (%d/%d)%s", key, reason, count, _MAX_FAILURES,
                        " → LOCKED for 10 minutes" if count >= _MAX_FAILURES else "")
            raise AuthError("Incorrect email or password")
        _failures.pop(key, None)
        log.info("Team login OK: %s (%s)", key, user.role)
        user.last_login_at = now_utc()
        session.flush()
        return user, create_token(user)


def _check_lock(key: str) -> int:
    count, locked_until = _failures.get(key, (0, None))
    if locked_until and now_utc() < locked_until:
        log.warning("Login refused for %s: locked until %s", key, locked_until)
        raise AuthError("Too many attempts. Try again in 10 minutes.")
    return count


def _fail(key: str, count: int, reason: str) -> None:
    count += 1
    _failures[key] = (count, now_utc() + _LOCK if count >= _MAX_FAILURES else None)
    log.warning("Login failed for %s: %s (%d/%d)%s", key, reason, count, _MAX_FAILURES,
                " → LOCKED for 10 minutes" if count >= _MAX_FAILURES else "")
    raise AuthError("Incorrect email or password")


def authenticate_family(email: str, password: str) -> tuple[uuid.UUID, str, str]:
    """Family dashboard login. Returns (family id, child name, token)."""
    key = "family:" + email.strip().lower()
    count = _check_lock(key)
    with get_session() as session:
        family = FamilyDAO(session).get_by_email(email)
        if family is None:
            _fail(key, count, "no family account with this email")
        if not family.password_hash or not verify_password(password, family.password_hash):
            _fail(key, count, "wrong password")
        _failures.pop(key, None)
        log.info("Family login OK: %s (family %s)", key, family.id)
        family.last_login_at = now_utc()
        return family.id, family.child_name, _token(family.id, FAMILY_ROLE)


def change_family_password(family_id: uuid.UUID, current: str, new: str) -> None:
    validate_new_password(new)
    with get_session() as session:
        family = FamilyDAO(session).get(family_id)
        if family is None or not family.password_hash or not verify_password(current, family.password_hash):
            log.warning("Family %s: password change refused (current password wrong)", family_id)
            raise AuthError("Current password is incorrect")
        family.password_hash = hash_password(new)
        log.info("Family %s changed their password", family_id)


def change_password(user_id: uuid.UUID, current: str, new: str) -> None:
    validate_new_password(new)
    with get_session() as session:
        user = UserDAO(session).get(user_id)
        if user is None or not verify_password(current, user.password_hash):
            log.warning("Team user %s: password change refused (current password wrong)", user_id)
            raise AuthError("Current password is incorrect")
        user.password_hash = hash_password(new)
        log.info("Team user %s changed their password", user_id)
