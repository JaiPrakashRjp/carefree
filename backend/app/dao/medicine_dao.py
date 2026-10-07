import uuid

from sqlalchemy import select

from app.dao.base_dao import BaseDAO
from app.models import Medicine


class MedicineDAO(BaseDAO[Medicine]):
    model = Medicine

    def list_for_parent(self, parent_id: uuid.UUID) -> list[Medicine]:
        return list(self.session.scalars(select(Medicine).where(Medicine.parent_id == parent_id)))

    def due_at(self, parent_id: uuid.UUID, hhmm: str) -> list[Medicine]:
        """Medicines to take at a clock time (HH:MM, parent's time zone)."""
        return [m for m in self.list_for_parent(parent_id) if hhmm in m.times]

    def dose_times(self, parent_id: uuid.UUID) -> list[str]:
        """Every distinct HH:MM this parent takes something at, earliest first."""
        return sorted({t for m in self.list_for_parent(parent_id) for t in m.times})
