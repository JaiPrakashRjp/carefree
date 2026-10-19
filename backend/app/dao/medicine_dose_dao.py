import uuid
from datetime import date

from sqlalchemy import select

from app.dao.base_dao import BaseDAO
from app.models import MedicineDose


class MedicineDoseDAO(BaseDAO[MedicineDose]):
    model = MedicineDose

    def find(self, parent_id: uuid.UUID, day: date, hhmm: str) -> MedicineDose | None:
        stmt = select(MedicineDose).where(
            MedicineDose.parent_id == parent_id, MedicineDose.dose_date == day, MedicineDose.dose_time == hhmm
        )
        return self.session.scalar(stmt)

    def for_day(self, parent_id: uuid.UUID, day: date) -> list[MedicineDose]:
        stmt = (
            select(MedicineDose)
            .where(MedicineDose.parent_id == parent_id, MedicineDose.dose_date == day)
            .order_by(MedicineDose.dose_time)
        )
        return list(self.session.scalars(stmt))

    def not_taken_yet(self) -> list[MedicineDose]:
        """Reminders not confirmed as taken (no answer, or "Not yet"): due another reminder, or missed."""
        stmt = select(MedicineDose).where(MedicineDose.status.in_(("sent", "not_yet")))
        return list(self.session.scalars(stmt))
