from fastapi import APIRouter
from sqlalchemy import text

from app.db import engine
from app.services.monitoring_service import job_status

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict:
    try:
        with engine.connect() as conn:
            conn.execute(text("select 1"))
        db = "ok"
    except Exception as exc:
        db = f"error: {exc.__class__.__name__}"
    return {"status": "ok" if db == "ok" else "degraded", "database": db, "jobs": job_status}
