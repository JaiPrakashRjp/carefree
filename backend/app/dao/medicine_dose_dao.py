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

    def awaiting_answer(self) -> list[MedicineDose]:
        """Reminders not yet confirmed as taken: candidates for the 30-minute follow-up."""
        stmt = select(MedicineDose).where(
            MedicineDose.status.in_(("sent", "not_yet")), MedicineDose.followup_sent_at.is_(None)
        )
        return list(self.session.scalars(stmt))

    def unanswered_after_followup(self) -> list[MedicineDose]:
        stmt = select(MedicineDose).where(
            MedicineDose.status.in_(("sent", "not_yet")), MedicineDose.followup_sent_at.is_not(None)
        )
        return list(self.session.scalars(stmt))
