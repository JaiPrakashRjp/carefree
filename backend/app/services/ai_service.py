"""All calls to Google Gemini. Prompts come from app/prompt.py."""

import json
import logging
import time
from collections.abc import Callable
from functools import cached_property
from typing import TypeVar

from google import genai
from google.genai import errors, types
from pydantic import BaseModel

from app import prompt
from app.config import settings
from app.schemas import CareProfile, ReplyAnalysis
from app.services import usage_service

log = logging.getLogger(__name__)

SchemaT = TypeVar("SchemaT", bound=BaseModel)
ResultT = TypeVar("ResultT")

RETRYABLE_STATUS = {429, 500, 502, 503, 504}  # rate limit / overloaded / temporary server errors
RETRY_DELAYS = (1.0, 3.0)  # seconds between attempts on the same model
NO_AFC = types.AutomaticFunctionCallingConfig(disable=True)  # we never give Gemini tools
COOLDOWN_SECONDS = 300  # a model that stayed busy is skipped for 5 minutes, so replies stay fast
_busy_until: dict[str, float] = {}


class AIError(RuntimeError):
    pass


def gemini_schema(model: type[BaseModel]) -> dict:
    """Pydantic JSON schema without "default" keys (Gemini rejects them). Defaults still apply when parsing."""

    def strip(node):
        if isinstance(node, dict):
            return {k: strip(v) for k, v in node.items() if k not in ("default", "title")}
        if isinstance(node, list):
            return [strip(v) for v in node]
        return node

    return strip(model.model_json_schema())


class AIService:
    @cached_property
    def _client(self) -> genai.Client:
        if not settings.gemini_api_key:
            raise AIError("GEMINI_API_KEY is not set in .env")
        return genai.Client(api_key=settings.gemini_api_key)

    @cached_property
    def _vertex(self) -> genai.Client | None:
        """The same models through Google Cloud (Vertex AI), paid from Google Cloud credits. None when not set up."""
        return genai.Client(vertexai=True, api_key=settings.vertex_api_key) if settings.vertex_api_key else None

    # ── low level ──────────────────────────────────────────────

    @staticmethod
    def _with_fallback(models: list[str], call: Callable[[str], ResultT]) -> ResultT:
        """Try each model in order; retry temporary errors (overloaded, rate limit) with a short backoff.
        A parent's reply must not be lost because one model is busy."""
        last: Exception | None = None
        candidates = list(dict.fromkeys(m for m in models if m))  # de-duplicate, keep order
        ready = [m for m in candidates if _busy_until.get(m, 0) <= time.monotonic()]
        for model in ready or candidates:  # if every model is cooling down, try them all anyway
            for attempt, delay in enumerate((*RETRY_DELAYS, None)):
                try:
                    return call(model)
                except errors.APIError as exc:
                    last = exc
                    if exc.code not in RETRYABLE_STATUS:
                        raise
                    log.warning("Gemini %s busy (%s), attempt %d", model, exc.code, attempt + 1)
                    if delay is not None:
                        time.sleep(delay)
            _busy_until[model] = time.monotonic() + COOLDOWN_SECONDS
            log.warning("Gemini %s unavailable, skipping it for %ds and trying fallback", model, COOLDOWN_SECONDS)
        raise AIError(f"All Gemini models unavailable: {last}") from last

    def _generate(self, model: str, contents, config: types.GenerateContentConfig, purpose: str):
        """One Gemini call; its tokens, time and cost are recorded (see usage_service).

        With VERTEX_API_KEY set, Vertex AI is tried first. If it fails for ANY reason (account restricted, quota,
        busy, model not available there) the same call goes through GEMINI_API_KEY, so a parent never notices.
        """
        if self._vertex is not None:
            started = time.perf_counter()
            try:
                resp = self._vertex.models.generate_content(model=model, contents=contents, config=config)
            except Exception as exc:
                log.warning("Vertex AI failed for %s (%s); using the Gemini API key instead", model, exc)
                _alert_vertex_fallback(model, exc)
            else:
                _safe_record(resp, model, purpose, started, route="vertex")
                return resp
        started = time.perf_counter()
        resp = self._client.models.generate_content(model=model, contents=contents, config=config)
        _safe_record(resp, model, purpose, started, route="api")
        return resp

    def _text_models(self) -> list[str]:
        return [settings.gemini_text_model, settings.gemini_fallback_text_model]

    @staticmethod
    def _thinking() -> types.ThinkingConfig | None:
        """Gemini 3 models think before answering; "low" keeps WhatsApp replies fast."""
        level = settings.gemini_thinking_level.strip().upper()
        return types.ThinkingConfig(thinking_level=level) if level else None

    def _generate_json(self, contents: list, schema: type[SchemaT], purpose: str, system: str | None = None) -> SchemaT:
        def call(model: str) -> SchemaT:
            resp = self._generate(
                model,
                contents,
                types.GenerateContentConfig(
                    system_instruction=system,
                    response_mime_type="application/json",
                    response_json_schema=gemini_schema(schema),  # Gemini must follow the exact shape
                    thinking_config=self._thinking(),
                    automatic_function_calling=NO_AFC,
                    temperature=0.4,
                ),
                purpose,
            )
            if not resp.text:
                raise AIError("Empty response from Gemini")
            return schema.model_validate_json(resp.text)

        return self._with_fallback(self._text_models(), call)

    def _generate_text(self, contents: list, purpose: str, system: str | None = None) -> str:
        def call(model: str) -> str:
            resp = self._generate(
                model,
                contents,
                types.GenerateContentConfig(
                    system_instruction=system, thinking_config=self._thinking(),
                    automatic_function_calling=NO_AFC, temperature=0.7
                ),
                purpose,
            )
            if not resp.text:
                raise AIError("Empty response from Gemini")
            return resp.text.strip()

        return self._with_fallback(self._text_models(), call)

    @staticmethod
    def _persona(call_name: str, language: str) -> str:
        return prompt.COMPANION_PERSONA.format(call_name=call_name, language=language)

    # ── features ───────────────────────────────────────────────

    def build_profile(self, form: dict) -> CareProfile:
        text = prompt.PROFILE_BUILDER_PROMPT.format(form_json=json.dumps(form, ensure_ascii=False, indent=2))
        return self._generate_json([text], CareProfile, "profile")

    def morning_greeting(self, profile: dict, memories: list[str], today: str) -> str:
        text = prompt.MORNING_GREETING_PROMPT.format(
            call_name=profile["call_name"],
            language=profile["language"],
            profile_json=json.dumps(profile, ensure_ascii=False),
            memories="\n".join(f"- {m}" for m in memories) or "- (none yet)",
            today=today,
        )
        return self._generate_text([text], "greeting", system=self._persona(profile["call_name"], profile["language"]))

    def understand_reply(
        self,
        profile: dict,
        medicines: list[str],
        memories: list[str],
        today: str,
        audio: tuple[bytes, str] | None = None,
        text: str | None = None,
        child_name: str = "their family",
        conversation: str = "",
    ) -> ReplyAnalysis:
        if audio is None and text is None:
            raise ValueError("Provide audio or text")
        instruction = prompt.REPLY_UNDERSTANDING_PROMPT.format(
            call_name=profile["call_name"],
            language=profile["language"],
            child_name=child_name,
            conversation=conversation or "- (no earlier messages)",
            input_description=prompt.INPUT_VOICE if audio else prompt.INPUT_TEXT.format(text=text),
            profile_json=json.dumps(profile, ensure_ascii=False),
            medicines="\n".join(f"- {m}" for m in medicines) or "- (none)",
            memories="\n".join(f"- {m}" for m in memories) or "- (none yet)",
            today=today,
        )
        contents: list = [instruction]
        if audio:
            data, mime = audio
            contents.append(types.Part.from_bytes(data=data, mime_type=mime))
        return self._generate_json(
            contents, ReplyAnalysis, "reply", system=self._persona(profile["call_name"], profile["language"])
        )

    def daily_summary(self, child_name: str, call_name: str, check: dict) -> str:
        text = prompt.DAILY_SUMMARY_PROMPT.format(
            child_name=child_name,
            call_name=call_name,
            check_json=json.dumps(check, ensure_ascii=False, default=str),
        )
        return self._generate_text([text], "summary")

    def translate(self, text: str, language: str) -> str:
        """Short fixed notices (e.g. "your son has seen your message") in the parent's language."""
        if language.lower() == "english":
            return text
        return self._generate_text([f"Translate into simple, warm, spoken {language}. Return only the translation:\n{text}"], "translate")

    def text_to_speech(self, text: str) -> bytes:
        """Returns raw PCM audio (16-bit, 24 kHz, mono)."""

        def call(model: str) -> bytes:
            resp = self._generate(
                model,
                text,
                types.GenerateContentConfig(
                    automatic_function_calling=NO_AFC,
                    response_modalities=["AUDIO"],
                    speech_config=types.SpeechConfig(
                        voice_config=types.VoiceConfig(
                            prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=settings.gemini_tts_voice)
                        )
                    ),
                ),
                "voice",
            )
            try:
                return resp.candidates[0].content.parts[0].inline_data.data
            except (AttributeError, IndexError, TypeError) as exc:
                raise AIError("No audio returned by TTS model") from exc

        return self._with_fallback([settings.gemini_tts_model, settings.gemini_fallback_tts_model], call)


VERTEX_ALERT_EVERY = 3600  # seconds: at most one "Vertex AI failed" WhatsApp to the founder per hour
_last_vertex_alert = 0.0


def _alert_vertex_fallback(model: str, exc: Exception) -> None:
    """Tell the founder (at most hourly) that calls are going through the paid Gemini key instead of Vertex credits."""
    global _last_vertex_alert
    if time.monotonic() - _last_vertex_alert < VERTEX_ALERT_EVERY:
        return
    _last_vertex_alert = time.monotonic()
    from app.services.monitoring_service import notify_admin  # local import: monitoring imports WhatsApp

    notify_admin(
        f"Vertex AI failed for {model}, so AI calls are using the Gemini API key (paid) instead of Google Cloud "
        f"credits. Parents are not affected. Check Google Cloud billing / the Vertex key. Error: {str(exc)[:300]}"
    )


def _safe_record(resp, model: str, purpose: str, started: float, route: str) -> None:
    try:
        _record_usage(resp, model, purpose, int((time.perf_counter() - started) * 1000), route)
    except Exception:
        log.exception("Could not record AI usage")


def _record_usage(resp, model: str, purpose: str, duration_ms: int, route: str = "api") -> None:
    """Token counts from Gemini's usage_metadata. Voice notes from parents are billed as audio input.
    Calls through Vertex AI are marked "· vertex" after the model name, so the AI usage page shows the route."""
    meta = resp.usage_metadata
    prompt_tokens = (meta.prompt_token_count or 0) if meta else 0
    audio_in = sum(
        d.token_count or 0
        for d in ((meta.prompt_tokens_details or []) if meta else [])
        if d.modality == types.MediaModality.AUDIO
    )
    thinking = (meta.thoughts_token_count or 0) if meta else 0
    answer = (meta.candidates_token_count or 0) if meta else 0
    if purpose == "voice" and not answer:  # not always reported for TTS: audio is 25 tokens per second
        try:
            pcm = resp.candidates[0].content.parts[0].inline_data.data
            answer = round(len(pcm) / (2 * 24000) * 25)  # 16-bit mono at 24 kHz
        except (AttributeError, IndexError, TypeError):
            pass
    usage_service.record(
        purpose=purpose,
        model=(resp.model_version or model).removeprefix("models/") + (" · vertex" if route == "vertex" else ""),
        text_in=max(prompt_tokens - audio_in, 0),
        audio_in=audio_in,
        out=answer + thinking,
        thinking=thinking,
        duration_ms=duration_ms,
    )


ai = AIService()
