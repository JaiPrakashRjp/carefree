import uuid
from datetime import date

from sqlalchemy import select

from app.dao.base_dao import BaseDAO
from app.models import DailyCheck


class DailyCheckDAO(BaseDAO[DailyCheck]):
    model = DailyCheck

    def find(self, parent_id: uuid.UUID, day: date) -> DailyCheck | None:
        stmt = select(DailyCheck).where(DailyCheck.parent_id == parent_id, DailyCheck.check_date == day)
        return self.session.scalar(stmt)

    def latest(self, parent_id: uuid.UUID) -> DailyCheck | None:
        stmt = (
            select(DailyCheck)
            .where(DailyCheck.parent_id == parent_id)
            .order_by(DailyCheck.check_date.desc())
            .limit(1)
        )
        return self.session.scalar(stmt)

    def recent(self, parent_id: uuid.UUID, limit: int = 14) -> list[DailyCheck]:
        stmt = (
            select(DailyCheck)
            .where(DailyCheck.parent_id == parent_id)
            .order_by(DailyCheck.check_date.desc())
            .limit(limit)
        )
        return list(self.session.scalars(stmt))

    def get_or_create(self, parent_id: uuid.UUID, day: date) -> DailyCheck:
        check = self.find(parent_id, day)
        if check is None:
            check = self.add(
                DailyCheck(
                    parent_id=parent_id,
                    check_date=day,
                    medicines_taken=[],
                    medicines_missed=[],
                    replied=False,
                    med_slots_asked=[],
                    followup_alerted=False,
                )
            )
        return check
