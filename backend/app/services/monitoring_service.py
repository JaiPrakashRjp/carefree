"""Founder alerts and job health. If anything breaks, the founder must know immediately."""

import logging
import time
from collections.abc import Callable

from app.config import settings
from app.services.whatsapp_service import whatsapp
from app.utils import now_utc

log = logging.getLogger(__name__)

# name -> {"last_ok": iso, "last_error": str | None}
job_status: dict[str, dict] = {}


def notify_admin(text: str) -> None:
    """Best effort: WhatsApp the founder. Free-form text only arrives if the founder messaged the bot
    in the last 24h, so message the bot once a day (e.g. "hi") during beta."""
    log.warning("ADMIN: %s", text)
    if not settings.admin_whatsapp:
        return
    try:
        whatsapp.send_text(settings.admin_whatsapp, f"🛠 ParentVox admin\n{text}")
    except Exception:
        log.exception("Could not notify admin")


def run_job(name: str, fn: Callable[[], None]) -> None:
    """Wraps every scheduled job: records health and alerts the founder on failure."""
    started = time.perf_counter()
    try:
        fn()
        log.debug("Job %s done in %.0fms", name, (time.perf_counter() - started) * 1000)
        job_status[name] = {"last_ok": now_utc().isoformat(), "last_error": None}
    except Exception as exc:
        log.exception("Job %s failed", name)
        previous = job_status.get(name, {})
        job_status[name] = {"last_ok": previous.get("last_ok"), "last_error": repr(exc)}
        notify_admin(f"Job '{name}' failed: {exc!r}")
