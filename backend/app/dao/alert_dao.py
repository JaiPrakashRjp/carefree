import uuid
from datetime import datetime

from sqlalchemy import select

from app.dao.base_dao import BaseDAO
from app.models import Alert


class AlertDAO(BaseDAO[Alert]):
    model = Alert

    def list_open(self) -> list[Alert]:
        return list(self.session.scalars(select(Alert).where(Alert.acknowledged_at.is_(None))))

    def open_for_parents(self, parent_ids: list[uuid.UUID]) -> list[Alert]:
        if not parent_ids:
            return []
        stmt = (
            select(Alert)
            .where(Alert.parent_id.in_(parent_ids), Alert.acknowledged_at.is_(None))
            .order_by(Alert.created_at.desc())
        )
        return list(self.session.scalars(stmt))

    def recent_for_parent(self, parent_id: uuid.UUID, limit: int = 20) -> list[Alert]:
        stmt = select(Alert).where(Alert.parent_id == parent_id).order_by(Alert.created_at.desc()).limit(limit)
        return list(self.session.scalars(stmt))

    def acknowledge(self, alert: Alert, by: str, at: datetime) -> None:
        alert.acknowledged_by = by
        alert.acknowledged_at = at

    def advance(self, alert: Alert, step: int, at: datetime) -> None:
        alert.step = step
        alert.last_step_at = at
