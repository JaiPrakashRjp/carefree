import uuid
from collections import defaultdict
from datetime import date, datetime

from sqlalchemy import func, select

from app.dao.base_dao import BaseDAO
from app.models import AIUsage, Message


class UsageDAO(BaseDAO[AIUsage]):
    model = AIUsage

    def for_messages(self, message_ids: list[uuid.UUID]) -> dict[uuid.UUID, list[AIUsage]]:
        """Gemini calls behind each message (e.g. understanding the parent + writing the reply + the voice)."""
        if not message_ids:
            return {}
        stmt = select(AIUsage).where(AIUsage.message_id.in_(message_ids)).order_by(AIUsage.created_at)
        out: dict[uuid.UUID, list[AIUsage]] = defaultdict(list)
        for row in self.session.scalars(stmt):
            out[row.message_id].append(row)
        return out

    @staticmethod
    def _sums(usd_to_inr: float):
        """Rupees use each call's own rate (the rate that day); `usd_to_inr` only for rows saved without one."""
        return (
            func.count(),
            func.coalesce(func.sum(AIUsage.text_in_tokens + AIUsage.audio_in_tokens), 0),
            func.coalesce(func.sum(AIUsage.out_tokens), 0),
            func.coalesce(func.sum(AIUsage.cost_usd), 0),
            func.coalesce(func.sum(AIUsage.cost_usd * func.coalesce(AIUsage.usd_to_inr, usd_to_inr)), 0),
        )

    def grouped(self, start: datetime, end: datetime, usd_to_inr: float, *columns) -> list[tuple]:
        """(group columns..., calls, in_tokens, out_tokens, cost_usd, cost_inr) for calls in [start, end)."""
        stmt = (
            select(*columns, *self._sums(usd_to_inr))
            .where(AIUsage.created_at >= start, AIUsage.created_at < end)
            .group_by(*columns)
        )
        return [tuple(r) for r in self.session.execute(stmt)]

    def by_day(self, start: datetime, end: datetime, tz: str, usd_to_inr: float) -> list[tuple]:
        day = func.date(func.timezone(tz, AIUsage.created_at))
        rows = self.grouped(start, end, usd_to_inr, day)
        return sorted(rows, key=lambda r: r[0], reverse=True)

    def calls(
        self,
        start: datetime,
        end: datetime,
        *,
        family_id: uuid.UUID | None = None,
        parent_id: uuid.UUID | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[tuple[AIUsage, Message | None]]:
        """Newest first, with the message each call produced (if any)."""
        stmt = (
            select(AIUsage, Message)
            .outerjoin(Message, Message.id == AIUsage.message_id)
            .where(AIUsage.created_at >= start, AIUsage.created_at < end)
        )
        if family_id is not None:
            stmt = stmt.where(AIUsage.family_id == family_id)
        if parent_id is not None:
            stmt = stmt.where(AIUsage.parent_id == parent_id)
        stmt = stmt.order_by(AIUsage.created_at.desc()).offset(offset).limit(limit)
        return [(u, m) for u, m in self.session.execute(stmt)]
