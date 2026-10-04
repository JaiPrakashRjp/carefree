import uuid

from sqlalchemy import select

from app.dao.base_dao import BaseDAO
from app.models import Memory


class MemoryDAO(BaseDAO[Memory]):
    model = Memory

    def add_many(self, parent_id: uuid.UUID, facts: list[str]) -> None:
        for fact in facts:
            if fact.strip():
                self.session.add(Memory(parent_id=parent_id, fact=fact.strip()))
        self.session.flush()

    def recent(self, parent_id: uuid.UUID, limit: int = 15) -> list[Memory]:
        stmt = select(Memory).where(Memory.parent_id == parent_id).order_by(Memory.created_at.desc()).limit(limit)
        return list(self.session.scalars(stmt))
