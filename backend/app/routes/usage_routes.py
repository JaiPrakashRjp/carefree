"""Staff API: what Gemini costs us. Tokens, time and money per day, per family / parent, per model and per call."""

import uuid
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select

from app.config import settings
from app.dao.usage_dao import UsageDAO
from app.db import get_session
from app.models import AIUsage, Family, Parent
from app.routes.deps import any_staff
from app.schemas.usage import AICallOut, UsageCall, UsageCallsOut, UsageDay, UsageGroup, UsageParent, UsageReport, UsageTotals

router = APIRouter(prefix="/api/admin/usage", tags=["AI usage"], dependencies=[Depends(any_staff)])

MAX_DAYS = 366


def inr(usd: float) -> float:
    return round(usd * settings.usd_to_inr, 4)


def ai_call_out(u: AIUsage) -> AICallOut:
    cost = float(u.cost_usd)
    return AICallOut(
        model=u.model, purpose=u.purpose, text_in_tokens=u.text_in_tokens, audio_in_tokens=u.audio_in_tokens,
        out_tokens=u.out_tokens, thinking_tokens=u.thinking_tokens, duration_ms=u.duration_ms,
        cost_usd=cost, cost_inr=inr(cost), created_at=u.created_at,
    )


def _totals(calls: int, tokens_in: int, tokens_out: int, cost: float) -> dict:
    cost = float(cost)
    return {
        "calls": int(calls), "in_tokens": int(tokens_in), "out_tokens": int(tokens_out),
        "cost_usd": round(cost, 6), "cost_inr": inr(cost),
    }


def _range(start: date | None, end: date | None) -> tuple[date, date, datetime, datetime]:
    """Days in India time (inclusive) → a [from, to) UTC-aware range. Default: the last 30 days."""
    tz = ZoneInfo(settings.parent_timezone)
    today = datetime.now(tz).date()
    end = end or today
    start = start or end - timedelta(days=29)
    if start > end or (end - start).days >= MAX_DAYS:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Choose a range of 1 to {MAX_DAYS} days")
    begin = datetime.combine(start, time.min, tzinfo=tz)
    return start, end, begin, datetime.combine(end + timedelta(days=1), time.min, tzinfo=tz)


@router.get("", response_model=UsageReport)
def usage_report(
    start: date | None = Query(default=None, description="First day (YYYY-MM-DD, India time)"),
    end: date | None = Query(default=None, description="Last day, inclusive"),
) -> UsageReport:
    first, last, begin, until = _range(start, end)
    with get_session() as session:
        dao = UsageDAO(session)
        days = dao.by_day(begin, until, settings.parent_timezone)
        per_parent = dao.grouped(begin, until, AIUsage.family_id, AIUsage.parent_id)
        models = dao.grouped(begin, until, AIUsage.model)
        purposes = dao.grouped(begin, until, AIUsage.purpose)

        parent_ids = {p for _, p, *_ in per_parent if p}
        family_ids = {f for f, *_ in per_parent if f}
        parents = {p.id: p for p in session.scalars(select(Parent).where(Parent.id.in_(parent_ids)))} if parent_ids else {}
        families = {f.id: f for f in session.scalars(select(Family).where(Family.id.in_(family_ids)))} if family_ids else {}

        total = [sum(r[i] for r in days) for i in range(1, 5)]
        return UsageReport(
            start=first,
            end=last,
            usd_to_inr=settings.usd_to_inr,
            totals=UsageTotals(**_totals(*total)),
            days=[UsageDay(day=d, **_totals(*rest)) for d, *rest in days],
            parents=sorted(
                (
                    UsageParent(
                        family_id=f,
                        parent_id=p,
                        parent_name=parents[p].call_name if p in parents else "(no parent)",
                        family_name=families[f].child_name if f in families else "(no family)",
                        **_totals(*rest),
                    )
                    for f, p, *rest in per_parent
                ),
                key=lambda r: r.cost_usd,
                reverse=True,
            ),
            models=sorted((UsageGroup(key=k, **_totals(*rest)) for k, *rest in models), key=lambda r: -r.cost_usd),
            purposes=sorted((UsageGroup(key=k, **_totals(*rest)) for k, *rest in purposes), key=lambda r: -r.cost_usd),
        )


@router.get("/calls", response_model=UsageCallsOut)
def usage_calls(
    start: date | None = Query(default=None),
    end: date | None = Query(default=None),
    family_id: uuid.UUID | None = Query(default=None),
    parent_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
) -> UsageCallsOut:
    """Every Gemini call, newest first, with the message it produced."""
    _, _, begin, until = _range(start, end)
    with get_session() as session:
        rows = UsageDAO(session).calls(
            begin, until, family_id=family_id, parent_id=parent_id, limit=limit + 1, offset=offset
        )
        parent_ids = {u.parent_id for u, _ in rows if u.parent_id}
        family_ids = {u.family_id for u, _ in rows if u.family_id}
        parents = {p.id: p.call_name for p in session.scalars(select(Parent).where(Parent.id.in_(parent_ids)))} if parent_ids else {}
        families = {f.id: f.child_name for f in session.scalars(select(Family).where(Family.id.in_(family_ids)))} if family_ids else {}
        calls = [
            UsageCall(
                id=u.id,
                parent_id=u.parent_id,
                family_id=u.family_id,
                parent_name=parents.get(u.parent_id),
                family_name=families.get(u.family_id),
                message_id=u.message_id,
                message_text=(m.content or "")[:160] if m else None,
                **ai_call_out(u).model_dump(),
            )
            for u, m in rows[:limit]
        ]
        return UsageCallsOut(calls=calls, has_more=len(rows) > limit)
