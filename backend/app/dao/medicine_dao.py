import uuid
from datetime import date

from sqlalchemy import select

from app.dao.base_dao import BaseDAO
from app.models import Medicine


class MedicineDAO(BaseDAO[Medicine]):
    model = Medicine

    def list_for_parent(self, parent_id: uuid.UUID) -> list[Medicine]:
        return list(self.session.scalars(select(Medicine).where(Medicine.parent_id == parent_id)))

    def due_at(self, parent_id: uuid.UUID, hhmm: str, day: date | None = None) -> list[Medicine]:
        """Medicines to take at a clock time (HH:MM, parent's time zone), on `day` if given (courses that ended are skipped)."""
        return [m for m in self.list_for_parent(parent_id) if hhmm in m.times and (day is None or m.active_on(day))]

    def dose_times(self, parent_id: uuid.UUID, day: date | None = None) -> list[str]:
        """Every distinct HH:MM this parent takes something at (on `day` if given), earliest first."""
        return sorted({t for m in self.list_for_parent(parent_id) if day is None or m.active_on(day) for t in m.times})

    def courses_ending(self, parent_id: uuid.UUID, day: date) -> list[Medicine]:
        """Medicines whose From–To course has its last day on `day`."""
        return [m for m in self.list_for_parent(parent_id) if m.end_date == day]
