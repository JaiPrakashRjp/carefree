import logging

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, Request
from fastapi.responses import PlainTextResponse

from app.config import settings
from app.services import reply_service
from app.services.whatsapp_service import WhatsAppService

log = logging.getLogger(__name__)

router = APIRouter(prefix="/webhooks/whatsapp", tags=["whatsapp"])


@router.get("", response_class=PlainTextResponse)
def verify(
    mode: str = Query(alias="hub.mode"),
    token: str = Query(alias="hub.verify_token"),
    challenge: str = Query(alias="hub.challenge"),
) -> str:
    """Meta calls this once when you register the webhook URL."""
    if mode == "subscribe" and token == settings.whatsapp_verify_token:
        log.info("Meta webhook verified")
        return challenge
    log.warning("Meta webhook verification FAILED (mode=%s): verify token does not match WHATSAPP_VERIFY_TOKEN", mode)
    raise HTTPException(status_code=403, detail="Verification failed")


@router.post("")
async def receive(request: Request, background: BackgroundTasks) -> dict:
    raw = await request.body()
    if not WhatsAppService.verify_signature(raw, request.headers.get("X-Hub-Signature-256")):
        log.warning("Webhook with a bad signature rejected (not from Meta, or WHATSAPP_APP_SECRET is wrong)")
        raise HTTPException(status_code=401, detail="Bad signature")

    payload = await request.json()
    messages = statuses = 0
    for entry in payload.get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value", {})
            # One WhatsApp account can hold several numbers (e.g. SLV's own number + ParentVox).
            # Only handle messages and receipts for OUR number; leave the others alone.
            number_id = value.get("metadata", {}).get("phone_number_id")
            if number_id and number_id != settings.whatsapp_phone_number_id:
                log.info("Ignoring webhook for another number on this account (%s)", number_id)
                continue
            for msg in value.get("messages", []):
                # Reply to Meta fast; do the slow AI work in the background.
                background.add_task(reply_service.handle_incoming, msg)
                messages += 1
            for st in value.get("statuses", []):
                # Delivery receipts: sent / delivered / read / failed (with the reason).
                background.add_task(reply_service.handle_status, st)
                statuses += 1
                log.debug("Receipt %s for %s", st.get("status"), st.get("id"))
    if messages:
        log.info("Webhook: %d new message(s), %d receipt(s)", messages, statuses)
    return {"status": "ok"}
