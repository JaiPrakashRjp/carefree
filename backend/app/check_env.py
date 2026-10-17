"""Shows which .env settings are filled in, without printing any secret values.

Run:  python -m app.check_env
"""

import shutil

from app.config import settings

GROUPS: list[tuple[str, list[tuple[str, str]]]] = [
    ("Needed to run at all", [("DATABASE_URL", "database_url")]),
    ("AI (Gemini)", [
        ("GEMINI_API_KEY", "gemini_api_key"),
        ("GEMINI_TEXT_MODEL", "gemini_text_model"),
        ("GEMINI_TTS_MODEL", "gemini_tts_model"),
    ]),
    ("WhatsApp", [
        ("WHATSAPP_TOKEN", "whatsapp_token"),
        ("WHATSAPP_PHONE_NUMBER_ID", "whatsapp_phone_number_id"),
        ("WHATSAPP_VERIFY_TOKEN", "whatsapp_verify_token"),
        ("WHATSAPP_APP_SECRET", "whatsapp_app_secret"),
    ]),
    ("Founder / admin", [
        ("ADMIN_WHATSAPP", "admin_whatsapp"),
        ("JWT_SECRET", "jwt_secret"),
    ]),
]


def main() -> None:
    missing = 0
    for title, keys in GROUPS:
        print(f"\n{title}")
        for env_name, attr in keys:
            ok = bool(getattr(settings, attr))
            missing += not ok
            print(f"  {'OK     ' if ok else 'MISSING'}  {env_name}")
    ffmpeg = shutil.which(settings.ffmpeg_path)
    print(f"\nVoice notes\n  {'OK     ' if ffmpeg else 'MISSING'}  ffmpeg ({settings.ffmpeg_path})")
    vertex = "ON (Vertex AI first, Gemini key as backup)" if settings.vertex_api_key else "off (Gemini key only)"
    print(f"\nOptional\n  VERTEX_API_KEY: {vertex}")
    print(f"\n{missing} setting(s) missing." if missing else "\nAll settings present.")


if __name__ == "__main__":
    main()
