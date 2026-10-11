"""Gunicorn settings for the ParentVox API (used by deploy/systemd/parentvox-api*.service).

ONE worker on purpose: the scheduler (check-ins, medicine reminders, summaries) runs inside the
worker process, so a second worker would send every WhatsApp message twice.
"""

import os

bind = f"127.0.0.1:{os.environ.get('PORT', '8100')}"  # only nginx talks to it
workers = 1
worker_class = "uvicorn.workers.UvicornWorker"
timeout = 120  # AI calls (Gemini) can take a while
graceful_timeout = 30
keepalive = 5
accesslog = None  # the app logs every request itself (real client IP, timing, request id) → journalctl
errorlog = "-"
loglevel = "info"
