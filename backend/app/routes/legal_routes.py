"""Public legal pages (Meta requires a Privacy Policy URL to publish the WhatsApp app)."""

from fastapi import APIRouter
from fastapi.responses import HTMLResponse

router = APIRouter(tags=["legal"])

_STYLE = """
<style>
  body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; background: #f7f7f4; color: #1e2320;
         margin: 0; padding: 32px 16px; line-height: 1.6; }
  main { max-width: 760px; margin: 0 auto; background: #fff; border-radius: 20px; padding: 32px;
         box-shadow: 0 8px 24px rgba(30,35,32,.06); }
  h1 { margin-top: 0; color: #262e29; } h2 { color: #3c4a41; margin-top: 28px; font-size: 19px; }
  .muted { color: #8c918d; font-size: 14px; }
</style>
"""

PRIVACY_HTML = f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Privacy Policy · ParentVox</title>{_STYLE}</head>
<body><main>
<h1>Privacy Policy</h1>
<p class="muted">Last updated: 4 October 2026</p>

<p>ParentVox is a daily WhatsApp check-in service for elderly parents, arranged by their family. This policy explains
what we collect, why, and your choices.</p>

<h2>What we collect</h2>
<ul>
  <li><b>From the family member who signs up:</b> name, relation, WhatsApp number, country and time zone.</li>
  <li><b>About the parent:</b> name, preferred name, WhatsApp number, language, address (used only in emergencies),
      health conditions, medicines and nearest hospital.</li>
  <li><b>Emergency contacts:</b> name, phone number and whether they live nearby.</li>
  <li><b>Messages:</b> WhatsApp messages and voice notes exchanged with ParentVox, and their text transcripts.</li>
</ul>

<h2>Why we use it</h2>
<ul>
  <li>To send the parent daily check-ins and medicine reminders in their language.</li>
  <li>To send the family a daily summary and alert them and emergency contacts if something seems wrong.</li>
  <li>To remember earlier conversations so check-ins are personal.</li>
</ul>
<p>We do not sell personal data and do not use it for advertising.</p>

<h2>Consent</h2>
<p>The parent is asked for permission before receiving daily messages and can reply <b>STOP</b> at any time.
Emergency contacts are asked to accept before they are contacted.</p>

<h2>Service providers</h2>
<p>We use Meta (WhatsApp Business Platform) to send and receive messages and Google (Gemini) to understand replies and
create voice messages. They process data only to provide these services.</p>

<h2>Storage and security</h2>
<p>Data is stored in a secured database with access limited to authorised ParentVox staff. We keep data only as long as
needed to provide the service, and delete it on request.</p>

<h2>Not a medical or emergency service</h2>
<p>ParentVox does not give medical advice. In any emergency, always call <b>112</b>.</p>

<h2>Your rights</h2>
<p>You can ask to see, correct or delete your data, or stop the service, at any time by replying STOP on WhatsApp or
contacting us. We follow India's Digital Personal Data Protection Act, 2023.</p>

<h2>Contact</h2>
<p>Questions or deletion requests: <a href="mailto:haricharan@parentvox.in">haricharan@parentvox.in</a></p>
</main></body></html>"""

TERMS_HTML = f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Terms of Service · ParentVox</title>{_STYLE}</head>
<body><main>
<h1>Terms of Service</h1>
<p class="muted">Last updated: 4 October 2026</p>
<p>By signing up for ParentVox you confirm that the parent knows about and agrees to receive daily WhatsApp messages.</p>
<h2>What ParentVox is</h2>
<p>A companion and check-in service. It is <b>not</b> a medical, nursing or emergency service and does not give medical
advice. Alerts are best effort and depend on WhatsApp and network availability. In any emergency, call <b>112</b>.</p>
<h2>Your responsibilities</h2>
<p>Provide correct phone numbers and emergency contacts, keep them up to date, and respond to alerts.</p>
<h2>Stopping the service</h2>
<p>The parent can reply STOP at any time. Families can ask us to delete their data.</p>
<p>See also our <a href="/privacy">Privacy Policy</a>.</p>
</main></body></html>"""


# GET for browsers, HEAD for link checkers (Meta validates the URL with HEAD)
@router.api_route("/privacy", methods=["GET", "HEAD"], response_class=HTMLResponse, include_in_schema=False)
def privacy() -> str:
    return PRIVACY_HTML


# GET for browsers, HEAD for link checkers (Meta validates the URL with HEAD)
@router.api_route("/terms", methods=["GET", "HEAD"], response_class=HTMLResponse, include_in_schema=False)
def terms() -> str:
    return TERMS_HTML
