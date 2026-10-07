"""Background jobs. Run the API with ONE worker so each job runs once."""

import logging

from apscheduler.schedulers.background import BackgroundScheduler

from app.db import get_session
from app.services import alert_service, checkin_service, summary_service
from app.services.monitoring_service import run_job

log = logging.getLogger(__name__)

scheduler = BackgroundScheduler(timezone="UTC", job_defaults={"coalesce": True, "max_instances": 1})


def _escalate() -> None:
    with get_session() as session:
        alert_service.escalate_due(session)


def start() -> None:
    jobs = [
        ("escalate_alerts", _escalate, 1),
        ("morning_checkins", checkin_service.run_due_checkins, 1),
        ("medicine_reminders", checkin_service.run_medicine_reminders, 1),
        ("medicine_followups", checkin_service.run_medicine_followups, 1),
        ("followups", checkin_service.run_followups, 5),
        ("daily_summaries", summary_service.run_due_summaries, 5),
    ]
    for name, fn, minutes in jobs:
        scheduler.add_job(run_job, "interval", minutes=minutes, args=[name, fn], id=name, replace_existing=True)
    scheduler.start()
    log.info("Scheduler started with %d jobs", len(jobs))


def stop() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
