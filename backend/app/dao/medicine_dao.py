import uuid

from sqlalchemy import select

from app.dao.base_dao import BaseDAO
from app.models import Medicine


class MedicineDAO(BaseDAO[Medicine]):
    model = Medicine

    def list_for_parent(self, parent_id: uuid.UUID) -> list[Medicine]:
        return list(self.session.scalars(select(Medicine).where(Medicine.parent_id == parent_id)))

    def due_at(self, parent_id: uuid.UUID, slot: str) -> list[Medicine]:
        """Medicines due in a time slot: morning | afternoon | night."""
        return [m for m in self.list_for_parent(parent_id) if slot in m.times]
