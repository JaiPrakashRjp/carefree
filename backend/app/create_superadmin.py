"""Create (or reset) a super admin. The password is never stored in code.

Run:  python -m app.create_superadmin --email you@example.com --name "Your Name"
      (you will be asked for the password; or set CARECALL_ADMIN_PASSWORD for scripted setup)
"""

import argparse
import getpass
import os

from app.dao import UserDAO
from app.db import get_session
from app.models import User
from app.services.auth_service import AuthError, hash_password, validate_new_password


def main() -> None:
    parser = argparse.ArgumentParser(description="Create or reset an ParentVox super admin")
    parser.add_argument("--email", required=True)
    parser.add_argument("--name", default="Super Admin")
    args = parser.parse_args()

    password = os.environ.get("CARECALL_ADMIN_PASSWORD") or getpass.getpass("Password: ")
    try:
        validate_new_password(password)
    except AuthError as exc:
        raise SystemExit(str(exc)) from exc

    email = args.email.strip().lower()
    with get_session() as session:
        users = UserDAO(session)
        user = users.get_by_email(email)
        if user:
            user.password_hash = hash_password(password)
            user.role = "super_admin"
            user.is_active = True
            print(f"Updated existing user {email}: now an active super admin with the new password.")
        else:
            users.add(User(email=email, name=args.name, password_hash=hash_password(password), role="super_admin", is_active=True))
            print(f"Created super admin {email}.")


if __name__ == "__main__":
    main()
