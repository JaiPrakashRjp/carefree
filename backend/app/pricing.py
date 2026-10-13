"""Gemini prices in US dollars per 1 million tokens. Check https://ai.google.dev/gemini-api/docs/pricing and
update this table when Google changes them. Unknown models use DEFAULT (on the expensive side, so we never under-count)."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Price:
    text_in: float  # text input (prompts, profile, conversation)
    audio_in: float  # voice notes from parents
    out: float  # output, including "thinking"; for TTS models this is the generated audio


# Longest matching prefix wins, e.g. "gemini-2.5-flash-preview-tts" before "gemini-2.5-flash".
PRICES: dict[str, Price] = {
    "gemini-2.5-flash-lite": Price(text_in=0.10, audio_in=0.30, out=0.40),
    "gemini-2.5-flash-preview-tts": Price(text_in=0.50, audio_in=0.50, out=10.00),
    "gemini-2.5-flash": Price(text_in=0.30, audio_in=1.00, out=2.50),
    "gemini-3-flash": Price(text_in=0.50, audio_in=1.00, out=3.00),
    "gemini-3.1-flash-tts": Price(text_in=1.00, audio_in=1.00, out=20.00),
    "gemini-3.5-flash": Price(text_in=1.50, audio_in=3.00, out=9.00),
}
DEFAULT = Price(text_in=1.50, audio_in=3.00, out=9.00)
DEFAULT_TTS = Price(text_in=1.00, audio_in=1.00, out=20.00)


def price_for(model: str) -> Price:
    name = model.removeprefix("models/")
    matches = [key for key in PRICES if name.startswith(key)]
    if matches:
        return PRICES[max(matches, key=len)]
    return DEFAULT_TTS if "tts" in name else DEFAULT


def cost_usd(model: str, text_in: int, audio_in: int, out: int) -> float:
    p = price_for(model)
    return (text_in * p.text_in + audio_in * p.audio_in + out * p.out) / 1_000_000
