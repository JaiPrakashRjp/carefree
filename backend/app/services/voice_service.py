"""Turns AI text into a WhatsApp voice note (OGG/Opus) and sends it, falling back to text."""

import logging
import subprocess

from app.config import settings
from app.services.ai_service import ai
from app.services.whatsapp_service import whatsapp

log = logging.getLogger(__name__)


class VoiceError(RuntimeError):
    pass


def pcm_to_ogg_opus(pcm: bytes, sample_rate: int = 24000) -> bytes:
    """Gemini TTS returns raw PCM; WhatsApp voice notes need OGG/Opus. Requires ffmpeg."""
    cmd = [
        settings.ffmpeg_path, "-hide_banner", "-loglevel", "error",
        "-f", "s16le", "-ar", str(sample_rate), "-ac", "1", "-i", "pipe:0",
        "-c:a", "libopus", "-b:a", "32k", "-f", "ogg", "pipe:1",
    ]
    try:
        result = subprocess.run(cmd, input=pcm, capture_output=True, timeout=60, check=True)
    except FileNotFoundError as exc:
        raise VoiceError(f"ffmpeg not found at '{settings.ffmpeg_path}'") from exc
    except subprocess.CalledProcessError as exc:
        raise VoiceError(f"ffmpeg failed: {exc.stderr.decode(errors='ignore')}") from exc
    return result.stdout


def send_spoken(to: str, text: str) -> tuple[str, str]:
    """Send `text` as a voice note; if voice fails for any reason, send it as text.

    Returns (wa_message_id, kind) where kind is "voice" or "text".
    """
    try:
        ogg = pcm_to_ogg_opus(ai.text_to_speech(text))
        return whatsapp.send_voice(to, ogg), "voice"
    except Exception:
        log.exception("Voice note failed, falling back to text")
        return whatsapp.send_text(to, text), "text"
