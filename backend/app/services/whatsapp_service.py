"""Thin client for the WhatsApp Business Cloud API."""

import hashlib
import hmac
import logging

import httpx

from app.config import settings

log = logging.getLogger(__name__)

GRAPH = "https://graph.facebook.com"
MAX_BUTTON_TITLE = 20  # WhatsApp limit for reply-button titles
MAX_BUTTONS = 3


class WhatsAppError(RuntimeError):
    pass


def _clean_number(e164: str) -> str:
    return e164.lstrip("+")


def _clean_template_param(value: str) -> str:
    """Template parameters may not contain newlines, tabs or 4+ consecutive spaces."""
    value = " · ".join(line.strip() for line in value.splitlines() if line.strip())
    return " ".join(value.replace("\t", " ").split())[:1000]


class WhatsAppService:
    def __init__(self) -> None:
        self._base = f"{GRAPH}/{settings.whatsapp_api_version}"
        self._headers = {"Authorization": f"Bearer {settings.whatsapp_token}"}

    # ── sending ────────────────────────────────────────────────

    def _send(self, payload: dict) -> str:
        url = f"{self._base}/{settings.whatsapp_phone_number_id}/messages"
        body = {"messaging_product": "whatsapp", **payload}
        resp = httpx.post(url, json=body, headers=self._headers, timeout=20)
        if resp.status_code >= 400:
            raise WhatsAppError(f"WhatsApp send failed ({resp.status_code}): {resp.text}")
        return resp.json()["messages"][0]["id"]

    def send_text(self, to: str, body: str) -> str:
        return self._send({"to": _clean_number(to), "type": "text", "text": {"body": body[:4096]}})

    def send_buttons(self, to: str, body: str, buttons: list[tuple[str, str]]) -> str:
        """Interactive reply buttons (only inside the 24h customer-service window)."""
        action = {
            "buttons": [
                {"type": "reply", "reply": {"id": bid, "title": title[:MAX_BUTTON_TITLE]}}
                for bid, title in buttons[:MAX_BUTTONS]
            ]
        }
        return self._send(
            {
                "to": _clean_number(to),
                "type": "interactive",
                "interactive": {"type": "button", "body": {"text": body[:1024]}, "action": action},
            }
        )

    def send_template(
        self,
        to: str,
        name: str,
        body_params: list[str],
        button_payloads: list[str] | None = None,
    ) -> str:
        """Pre-approved template. Required for any business-initiated message outside the 24h window."""
        components: list[dict] = []
        if body_params:
            components.append(
                {
                    "type": "body",
                    "parameters": [{"type": "text", "text": _clean_template_param(p)} for p in body_params],
                }
            )
        for index, payload in enumerate(button_payloads or []):
            components.append(
                {
                    "type": "button",
                    "sub_type": "quick_reply",
                    "index": str(index),
                    "parameters": [{"type": "payload", "payload": payload}],
                }
            )
        return self._send(
            {
                "to": _clean_number(to),
                "type": "template",
                "template": {
                    "name": name,
                    "language": {"code": settings.wa_template_language},
                    "components": components,
                },
            }
        )

    def send_voice(self, to: str, ogg_opus: bytes) -> str:
        media_id = self.upload_media(ogg_opus, "audio/ogg", "reply.ogg")
        return self._send({"to": _clean_number(to), "type": "audio", "audio": {"id": media_id}})

    # ── media ──────────────────────────────────────────────────

    def upload_media(self, data: bytes, mime: str, filename: str) -> str:
        url = f"{self._base}/{settings.whatsapp_phone_number_id}/media"
        resp = httpx.post(
            url,
            headers=self._headers,
            data={"messaging_product": "whatsapp", "type": mime},
            files={"file": (filename, data, mime)},
            timeout=60,
        )
        if resp.status_code >= 400:
            raise WhatsAppError(f"Media upload failed ({resp.status_code}): {resp.text}")
        return resp.json()["id"]

    def download_media(self, media_id: str) -> tuple[bytes, str]:
        meta = httpx.get(f"{self._base}/{media_id}", headers=self._headers, timeout=20)
        if meta.status_code >= 400:
            raise WhatsAppError(f"Media lookup failed ({meta.status_code}): {meta.text}")
        info = meta.json()
        file = httpx.get(info["url"], headers=self._headers, timeout=60)
        if file.status_code >= 400:
            raise WhatsAppError(f"Media download failed ({file.status_code})")
        return file.content, info.get("mime_type", "audio/ogg").split(";")[0]

    # ── webhook security ───────────────────────────────────────

    @staticmethod
    def verify_signature(raw_body: bytes, signature_header: str | None) -> bool:
        """Checks Meta's X-Hub-Signature-256 header. Skipped only if no app secret is configured (local dev)."""
        if not settings.whatsapp_app_secret:
            log.warning("WHATSAPP_APP_SECRET not set: webhook signature NOT verified")
            return True
        if not signature_header or not signature_header.startswith("sha256="):
            return False
        expected = hmac.new(settings.whatsapp_app_secret.encode(), raw_body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature_header.removeprefix("sha256="))


whatsapp = WhatsAppService()
