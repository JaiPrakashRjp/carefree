"""Live US dollar → Indian rupee rate, for showing AI costs in ₹.

Free sources (no API key) that publish a new rate once a day. We check every few hours and keep the last good
rate in memory; if every source fails we keep that rate (or settings.usd_to_inr at startup), so costs always show.
"""

import logging
import threading
import time
from dataclasses import dataclass
from datetime import datetime

import httpx

from app.config import settings
from app.utils import now_utc

log = logging.getLogger(__name__)

REFRESH_SECONDS = 3 * 3600
RETRY_SECONDS = 15 * 60  # after a failed refresh, try again sooner
SOURCES = (
    ("open.er-api.com", "https://open.er-api.com/v6/latest/USD", lambda d: d["rates"]["INR"]),
    ("frankfurter.dev", "https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR", lambda d: d["rates"]["INR"]),
)


@dataclass(frozen=True)
class Rate:
    usd_to_inr: float
    source: str  # where it came from, or "fixed" (settings) when no live rate yet
    updated_at: datetime | None


_rate = Rate(settings.usd_to_inr, "fixed", None)
_next_check = 0.0
_lock = threading.Lock()


def _fetch() -> Rate | None:
    for name, url, pick in SOURCES:
        try:
            resp = httpx.get(url, timeout=5)
            resp.raise_for_status()
            value = float(pick(resp.json()))
            if 50 < value < 200:  # sanity check against a broken response
                return Rate(round(value, 4), name, now_utc())
            log.warning("Ignoring odd USD→INR rate %s from %s", value, name)
        except Exception as exc:
            log.warning("USD→INR rate from %s failed: %s", name, exc)
    return None


def current() -> Rate:
    """The latest rate; refreshes in the background caller's thread when due (at most every few hours)."""
    global _rate, _next_check
    if time.monotonic() < _next_check:
        return _rate
    with _lock:
        if time.monotonic() < _next_check:  # another thread just refreshed it
            return _rate
        fresh = _fetch()
        if fresh:
            if abs(fresh.usd_to_inr - _rate.usd_to_inr) >= 0.01:
                log.info("USD→INR rate now %.4f (%s)", fresh.usd_to_inr, fresh.source)
            _rate = fresh
            _next_check = time.monotonic() + REFRESH_SECONDS
        else:
            _next_check = time.monotonic() + RETRY_SECONDS
        return _rate


def usd_to_inr() -> float:
    return current().usd_to_inr
