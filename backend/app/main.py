import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import logging_setup
from app.config import settings
from app.routes import admin_router, auth_router, details_router, family_router, health_router, legal_router, signup_router, usage_router, user_router, webhook_router
from app.services import scheduler

logging_setup.setup()
log = logging.getLogger("app")

# Polled often by uptime checks; logging them would bury everything else.
QUIET_PATHS = {"/health"}


@asynccontextmanager
async def lifespan(_: FastAPI):
    log.info(
        "ParentVox API starting: env=%s, base=%s, frontend=%s, scheduler=%s, ai=%s (fallback %s), whatsapp number=%s, "
        "webhook signature check=%s, log level=%s%s",
        settings.app_env, settings.app_base_url, settings.frontend_origin,
        "ON" if settings.enable_scheduler else "OFF",
        settings.gemini_text_model, settings.gemini_fallback_text_model,
        settings.whatsapp_phone_number_id or "NOT SET",
        "ON" if settings.whatsapp_app_secret else "OFF",
        settings.log_level.upper(), f", file={settings.log_file}" if settings.log_file else "",
    )
    for name in ("database_url", "gemini_api_key", "whatsapp_token", "jwt_secret"):
        if not getattr(settings, name):
            log.warning("%s is not set in .env", name.upper())
    if settings.enable_scheduler:
        scheduler.start()
    yield
    scheduler.stop()
    log.info("ParentVox API stopped")


app = FastAPI(title="ParentVox API", version="0.1.0", lifespan=lifespan)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    """One line per request: who (IP), what (method + path), result (status) and how long it took."""
    rid = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:8]
    token = logging_setup.request_id.set(rid)
    ip = request.headers.get("X-Real-IP") or (request.client.host if request.client else "-")
    started = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        ms = (time.perf_counter() - started) * 1000
        log.exception("%s %s → 500 crashed after %.0fms (ip %s)", request.method, request.url.path, ms, ip)
        response = JSONResponse({"detail": "Something went wrong on our side. Please try again."}, status_code=500)
    else:
        ms = (time.perf_counter() - started) * 1000
        if request.url.path not in QUIET_PATHS or response.status_code >= 400:
            level = logging.INFO
            if response.status_code >= 500:
                level = logging.ERROR
            elif response.status_code >= 400 or ms > settings.slow_request_ms:
                level = logging.WARNING
            actor = getattr(request.state, "actor", None)
            log.log(level, "%s %s → %d in %.0fms (ip %s%s)", request.method, request.url.path, response.status_code, ms, ip,
                    f", by {actor}" if actor else "")
    finally:
        logging_setup.request_id.reset(token)
    response.headers["X-Request-ID"] = rid
    return response


@app.exception_handler(RequestValidationError)
async def log_validation_error(request: Request, exc: RequestValidationError):
    """422s (a form field the API did not accept): log which field and why. Never the values: they can be passwords."""
    problems = "; ".join(
        f"{'.'.join(str(p) for p in e.get('loc', ()))}: {e.get('msg')}" for e in exc.errors()
    )
    log.warning("%s %s rejected (422): %s", request.method, request.url.path, problems)
    return await request_validation_exception_handler(request, exc)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_methods=["GET", "POST", "PATCH", "PUT"],
    allow_headers=["Content-Type", "Authorization"],
    expose_headers=["X-Request-ID"],
)

app.include_router(health_router)
app.include_router(legal_router)
app.include_router(signup_router)
app.include_router(webhook_router)
app.include_router(auth_router)
app.include_router(user_router)
app.include_router(admin_router)
app.include_router(usage_router)
app.include_router(details_router)
app.include_router(family_router)
