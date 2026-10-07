from datetime import date

from sqlalchemy import select

from app.dao.base_dao import BaseDAO
from app.models import Family


class FamilyDAO(BaseDAO[Family]):
    model = Family

    def get_by_whatsapp(self, whatsapp: str) -> Family | None:
        return self.session.scalar(select(Family).where(Family.whatsapp == whatsapp))

    def get_by_email(self, email: str) -> Family | None:
        return self.session.scalar(select(Family).where(Family.email == email.strip().lower()))

    def list_all(self) -> list[Family]:
        return list(self.session.scalars(select(Family)))

    def mark_summary_sent(self, family: Family, day: date) -> None:
        family.last_summary_date = day
