from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All configuration comes from environment variables (see .env.example)."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # App
    app_env: str = "development"
    app_base_url: str = "http://localhost:8000"
    frontend_origin: str = "http://localhost:3000"

    # Logging
    log_level: str = "INFO"  # DEBUG for even more detail
    log_file: str = ""  # e.g. /var/log/parentvox-dev/api.log (also always printed → journalctl)
    slow_request_ms: int = 3000  # requests slower than this are logged as warnings

    # Database (Postgres, e.g. Supabase). Shared with Alembic.
    database_url: str = ""

    # Gemini
    gemini_api_key: str = ""
    gemini_text_model: str = "gemini-flash-latest"
    gemini_tts_model: str = "gemini-2.5-flash-preview-tts"
    gemini_fallback_text_model: str = "gemini-3.5-flash"
    gemini_fallback_tts_model: str = "gemini-3.1-flash-tts-preview"
    gemini_live_model: str = "gemini-3.8-live"
    gemini_tts_voice: str = "Kore"
    gemini_thinking_level: str = "low"  # low | high | "" (model default)
    vertex_api_key: str = ""  # optional: Gemini through Google Cloud (Vertex AI) first, GEMINI_API_KEY as automatic backup
    usd_to_inr: float = 95.0  # fallback only: the live rate is fetched automatically (fx_service); prices per model are in app/pricing.py

    # WhatsApp Cloud API
    whatsapp_token: str = ""
    whatsapp_phone_number_id: str = ""
    whatsapp_business_account_id: str = ""
    whatsapp_api_version: str = "v21.0"
    whatsapp_verify_token: str = ""
    whatsapp_app_secret: str = ""
    wa_template_checkin: str = "parentvox_daily_checkin"
    wa_template_alert: str = "parentvox_urgent_alert"
    wa_template_contact_invite: str = "parentvox_contact_invite"
    wa_template_parent_intro: str = "parentvox_consent_request"  # Utility (the Marketing intro gets blocked)
    wa_template_child_welcome: str = "parentvox_child_welcome"
    wa_template_medicine: str = "parentvox_medicine_reminder"
    wa_template_summary: str = "parentvox_daily_summary"
    wa_template_language: str = "en"

    # Voice
    ffmpeg_path: str = "ffmpeg"

    # Admin
    admin_whatsapp: str = ""

    # Dashboard login
    jwt_secret: str = ""
    jwt_expire_hours: int = 12

    # Scheduling
    default_checkin_time: str = "09:00"
    parent_timezone: str = "Asia/Kolkata"
    summary_local_time: str = "19:00"  # default; each family chooses its own at sign-up
    medicine_reminder_gap_minutes: int = 10  # not marked Taken: remind again after this many minutes
    medicine_reminders: int = 3  # reminders per dose in all (first + follow-ups); then missed and the child is alerted
    medicine_late_minutes: int = 60  # a reminder later than this (e.g. server was down) is skipped
    no_reply_alert_hours: int = 4
    escalation_wait_minutes: int = 10
    enable_scheduler: bool = True


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
