from datetime import datetime

from sqlalchemy import select

from app.dao.base_dao import BaseDAO
from app.models import Parent


class ParentDAO(BaseDAO[Parent]):
    model = Parent

    def get_by_whatsapp(self, whatsapp: str) -> Parent | None:
        return self.session.scalar(select(Parent).where(Parent.whatsapp == whatsapp))

    def list_active(self) -> list[Parent]:
        """Parents who consented and have not replied STOP."""
        stmt = select(Parent).where(Parent.consent_at.is_not(None), Parent.stopped_at.is_(None))
        return list(self.session.scalars(stmt))

    def set_consent(self, parent: Parent, at: datetime) -> None:
        parent.consent_at = at
        parent.stopped_at = None

    def set_stopped(self, parent: Parent, at: datetime) -> None:
        parent.stopped_at = at

    def mark_checkin_sent(self, parent: Parent, at: datetime) -> None:
        parent.last_checkin_sent_at = at

    def mark_inbound(self, parent: Parent, at: datetime) -> None:
        parent.last_inbound_at = at
