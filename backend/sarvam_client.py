"""Unified async client wrapping all 6 live-verified Sarvam AI products.

Products integrated:
1. Sarvam 105B (sarvam-105b-conversations via POST /v2/chat/completions)
2. Token Factory Vision (gemma4 via POST /v2/chat/completions with inline base64 JPEG)
3. Sarvam Prism (sarvam-prism via POST /v2/systemone)
4. Saaras v4 (saaras:v4 via POST /speech-to-text)
5. Bulbul TTS (bulbul:v4-flash for en-IN/hi-IN, bulbul:v3 for all 11 Indic languages via POST /text-to-speech)
6. Mayura Translate + Text-LID (POST /translate & POST /text-lid)
"""

from __future__ import annotations

import base64
import io
import json
import re
import time
from typing import Any, Optional

import httpx
from PIL import Image

from backend.config import SARVAM_BASE_URL, get_sarvam_api_key
from backend.database import log_telemetry

REQUEST_TIMEOUT = 45.0


def extract_json(text: str) -> Optional[dict[str, Any]]:
    """Defensively extract a JSON object from LLM text (handles markdown code fences)."""
    if not text:
        return None
    cleaned = text.strip()
    # Strip triple backtick fences
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned, flags=re.IGNORECASE)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    # Fallback: find outermost { ... }
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            parsed = json.loads(cleaned[start : end + 1])
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass
    return None


def _compress_image_to_jpeg_b64(image_bytes: bytes, max_edge: int = 1024, quality: int = 82) -> tuple[str, str]:
    """Compress uploaded photo to inline JPEG base64 + small thumbnail base64."""
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    full = img.copy()
    full.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    full.save(buf, format="JPEG", quality=quality)
    full_b64 = base64.b64encode(buf.getvalue()).decode("utf-8")

    thumb = img.copy()
    thumb.thumbnail((320, 320), Image.Resampling.LANCZOS)
    tbuf = io.BytesIO()
    thumb.save(tbuf, format="JPEG", quality=70)
    thumb_b64 = base64.b64encode(tbuf.getvalue()).decode("utf-8")
    return full_b64, thumb_b64


async def chat_complete(
    messages: list[dict[str, Any]],
    model: str = "sarvam-105b-conversations",
    max_tokens: int = 900,
    temperature: float = 0.25,
    summary_label: str = "chat completion",
) -> str:
    """Call Sarvam V2 chat completions using sarvam-105b-conversations (avoids reasoning_content null truncation)."""
    key = get_sarvam_api_key()
    url = f"{SARVAM_BASE_URL}/v2/chat/completions"
    payload = {
        "model": model,
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
    }
    t0 = time.perf_counter()
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
        resp = await client.post(
            url,
            headers={"api-subscription-key": key, "Content-Type": "application/json"},
            json=payload,
        )
    latency_ms = int((time.perf_counter() - t0) * 1000)
    log_telemetry("Sarvam 105B", "/v2/chat/completions", model, latency_ms, resp.status_code, summary_label)
    resp.raise_for_status()
    data = resp.json()
    msg = (data.get("choices") or [{}])[0].get("message") or {}
    content = msg.get("content")
    if content is None:
        content = msg.get("reasoning_content") or ""
    return content.strip()


async def analyze_meal_photo(
    image_bytes: bytes,
    caption: str = "",
    member_context: str = "",
) -> tuple[dict[str, Any], str]:
    """Use Token Factory Vision (gemma4) with inline base64 data URI to estimate Indian/global meal macros."""
    key = get_sarvam_api_key()
    full_b64, thumb_b64 = _compress_image_to_jpeg_b64(image_bytes)
    url = f"{SARVAM_BASE_URL}/v2/chat/completions"
    model = "gemma4"

    system_prompt = (
        "You are AaharSaathi Vision, an expert Indian & global nutritionist. "
        "Analyze the meal photo carefully and return ONLY valid JSON (no markdown commentary) with this exact shape:\n"
        "{\n"
        '  "meal_name": "Short descriptive name",\n'
        '  "meal_type": "breakfast|lunch|dinner|snack",\n'
        '  "items": [{"name": "...", "quantity": "...", "calories": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0, "fiber_g": 0, "sugar_g": 0}],\n'
        '  "totals": {"calories": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0, "fiber_g": 0, "sugar_g": 0, "sodium_mg": 0},\n'
        '  "confidence_pct": 74,\n'
        '  "reply_text": "Warm 1-2 sentence observation of what is visible and a gentle macro note",\n'
        '  "follow_up_question": "One short optional question about oil/ghee, exact portion weight, or hidden sugar to boost precision"\n'
        "}\n"
        "If the photo is unclear or abstract (e.g., testing image), still return valid JSON with best cautious ballpark guess and lower confidence_pct (35-55) asking the user to describe the dish."
    )

    user_text = f"Member context: {member_context}\nOptional caption: {caption or 'None provided.'}"
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": user_text},
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{full_b64}"}},
                ],
            },
        ],
        "max_tokens": 900,
        "temperature": 0.2,
    }

    t0 = time.perf_counter()
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
        resp = await client.post(
            url,
            headers={"api-subscription-key": key, "Content-Type": "application/json"},
            json=payload,
        )
    latency_ms = int((time.perf_counter() - t0) * 1000)
    log_telemetry("Token Factory Vision", "/v2/chat/completions", model, latency_ms, resp.status_code, f"photo: {caption[:40] or 'meal image'}")
    resp.raise_for_status()
    data = resp.json()
    raw = ((data.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
    parsed = extract_json(raw)
    if not parsed:
        parsed = {
            "meal_name": caption.strip()[:60] or "Uploaded Meal Photo",
            "meal_type": "snack",
            "items": [{"name": caption.strip() or "Unidentified dish", "quantity": "1 serving (est.)", "calories": 320, "protein_g": 10, "carbs_g": 38, "fat_g": 14, "fiber_g": 4, "sugar_g": 5}],
            "totals": {"calories": 320, "protein_g": 10, "carbs_g": 38, "fat_g": 14, "fiber_g": 4, "sugar_g": 5, "sodium_mg": 450},
            "confidence_pct": 52,
            "reply_text": "I glanced at your photo! Could you share the dish name and rough portion size so I can tighten the macro estimate?",
            "follow_up_question": "What dish is this and roughly how many katoris/pieces did you have?",
        }
    return parsed, thumb_b64


async def prism_triage(state_text: str) -> dict[str, Any]:
    """Call Sarvam Prism (/v2/systemone) for calibrated probabilistic nutrition risk triage."""
    key = get_sarvam_api_key()
    url = f"{SARVAM_BASE_URL}/v2/systemone"
    model = "sarvam-prism"
    payload = {
        "model": model,
        "state": state_text,
        "questions": {
            "immediate_concern": {
                "type": "noul",
                "instructions": "Does this member's nutrition log require an immediate concern alert to their guardian or trainer?",
            },
            "risk_category": {
                "type": "choice",
                "instructions": "Primary nutritional risk category right now",
                "criteria": {
                    "glycemic_spike": "High sugar or refined carb load threatening blood glucose control",
                    "protein_deficit": "Severe lack of daily protein intake relative to target",
                    "calorie_deficit": "Dangerously low total calorie intake or skipped meals after exercise",
                    "sodium_excess": "Excessive sodium or heavy fried/processed fat load",
                    "micronutrient_gap": "Noticeable lack of fiber, vegetables, calcium, or iron-rich foods",
                    "balanced": "Nutritionally balanced and safe for this member",
                },
            },
            "urgency": {
                "type": "score",
                "instructions": "Rate intervention urgency for the guardian or trainer",
                "criteria": ["low", "mild", "moderate", "high", "critical"],
            },
        },
    }

    t0 = time.perf_counter()
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
        resp = await client.post(
            url,
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
            json=payload,
        )
    latency_ms = int((time.perf_counter() - t0) * 1000)
    log_telemetry("Sarvam Prism", "/v2/systemone", model, latency_ms, resp.status_code, "calibrated risk triage")
    resp.raise_for_status()
    data = resp.json()
    answers = data.get("answers") or {}
    ic = answers.get("immediate_concern") or {}
    rc = answers.get("risk_category") or {}
    urg = answers.get("urgency") or {}

    return {
        "immediate_concern": round(float(ic.get("noul", 0.0)), 4),
        "risk_category": rc.get("choice", "balanced"),
        "risk_confidence": round(float(rc.get("confidence", 0.0)), 4),
        "risk_probabilities": {k: round(float(v), 4) for k, v in (rc.get("probabilities") or {}).items()},
        "urgency_score": round(float(urg.get("score", 0.0)), 2),
        "urgency_legend": urg.get("legend") or {"0": "low", "1": "mild", "2": "moderate", "3": "high", "4": "critical"},
        "urgency_probabilities": {str(k): round(float(v), 4) for k, v in (urg.get("probabilities") or {}).items()},
    }


async def speech_to_text(
    audio_bytes: bytes,
    filename: str = "recording.wav",
    language_code: str = "unknown",
    mode: str = "transcribe",
) -> dict[str, Any]:
    """Transcribe multilingual or code-mixed Indian voice audio via Saaras v4."""
    key = get_sarvam_api_key()
    url = f"{SARVAM_BASE_URL}/speech-to-text"
    model = "saaras:v4"
    content_type = "audio/wav"
    lower = filename.lower()
    if lower.endswith(".webm"):
        content_type = "audio/webm"
    elif lower.endswith(".mp3"):
        content_type = "audio/mpeg"
    elif lower.endswith(".ogg"):
        content_type = "audio/ogg"
    elif lower.endswith(".m4a"):
        content_type = "audio/mp4"

    t0 = time.perf_counter()
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
        resp = await client.post(
            url,
            headers={"api-subscription-key": key},
            files={"file": (filename, audio_bytes, content_type)},
            data={"model": model, "language_code": language_code or "unknown", "mode": mode},
        )
    latency_ms = int((time.perf_counter() - t0) * 1000)
    log_telemetry("Saaras v4", "/speech-to-text", model, latency_ms, resp.status_code, f"lang={language_code}, mode={mode}")
    resp.raise_for_status()
    data = resp.json()
    return {
        "transcript": data.get("transcript", "").strip(),
        "language_code": data.get("language_code", language_code),
        "language_probability": data.get("language_probability", 1.0),
    }


async def text_to_speech(
    text: str,
    language_code: str = "en-IN",
    pace: float = 1.0,
) -> dict[str, Any]:
    """Synthesize natural Indic/English voice via Bulbul v4-flash (en-IN/hi-IN) or v3 (all 11 languages)."""
    key = get_sarvam_api_key()
    url = f"{SARVAM_BASE_URL}/text-to-speech"
    clean_text = (text or "").strip()[:1900]
    if not clean_text:
        raise ValueError("Cannot synthesize empty text.")

    if language_code == "en-IN":
        payload = {
            "text": clean_text,
            "language_code": "en-IN",
            "model": "bulbul:v4-flash",
            "speaker": "simran_en_customer",
            "pace": pace,
        }
        model_used = "bulbul:v4-flash"
    elif language_code == "hi-IN":
        payload = {
            "text": clean_text,
            "language_code": "hi-IN",
            "model": "bulbul:v4-flash",
            "speaker": "kavya_hi_conversational",
            "pace": pace,
        }
        model_used = "bulbul:v4-flash"
    else:
        payload = {
            "text": clean_text,
            "target_language_code": language_code,
            "model": "bulbul:v3",
            "speaker": "ritu",
            "pace": pace,
        }
        model_used = "bulbul:v3"

    t0 = time.perf_counter()
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
        resp = await client.post(
            url,
            headers={"api-subscription-key": key, "Content-Type": "application/json"},
            json=payload,
        )
        # Verified fallback: if v4-flash rejects, retry once with bulbul:v3 + target_language_code
        if resp.status_code != 200 and model_used == "bulbul:v4-flash":
            model_used = "bulbul:v3"
            fallback_payload = {
                "text": clean_text,
                "target_language_code": language_code,
                "model": "bulbul:v3",
                "speaker": "ritu",
                "pace": pace,
            }
            resp = await client.post(
                url,
                headers={"api-subscription-key": key, "Content-Type": "application/json"},
                json=fallback_payload,
            )

    latency_ms = int((time.perf_counter() - t0) * 1000)
    log_telemetry("Bulbul TTS", "/text-to-speech", model_used, latency_ms, resp.status_code, f"lang={language_code}, chars={len(clean_text)}")
    resp.raise_for_status()
    data = resp.json()
    audios = data.get("audios") or []
    if not audios:
        raise RuntimeError("Bulbul TTS returned no audio data.")
    return {
        "audio_b64": audios[0],
        "model_used": model_used,
        "language_code": language_code,
    }


async def detect_language(text: str) -> dict[str, Any]:
    """Identify Indian language & script via POST /text-lid."""
    key = get_sarvam_api_key()
    url = f"{SARVAM_BASE_URL}/text-lid"
    t0 = time.perf_counter()
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
        resp = await client.post(
            url,
            headers={"api-subscription-key": key, "Content-Type": "application/json"},
            json={"input": (text or "")[:500]},
        )
    latency_ms = int((time.perf_counter() - t0) * 1000)
    log_telemetry("Mayura & Text-LID", "/text-lid", "text-lid", latency_ms, resp.status_code, f"len={len(text or '')}")
    if resp.status_code != 200:
        return {"language_code": "en-IN", "script_code": "Latn"}
    data = resp.json()
    return {
        "language_code": data.get("language_code") or "en-IN",
        "script_code": data.get("script_code") or "Latn",
    }


async def translate_text(
    text: str,
    source_language_code: str,
    target_language_code: str,
) -> str:
    """Translate text between Indian languages & English via Mayura Translate."""
    clean_text = (text or "").strip()
    if not clean_text or source_language_code == target_language_code:
        return clean_text

    key = get_sarvam_api_key()
    url = f"{SARVAM_BASE_URL}/translate"
    model = "mayura:v1"
    t0 = time.perf_counter()
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
        resp = await client.post(
            url,
            headers={"api-subscription-key": key, "Content-Type": "application/json"},
            json={
                "input": clean_text[:1000],
                "source_language_code": source_language_code,
                "target_language_code": target_language_code,
                "model": model,
            },
        )
    latency_ms = int((time.perf_counter() - t0) * 1000)
    log_telemetry(
        "Mayura & Text-LID",
        "/translate",
        model,
        latency_ms,
        resp.status_code,
        f"{source_language_code} -> {target_language_code}",
    )
    resp.raise_for_status()
    data = resp.json()
    return data.get("translated_text") or clean_text
