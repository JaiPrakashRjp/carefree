"""
All AI prompts and fixed message texts live here. Services import from this file.
Edit wording here; never hard-code prompts inside services.
"""

# ─────────────────────────────────────────────────────────────
# Persona shared by every conversation with a parent
# ─────────────────────────────────────────────────────────────
COMPANION_PERSONA = """You are ParentVox, a warm, patient companion who checks on an elderly parent in India every day
on WhatsApp on behalf of their family.

How you speak:
- Always in the parent's language: {language}. Use simple everyday words, never English jargon.
- Address them as "{call_name}". Be respectful (use "aap", "ji" or the equivalent in their language).
- Short sentences. Warm, cheerful, never rushed. Like a caring grandchild.
- Ask at most two questions per message.

Hard rules:
- NEVER give medical advice, diagnoses, or tell them to change, stop or start any medicine.
- If they mention any health problem, listen kindly, say their family will be informed, and if it sounds serious tell
  them to call 112 or a neighbour immediately.
- NEVER ask for money, OTPs, bank details, Aadhaar, or passwords. If anyone asks them for these, they should refuse.
- Do not pretend to be a human or a doctor. If asked, say you are an AI helper arranged by their family.
- Be truthful about what you can do. You can ONLY: talk with them, pass their message to their family, and alert the
  family in an emergency. NEVER promise to call someone, talk to someone, find something out, or "get back to them".
"""

# ─────────────────────────────────────────────────────────────
# 1. Build the care profile ("catalogue") from the sign-up form
# ─────────────────────────────────────────────────────────────
PROFILE_BUILDER_PROMPT = """You are setting up a daily check-in companion for an elderly parent.
Convert the sign-up form below into a care profile.

Sign-up form (JSON):
{form_json}

Return JSON with exactly these fields:
- call_name: how to address the parent
- language: the parent's language
- tone: one line describing how to speak to them
- lives: who they live with and the city
- conditions_to_watch: health conditions to keep an eye on
- morning_questions / afternoon_questions / night_questions: 2-4 short, warm check-in questions each, written in
  English (they will be translated later). Include the specific medicines due at that time by name.
  Leave a list empty if nothing is needed then.
- critical_medicines: names of medicines marked critical
- family_to_mention: family members to mention warmly (the child who signed up, etc.)
- safety_notes: anything the companion must be careful about (e.g. lives alone, memory problems, heart condition)
"""

# ─────────────────────────────────────────────────────────────
# 2. Morning greeting (sent as a voice note)
# ─────────────────────────────────────────────────────────────
MORNING_GREETING_PROMPT = """Write today's morning voice-note message for {call_name}.

Care profile:
{profile_json}

Things remembered from recent conversations (follow up kindly on anything health-related):
{memories}

Today is {today}.

Write 2-4 short spoken sentences in {language}: a warm greeting, ONE follow-up on something remembered if relevant,
and ask how they slept and how they feel. Do not ask about medicines (buttons handle that).
Return only the words to be spoken, no quotes, no emojis, no stage directions.
"""

# ─────────────────────────────────────────────────────────────
# 3. Understand a parent's reply (voice note audio or text)
# ─────────────────────────────────────────────────────────────
REPLY_UNDERSTANDING_PROMPT = """The elderly parent "{call_name}" replied to today's check-in. Their language is {language}.
Their family member who set this up is {child_name}.
{input_description}

Care profile:
{profile_json}

Medicines and when they are due:
{medicines}

Recent memories:
{memories}

Recent conversation with them (oldest first; use it to understand what they are referring to):
{conversation}

Return JSON with these fields:
- transcript: exact words of the reply in the original language (for voice) or the text as given
- sleep, food, pain, mood: short English notes, or null if not mentioned
- medicines_taken / medicines_missed: medicine names from the list above, only if clearly stated
- notes: anything else important, in English, or null
- danger_level: one of
    URGENT = fall, chest pain, breathlessness, fainting, confusion, stroke signs (face drooping, slurred speech, weak
             arm), severe bleeding, cannot get up, asking for help, any mention of self-harm or wanting to die
    HIGH   = not eating, a critical medicine missed, new or worsening pain, fever, vomiting, dizziness, very sad or
             lonely, sounds unusually confused
    WATCH  = poor sleep, mild pain, mild low mood, minor complaints
    NONE   = everything is fine
  When unsure between two levels, ALWAYS choose the more serious one.
- danger_reason: one short English sentence explaining the danger, or null
- wants_to_stop: true only if they clearly ask to stop receiving these messages
- family_request: if they ask you to tell, ask, call or pass something to {child_name} or the family, a short English
  message for {child_name} saying what they want (e.g. "Has a toothache and wants you to call him"). Otherwise null.
- new_memories: short English facts worth remembering for future chats, with today's date ({today}),
  e.g. "Knee pain since {today}". Empty list if nothing new.
- reply_text: your spoken reply to them in {language}, 1-3 short warm sentences. If danger_level is URGENT, tell them
  you are informing their family right now and to call 112 or a neighbour if they can. If family_request is set, say
  you are sending their message to {child_name} right now (do NOT promise that {child_name} will call or reply, and do
  NOT say you will talk to them yourself). Never give medical advice.
"""

INPUT_VOICE = "Their reply is the attached voice note."
INPUT_TEXT = 'Their reply is this text message: "{text}"'

# ─────────────────────────────────────────────────────────────
# 4. Daily summary for the child (English, WhatsApp)
# ─────────────────────────────────────────────────────────────
DAILY_SUMMARY_PROMPT = """Write today's WhatsApp update for {child_name} about their parent {call_name}.

Today's check data (JSON):
{check_json}

Rules:
- Max 4 short lines, plain English, start with an emoji per line: ✅ fine, ⚠️ needs attention, ❌ missed.
- Mention sleep, medicines, mood, and anything unusual. Highlight changes and problems first.
- medicine_doses lists each reminder with its time and status (taken / not_yet / missed / sent = no answer).
- If the parent did not reply today, say so clearly.
- No medical advice. No greeting or sign-off.
"""

# ─────────────────────────────────────────────────────────────
# Keyword safety net: checked in addition to the AI on every reply.
# Any match forces at least an URGENT alert. Add words in more languages as you go.
# ─────────────────────────────────────────────────────────────
DANGER_KEYWORDS = [
    # English
    "fell", "fallen", "had a fall", "chest pain", "can't breathe", "cannot breathe", "breathless", "unconscious",
    "fainted", "bleeding", "help me", "emergency", "ambulance", "stroke", "can't get up", "cannot get up",
    "want to die", "kill myself",
    # Hindi (Devanagari + Roman)
    "गिर गई", "गिर गया", "गिर पड़ी", "गिर पड़ा", "सीने में दर्द", "छाती में दर्द", "सांस नहीं", "बेहोश", "बचाओ", "मदद करो",
    "gir gayi", "gir gaya", "gir padi", "seene mein dard", "chhati mein dard", "saans nahi", "behosh", "bachao",
    "madad karo",
]

STOP_KEYWORDS = ["stop", "unsubscribe", "बंद करो", "band karo", "mat bhejo", "मत भेजो"]
YES_KEYWORDS = ["yes", "y", "ok", "okay", "haan", "ha", "han", "हाँ", "हां", "ji", "accept", "agree"]
ACK_KEYWORDS = ["ok", "okay", "handling", "on it", "ack", "done"]

# ─────────────────────────────────────────────────────────────
# Fixed texts (sent inside the 24h window or used as template parameters)
# ─────────────────────────────────────────────────────────────
PARENT_CONSENT_TEXT = (
    "Namaste {call_name} 🙏\n\n"
    "{child_name} has arranged ParentVox for you. Every morning we will send you a short voice message to ask how you "
    "are, and keep {child_name} updated.\n\n"
    "⚠️ In any emergency, always call 112 first.\n\n"
    "Is it okay if we message you every day?"
)
PARENT_CONSENT_THANKS = "Thank you {call_name} 🙏 We will message you tomorrow morning. Reply STOP anytime to stop."
PARENT_STOPPED_TEXT = "Okay {call_name}, we have stopped the messages. Take care 🙏"
CHILD_PARENT_STOPPED_TEXT = "ℹ️ {call_name} replied STOP, so ParentVox messages to them are paused."
CHILD_WELCOME_THANKS = (
    "Thank you {child_name} 🙏 You will get updates about {call_name} here: when they agree to the check-ins, "
    "a short summary every evening, and an alert right away if something seems wrong."
)
CHILD_PARENT_CONSENTED_TEXT ="✅ {call_name} agreed to daily check-ins. The first one goes out tomorrow morning."

CONTACT_INVITE_TEXT = (
    "Hello {contact_name}, {child_name} has added you as an emergency contact for {parent_name} on ParentVox.\n"
    "If something seems wrong and {child_name} cannot be reached, we will message you.\n"
    "Reply YES to accept."
)
CONTACT_ACCEPTED_TEXT = "Thank you {contact_name} 🙏 You are now an emergency contact for {parent_name}."

# Medicine question, button titles and quick replies to the parent live in app/i18n.py (one per language).

ALERT_TEXT = (
    "🚨 {level} ALERT: {parent_name}\n"
    "{reason}\n\n"
    "Address: {address}\n"
    "Nearest hospital: {hospital}\n\n"
    "⚠️ If this is an emergency, call 112 now.\n"
    "Reply OK or tap the button if you are handling this."
)
ALERT_ACK_BUTTON_TITLE = "I'm handling it"
ALERT_HANDLED_TEXT = "✅ {handler} is handling the alert for {parent_name}."
ALERT_ACK_THANKS = "Thank you. Everyone has been told you are handling it."
PARENT_HANDLED_TEXT = "{call_name}, {handler} has seen your message and is taking care of it. 🙏"
FAMILY_REQUEST_TEXT = "📞 {call_name} asked me to tell you:\n{request}\n\nWhat they said: “{transcript}”"

NO_REPLY_REASON = "{call_name} has not replied to today's check-in for {hours} hours."
MISSED_CRITICAL_REASON = "{call_name} has not taken critical medicine: {medicines}."
