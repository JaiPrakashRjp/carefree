"""Passwords (scrypt), login tokens (JWT) and a simple brute-force lock."""

import base64
import hashlib
import hmac
import secrets
import uuid
from datetime import timedelta

import jwt

from app.config import settings
from app.dao import UserDAO
from app.db import get_session
from app.models import User
from app.utils import now_utc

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


def user_from_token(token: str) -> User:
    """Validates the token AND re-checks the user in the database (deactivated users are rejected at once)."""
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
        user_id = uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise AuthError("Invalid or expired session. Please log in again.") from exc
    with get_session() as session:
        user = UserDAO(session).get(user_id)
        if user is None or not user.is_active:
            raise AuthError("Account disabled. Please contact a super admin.")
        return user


# ── login ──────────────────────────────────────────────────────


def authenticate(email: str, password: str) -> tuple[User, str]:
    key = email.strip().lower()
    count, locked_until = _failures.get(key, (0, None))
    if locked_until and now_utc() < locked_until:
        raise AuthError("Too many attempts. Try again in 10 minutes.")

    with get_session() as session:
        user = UserDAO(session).get_by_email(key)
        if user is None or not user.is_active or not verify_password(password, user.password_hash):
            count += 1
            _failures[key] = (count, now_utc() + _LOCK if count >= _MAX_FAILURES else None)
            raise AuthError("Incorrect email or password")
        _failures.pop(key, None)
        user.last_login_at = now_utc()
        session.flush()
        return user, create_token(user)


def change_password(user_id: uuid.UUID, current: str, new: str) -> None:
    validate_new_password(new)
    with get_session() as session:
        user = UserDAO(session).get(user_id)
        if user is None or not verify_password(current, user.password_hash):
            raise AuthError("Current password is incorrect")
        user.password_hash = hash_password(new)
