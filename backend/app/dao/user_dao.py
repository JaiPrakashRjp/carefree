from sqlalchemy import func, select

from app.dao.base_dao import BaseDAO
from app.models import User


class UserDAO(BaseDAO[User]):
    model = User

    def get_by_email(self, email: str) -> User | None:
        return self.session.scalar(select(User).where(User.email == email.strip().lower()))

    def list_all(self) -> list[User]:
        return list(self.session.scalars(select(User).order_by(User.created_at)))

    def count_active_super_admins(self) -> int:
        stmt = select(func.count()).select_from(User).where(User.role == "super_admin", User.is_active.is_(True))
        return self.session.scalar(stmt) or 0
