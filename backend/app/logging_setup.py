"""One place to set up logging. Logs go to the console (→ journalctl on the server) and, if LOG_FILE is set,
also to a rotating file. Every line carries the request id, so one request can be followed end to end.

What we log: who did what, when, how long it took, and what went wrong (with the full error).
What we never log: passwords, tokens, API keys, or the text of health conversations.
"""

import contextvars
import logging
import logging.handlers
from pathlib import Path

from app.config import settings

request_id: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")

FORMAT = "%(asctime)s %(levelname)-7s [%(request_id)s] %(name)s: %(message)s"

# Chatty libraries: keep their warnings, drop their per-call INFO lines.
QUIET = ("httpx", "httpcore", "apscheduler", "google_genai", "urllib3", "multipart", "sqlalchemy.engine")


class _RequestIdFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id.get()
        return True


def setup() -> None:
    root = logging.getLogger()
    root.setLevel(settings.log_level.upper())
    for handler in list(root.handlers):  # replace gunicorn's / uvicorn's defaults, keep one format
        root.removeHandler(handler)

    handlers: list[logging.Handler] = [logging.StreamHandler()]
    if settings.log_file:
        Path(settings.log_file).parent.mkdir(parents=True, exist_ok=True)
        handlers.append(
            logging.handlers.RotatingFileHandler(settings.log_file, maxBytes=10_000_000, backupCount=10, encoding="utf-8")
        )
    for handler in handlers:
        handler.setFormatter(logging.Formatter(FORMAT))
        handler.addFilter(_RequestIdFilter())
        root.addHandler(handler)

    for name in QUIET:
        logging.getLogger(name).setLevel(logging.WARNING)
    # Our request log below replaces uvicorn's access log (which only sees nginx's 127.0.0.1).
    logging.getLogger("uvicorn.access").disabled = True
