from datetime import date, datetime, time, timezone
from zoneinfo import ZoneInfo

from app.config import settings


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def local_now(tz: str) -> datetime:
    return now_utc().astimezone(ZoneInfo(tz))


def parent_now(parent) -> datetime:
    """Now in the parent's own time zone (set at sign-up; PARENT_TIMEZONE is only the default)."""
    return local_now(parent.timezone or settings.parent_timezone)


def parent_today(parent) -> date:
    return parent_now(parent).date()


def at_local(day: date, hhmm: str, tz: str) -> datetime:
    """A wall-clock time on a given day in a time zone, as an aware datetime."""
    return datetime.combine(day, parse_hhmm(hhmm), tzinfo=ZoneInfo(tz))


def parse_hhmm(value: str) -> time:
    hours, minutes = value.split(":")
    return time(int(hours), int(minutes))


def is_same_local_day(moment: datetime | None, tz: str, day: date) -> bool:
    return moment is not None and moment.astimezone(ZoneInfo(tz)).date() == day


def to_e164(wa_number: str) -> str:
    """WhatsApp sends numbers without '+'; we store E.164 with '+'."""
    return wa_number if wa_number.startswith("+") else f"+{wa_number}"


def normalise_text(text: str) -> str:
    return " ".join(text.lower().strip().strip(".!?").split())
