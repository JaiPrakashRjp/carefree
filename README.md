# CareCall (MVP)

A WhatsApp-first AI companion that checks on aging parents every day in their language and alerts their children when something is wrong.

```
carecall/
├── backend/    Python · FastAPI · SQLAlchemy · Alembic · Gemini · WhatsApp Cloud API
└── frontend/   Next.js (TSX) · GSAP · Framer Motion
```

## Backend structure

```
backend/app/
├── main.py          FastAPI app + scheduler start/stop
├── config.py        All settings, read from .env
├── db.py            SQLAlchemy engine, Base, get_session()
├── prompt.py        ALL AI prompts and fixed message texts (edit wording here)
├── utils.py         Time zones, phone formats
├── models/          SQLAlchemy tables (Family, Parent, Medicine, Contact, Profile, Message, DailyCheck, Memory, Alert)
├── schemas/         Pydantic: sign-up form + AI outputs (CareProfile, ReplyAnalysis)
├── dao/             Database access only, one DAO per table
├── services/        Business logic
│   ├── signup_service      Save form → AI profile → consent messages
│   ├── profile_service     Care profile ("catalogue"), with non-AI fallback
│   ├── checkin_service     Morning check-in, medicine buttons, no-reply / missed-medicine follow-ups
│   ├── reply_service       Every incoming WhatsApp message (parent, contact, child, founder)
│   ├── alert_service       Alerts + escalation chain + "OK" acknowledgement
│   ├── summary_service     Daily summary to the child at 7 PM their time
│   ├── ai_service          Gemini calls (understanding, greetings, summaries, text-to-speech)
│   ├── voice_service       Text → voice note (ffmpeg), falls back to text
│   ├── whatsapp_service    WhatsApp Cloud API client
│   ├── conversation_service  Sends AND records every message (full history per family / parent)
│   ├── monitoring_service  Founder alerts + job health
│   └── scheduler           Background jobs (every 1–5 min)
└── routes/          /api/signup · /webhooks/whatsapp · /health · /api/admin/* (history, needs X-Admin-Key)
```

## 1. Backend setup

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows   (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env            # then fill in the values
python -m app.check_env           # shows which settings are filled in (never prints secrets)
alembic upgrade head              # creates / updates all tables
uvicorn app.main:app --reload --port 8000
```

- **Database:** any Postgres. On Supabase, use the connection string with the `postgresql+psycopg://` prefix.
- **ffmpeg** must be installed for voice notes (https://ffmpeg.org/download.html, or `winget install ffmpeg`). Without it, replies are sent as text.
- Run with **one worker only**, or scheduled jobs run twice.
- New table change? Edit a model, then: `alembic revision --autogenerate -m "describe change"` and `alembic upgrade head`.

## 2. Frontend setup

```bash
cd frontend
npm install
copy .env.local.example .env.local
npm run dev                        # http://localhost:3000
```

## Conversation history

Every WhatsApp message (parent chats, voice-note transcripts, alerts, daily summaries, consent and contact
messages) is stored in `messages` with its `family_id`, `parent_id`, who it was with (`party`) and whether it was
delivered (`status`).

- View it at **http://localhost:3000/admin** (enter `ADMIN_API_KEY`).
- API: `GET /api/admin/families`, `GET /api/admin/parents/{id}/conversation`, `GET /api/admin/families/{id}/conversation`
  with header `X-Admin-Key`.

## 3. WhatsApp setup

1. Meta for Developers → create an app → add **WhatsApp** → copy the token and phone number ID into `.env`.
2. Webhook URL: `https://YOUR-BACKEND/webhooks/whatsapp`, verify token = `WHATSAPP_VERIFY_TOKEN`. Subscribe to **messages**.
   For local testing, expose port 8000 with a tunnel (e.g. `ngrok http 8000`).
3. Create these **message templates** (category: Utility) and wait for approval. Names must match `.env`.

| Template | Body text (variables in {{ }}) | Quick-reply buttons |
|---|---|---|
| `parent_intro` | Namaste {{1}} 🙏 {{2}} has arranged CareCall for you. Every morning we will send you a short message to ask how you are. In any emergency, always call 112 first. Is it okay if we message you every day? | Yes · No |
| `contact_invite` | Hello {{1}}, {{2}} has added you as an emergency contact for {{3}} on CareCall. If something seems wrong and {{2}} cannot be reached, we will message you. | Yes, I accept |
| `daily_checkin` | Good morning {{1}} 🙏 How are you feeling today? Tap a button or send us a voice message. | All good · I need help |
| `urgent_alert` | 🚨 {{1}} ALERT for {{2}}: {{3}}. Address: {{4}}. Nearest hospital: {{5}}. If this is an emergency, call 112 now. | I'm handling it |
| `daily_summary` | Today's update for {{1}}: {{2}} | (none) |

Button order matters: the code sends payloads in this order (e.g. `parent_intro` → `consent_yes`, `consent_no`).

## 4. Before the first real family

- [ ] Set `ADMIN_WHATSAPP` to your number, and message the bot once a day so admin alerts can reach you.
- [ ] Test the full loop on your own phones: sign up → consent → check-in → voice reply → summary.
- [ ] Test danger detection: send "I fell", "seene mein dard hai" and similar. Every one must raise an URGENT alert.
- [ ] Test escalation: ignore an alert for 10 minutes and confirm the next contact is messaged; reply OK to stop it.
- [ ] Add a privacy policy and terms page (needed for WhatsApp approval and trust).

## Known MVP limits

- All parents are assumed to be in India time (`PARENT_TIMEZONE`).
- Urgent alerts go by WhatsApp. Automated phone calls (Twilio / Exotel) come later; during beta, the founder calls families personally.
- Afternoon / night medicine questions are only sent if the parent messaged in the last 24h (no paid template).
