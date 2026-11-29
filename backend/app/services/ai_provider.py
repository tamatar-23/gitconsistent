"""Provider-agnostic AI orchestration (Groq primary + Gemini fallback + deterministic offline analyzer)."""

from collections.abc import AsyncIterator
import json
import re
from typing import Any

from app.core.config import get_settings
from app.data.feelings_64 import closest_feeling


def clean_editorial_prose(text: str) -> str:
    """Enforce camelCase copy discipline: strip em/en dashes cleanly."""
    if not text:
        return ""
    cleaned = text.replace("\u2014", ": ").replace("\u2013", " to ")
    cleaned = re.sub(r"\s+:", ":", cleaned)
    cleaned = re.sub(r":\s*:", ":", cleaned)
    return cleaned.strip()


async def complete_json(system_prompt: str, user_prompt: str) -> dict[str, Any] | None:
    settings = get_settings()
    if settings.groq_api_key:
        try:
            from groq import AsyncGroq

            client = AsyncGroq(api_key=settings.groq_api_key)
            resp = await client.chat.completions.create(
                model=settings.groq_model,
                temperature=0.15,
                response_format={"type": "json_object"},
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            )
            raw = resp.choices[0].message.content or "{}"
            return json.loads(raw)
        except Exception:
            pass

    if settings.gemini_api_key:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.gemini_api_key)
            resp = await client.aio.models.generate_content(
                model=settings.gemini_model,
                contents=f"{system_prompt}\n\n{user_prompt}",
                config=types.GenerateContentConfig(
                    temperature=0.15,
                    response_mime_type="application/json",
                ),
            )
            if resp.text:
                return json.loads(resp.text)
        except Exception:
            pass

    return None


async def stream_chat_tokens(
    system_prompt: str,
    messages: list[dict[str, str]],
    fallback_reply: str,
) -> AsyncIterator[str]:
    settings = get_settings()
    if settings.groq_api_key:
        try:
            from groq import AsyncGroq

            client = AsyncGroq(api_key=settings.groq_api_key)
            stream = await client.chat.completions.create(
                model=settings.groq_model,
                temperature=0.45,
                stream=True,
                messages=[{"role": "system", "content": system_prompt}, *messages],
            )
            async for chunk in stream:
                delta = chunk.choices[0].delta.content if chunk.choices else None
                if delta:
                    yield delta.replace("\u2014", ", ").replace("\u2013", " to ")
            return
        except Exception:
            pass

    if settings.gemini_api_key:
        try:
            from google import genai

            client = genai.Client(api_key=settings.gemini_api_key)
            convo = "\n".join(f"{m['role'].upper()}: {m['content']}" for m in messages)
            resp = await client.aio.models.generate_content(
                model=settings.gemini_model,
                contents=f"{system_prompt}\n\n{convo}",
            )
            if resp.text:
                cleaned = clean_editorial_prose(resp.text)
                for word in cleaned.split(" "):
                    yield word + " "
                return
        except Exception:
            pass

    words = clean_editorial_prose(fallback_reply).split(" ")
    for idx, word in enumerate(words):
        suffix = " " if idx < len(words) - 1 else ""
        yield word + suffix


async def transcribe_audio_bytes(filename: str, data: bytes, content_type: str) -> str:
    settings = get_settings()
    if settings.groq_api_key and data:
        try:
            from groq import AsyncGroq

            client = AsyncGroq(api_key=settings.groq_api_key)
            tx = await client.audio.transcriptions.create(
                file=(filename or "voice.webm", data, content_type or "audio/webm"),
                model=settings.groq_whisper_model,
            )
            return clean_editorial_prose(getattr(tx, "text", "") or "")
        except Exception:
            pass
    return ""


POSITIVE_LEXICON = {
    "calm", "clear", "focused", "grateful", "steady", "good", "peaceful", "energized",
    "proud", "happy", "motivated", "joy", "grounded", "rested", "clean", "finished",
    "walked", "sunlight", "serene", "content", "strong", "progress", "honest", "quiet",
}
NEGATIVE_LEXICON = {
    "stressed", "anxious", "tired", "drained", "exhausted", "angry", "frustrated",
    "overwhelmed", "sad", "lonely", "tense", "behind", "scattered", "skipped", "late",
    "panic", "worried", "heavy", "stuck", "burnout", "uneasy",
}
HIGH_AROUSAL = {
    "energized", "motivated", "stressed", "anxious", "angry", "panic", "frustrated",
    "excited", "rushed", "intense", "fast", "sprinted", "urgent", "tense", "inspired",
}
LOW_AROUSAL = {
    "calm", "peaceful", "serene", "tired", "drained", "exhausted", "sleepy", "quiet",
    "still", "slow", "rested", "sad", "mellow", "tranquil",
}


async def analyze_journal_prose(title: str, body: str) -> tuple[float, float, dict[str, Any]]:
    """Extract valence (-1..+1), arousal (-1..+1), summary, and mapped 64-feeling coordinates."""
    system_prompt = (
        "You are a precise affective psychology analyst for gitConsistent. "
        "Never use em dashes or en dashes. Return strict JSON with keys: "
        '{"sentiment_score": float (-1.0 to 1.0), "arousal_score": float (-1.0 to 1.0), '
        '"summary": "1-2 concise sentences", "mood_label": "single word", '
        '"cognitive_patterns": ["up to 2 brief observations"]}.'
    )
    parsed = await complete_json(system_prompt, f"Title: {title}\nEntry:\n{body}")
    if parsed and "sentiment_score" in parsed:
        valence = max(-1.0, min(1.0, float(parsed.get("sentiment_score", 0.0))))
        arousal = max(-1.0, min(1.0, float(parsed.get("arousal_score", 0.0))))
        nearest = closest_feeling(arousal, valence)
        reflection = {
            "summary": clean_editorial_prose(str(parsed.get("summary", ""))),
            "mood_label": nearest["label"],
            "mapped_feelings": [nearest["slug"]],
            "quadrant": nearest["quadrant"],
            "energy": nearest["energy"],
            "pleasantness": nearest["pleasantness"],
            "cognitive_patterns": [
                clean_editorial_prose(str(x)) for x in (parsed.get("cognitive_patterns") or [])[:2]
            ],
        }
        return round(valence, 3), round(arousal, 3), reflection

    words = re.findall(r"[a-z']+", f"{title} {body}".lower())
    pos = sum(1 for w in words if w in POSITIVE_LEXICON)
    neg = sum(1 for w in words if w in NEGATIVE_LEXICON)
    hi = sum(1 for w in words if w in HIGH_AROUSAL)
    lo = sum(1 for w in words if w in LOW_AROUSAL)

    valence = (pos - neg) / max(3, pos + neg) if (pos + neg) else 0.15
    arousal = (hi - lo) / max(3, hi + lo) if (hi + lo) else 0.10
    valence = round(max(-1.0, min(1.0, valence)), 3)
    arousal = round(max(-1.0, min(1.0, arousal)), 3)
    nearest = closest_feeling(arousal, valence)

    first_sentence = re.split(r"(?<=[.!?])\s+", body.strip())[0][:180]
    reflection = {
        "summary": clean_editorial_prose(
            f"Captured a {nearest['label'].lower()} tone ({nearest['quadrant'].replace('_', ' ')}). {first_sentence}"
        ),
        "mood_label": nearest["label"],
        "mapped_feelings": [nearest["slug"]],
        "quadrant": nearest["quadrant"],
        "energy": nearest["energy"],
        "pleasantness": nearest["pleasantness"],
        "cognitive_patterns": [
            "Named concrete daily signals clearly" if valence >= 0 else "Noticeable load accumulation asking for recovery margin"
        ],
    }
    return valence, arousal, reflection
