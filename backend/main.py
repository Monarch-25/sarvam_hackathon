"""FastAPI server for AaharSaathi (Sarvam Year-End Hackathon)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend import nutrition_engine, sarvam_client
from backend.config import SUPPORTED_LANGUAGES, has_sarvam_api_key
from backend.database import get_conn, init_db, now_iso, today_str

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"

init_db()

app = FastAPI(title="AaharSaathi — Sarvam Year-End Hackathon", version="1.0.0")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


# ─── Pydantic Models ─────────────────────────────────────────────────────────

class NewMemberPayload(BaseModel):
    circle_id: int
    name: str
    role_label: str = "Member"
    age: int = Field(default=30, ge=3, le=110)
    lang_code: str = "en-IN"
    diet_type: str = "Vegetarian"
    conditions: str = ""
    goal: str = "Balanced everyday nutrition"
    avatar_emoji: str = "🙂"
    calories: int = 2000
    protein_g: int = 80
    carbs_g: int = 240
    fat_g: int = 60
    fiber_g: int = 28
    sugar_g: int = 35
    water_ml: int = 2500


class AgentChatPayload(BaseModel):
    message: str
    language_code: str = "auto"
    source: str = "text"
    auto_finalize_ballpark: bool = False


class ConfirmMealPayload(BaseModel):
    draft: Optional[dict] = None
    source: str = "text"


class CheerPayload(BaseModel):
    emoji: str = "💚"
    by: str = "Guardian"


class HydrationPayload(BaseModel):
    amount_ml: int = Field(default=250, ge=50, le=2000)


class SpeakPayload(BaseModel):
    text: str
    language_code: str = "en-IN"
    pace: float = Field(default=1.0, ge=0.5, le=2.0)


class AlertStatusPayload(BaseModel):
    status: str = Field(..., pattern="^(active|acknowledged|resolved)$")


class NudgePayload(BaseModel):
    member_id: int
    sender_name: str = "Guardian"
    text: str
    source_lang: str = "en-IN"
    target_lang: Optional[str] = None
    tone: str = "warm"
    synthesize_voice: bool = True


class LanguagePayload(BaseModel):
    lang_code: str


class ChallengePayload(BaseModel):
    member_id: int
    title: str
    description: str = ""
    target_count: int = Field(default=3, ge=1, le=30)
    xp_reward: int = Field(default=100, ge=20, le=500)


class TranslatePreviewPayload(BaseModel):
    text: str
    source_lang: str = "en-IN"
    target_lang: str = "hi-IN"


class RewardPayload(BaseModel):
    reason: str = "daily_reward"
    xp: int = Field(default=5, ge=1, le=50)


# ─── Routes ──────────────────────────────────────────────────────────────────

@app.get("/")
async def index():
    return FileResponse(str(STATIC_DIR / "index.html"))


@app.get("/api/health")
async def health():
    return {"status": "ok", "sarvam_key_configured": has_sarvam_api_key(), "languages": SUPPORTED_LANGUAGES}


@app.get("/api/bootstrap")
async def bootstrap():
    data = nutrition_engine.get_bootstrap_payload()
    data["languages"] = SUPPORTED_LANGUAGES
    data["sarvam_key_configured"] = has_sarvam_api_key()
    return data


@app.get("/api/members/{member_id}")
async def get_member(member_id: int):
    try:
        return nutrition_engine.get_member_summary(member_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/members")
async def create_member(payload: NewMemberPayload):
    conn = get_conn()
    circle = conn.execute("SELECT id FROM circles WHERE id = ?", (payload.circle_id,)).fetchone()
    if not circle:
        conn.close()
        raise HTTPException(status_code=404, detail="Circle not found.")
    targets = {
        "calories": payload.calories,
        "protein_g": payload.protein_g,
        "carbs_g": payload.carbs_g,
        "fat_g": payload.fat_g,
        "fiber_g": payload.fiber_g,
        "sugar_g": payload.sugar_g,
        "water_ml": payload.water_ml,
    }
    bgs = ["#E0F2FE", "#DCFCE7", "#FEF3C7", "#FCE7F3", "#EDE9FE", "#FFEDD5"]
    bg = bgs[len(payload.name) % len(bgs)]
    cur = conn.execute(
        """
        INSERT INTO members (
            circle_id, name, role_label, age, lang_code, diet_type, conditions, goal,
            avatar_emoji, avatar_bg, targets_json, xp, level, streak_days, badges_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, 0, '[]', ?)
        """,
        (
            payload.circle_id,
            payload.name.strip(),
            payload.role_label.strip(),
            payload.age,
            payload.lang_code,
            payload.diet_type,
            payload.conditions.strip(),
            payload.goal.strip(),
            payload.avatar_emoji,
            bg,
            json.dumps(targets),
            now_iso(),
        ),
    )
    mid = cur.lastrowid
    conn.execute(
        "INSERT INTO chat_messages (member_id, role, content, lang_code, meta_json, created_at) VALUES (?, 'assistant', ?, ?, '{}', ?)",
        (
            mid,
            f"Welcome {payload.name}! Tell me what you ate by voice, text, or meal photo — I'll give you an instant ballpark estimate and optional precision upgrade.",
            payload.lang_code,
            now_iso(),
        ),
    )
    conn.commit()
    conn.close()
    return nutrition_engine.get_member_summary(mid)


@app.post("/api/members/{member_id}/agent/chat")
async def agent_chat(member_id: int, payload: AgentChatPayload):
    try:
        return await nutrition_engine.process_agent_message(
            member_id=member_id,
            message=payload.message,
            language_code=payload.language_code,
            source=payload.source,
            auto_finalize_ballpark=payload.auto_finalize_ballpark,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Sarvam agent error: {exc}")


@app.post("/api/members/{member_id}/agent/photo")
async def agent_photo(
    member_id: int,
    file: UploadFile = File(...),
    caption: str = Form(""),
    auto_log: bool = Form(False),
):
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty image uploaded.")
    if len(raw) > 12 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image too large (max 12 MB).")
    try:
        return await nutrition_engine.process_meal_photo(member_id, raw, caption=caption, auto_log=auto_log)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Vision analysis failed: {exc}")


@app.delete("/api/members/{member_id}/draft")
async def discard_draft(member_id: int):
    conn = get_conn()
    cur = conn.execute("UPDATE members SET pending_draft_json = NULL WHERE id = ?", (member_id,))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Member not found.")
    return {"status": "cleared", "member_id": member_id}


@app.post("/api/members/{member_id}/meals/confirm")
async def confirm_meal(member_id: int, payload: ConfirmMealPayload):
    conn = get_conn()
    row = conn.execute("SELECT pending_draft_json FROM members WHERE id = ?", (member_id,)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Member not found.")
    draft = payload.draft or (json.loads(row["pending_draft_json"]) if row["pending_draft_json"] else None)
    if not draft:
        raise HTTPException(status_code=400, detail="No pending draft meal to confirm.")
    try:
        result = await nutrition_engine.commit_meal_log(
            member_id,
            draft,
            source=draft.get("source") or payload.source,
            photo_thumb_b64=draft.get("photo_thumb_b64"),
        )
        result["member"] = nutrition_engine.get_member_summary(member_id)
        return result
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to commit meal: {exc}")


@app.post("/api/members/{member_id}/meals/{meal_id}/cheer")
async def cheer_meal(member_id: int, meal_id: int, payload: CheerPayload):
    conn = get_conn()
    row = conn.execute("SELECT cheers_json FROM meals WHERE id = ? AND member_id = ?", (meal_id, member_id)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Meal not found.")
    cheers = json.loads(row["cheers_json"])
    cheers.append({"emoji": payload.emoji, "by": payload.by})
    conn.execute("UPDATE meals SET cheers_json = ? WHERE id = ?", (json.dumps(cheers), meal_id))
    conn.execute("UPDATE members SET xp = xp + 5, level = 1 + ((xp + 5) / 250) WHERE id = ?", (member_id,))
    conn.commit()
    conn.close()
    return {"cheers": cheers, "xp_bonus": 5}


@app.post("/api/members/{member_id}/hydration")
async def add_hydration(member_id: int, payload: HydrationPayload):
    conn = get_conn()
    m = conn.execute("SELECT targets_json, badges_json, xp FROM members WHERE id = ?", (member_id,)).fetchone()
    if not m:
        conn.close()
        raise HTTPException(status_code=404, detail="Member not found.")
    today = today_str()
    conn.execute(
        "INSERT INTO hydration_logs (member_id, amount_ml, log_date, created_at) VALUES (?, ?, ?, ?)",
        (member_id, payload.amount_ml, today, now_iso()),
    )
    total_ml = conn.execute(
        "SELECT COALESCE(SUM(amount_ml), 0) FROM hydration_logs WHERE member_id = ? AND log_date = ?",
        (member_id, today),
    ).fetchone()[0]
    targets = json.loads(m["targets_json"])
    badges = json.loads(m["badges_json"])
    new_xp = int(m["xp"]) + 5
    unlocked = []
    if total_ml >= targets.get("water_ml", 2500) and "Hydration Hero" not in badges:
        badges.append("Hydration Hero")
        unlocked.append("Hydration Hero")
        new_xp += 15
    conn.execute(
        "UPDATE members SET xp = ?, level = ?, badges_json = ? WHERE id = ?",
        (new_xp, 1 + new_xp // 250, json.dumps(badges), member_id),
    )
    conn.commit()
    conn.close()
    return {"water_ml": int(total_ml), "unlocked_badges": unlocked, "xp": new_xp}


@app.post("/api/voice/transcribe")
async def voice_transcribe(
    file: UploadFile = File(...),
    language_code: str = Form("unknown"),
    mode: str = Form("transcribe"),
):
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty audio recording.")
    try:
        return await sarvam_client.speech_to_text(
            raw,
            filename=file.filename or "recording.wav",
            language_code=language_code,
            mode=mode,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Saaras STT error: {exc}")


@app.post("/api/voice/speak")
async def voice_speak(payload: SpeakPayload):
    try:
        return await sarvam_client.text_to_speech(payload.text, language_code=payload.language_code, pace=payload.pace)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Bulbul TTS error: {exc}")


@app.post("/api/translate")
async def translate_preview(payload: TranslatePreviewPayload):
    clean = (payload.text or "").strip()
    if not clean:
        raise HTTPException(status_code=400, detail="Text cannot be empty.")
    try:
        translated = await sarvam_client.translate_text(clean, payload.source_lang, payload.target_lang)
        return {
            "translated_text": translated,
            "source_lang": payload.source_lang,
            "target_lang": payload.target_lang,
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Mayura translation error: {exc}")


@app.post("/api/members/{member_id}/reward")
async def grant_reward(member_id: int, payload: RewardPayload):
    conn = get_conn()
    row = conn.execute("SELECT xp FROM members WHERE id = ?", (member_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Member not found.")
    new_xp = int(row["xp"]) + int(payload.xp)
    new_level = 1 + (new_xp // 250)
    conn.execute("UPDATE members SET xp = ?, level = ? WHERE id = ?", (new_xp, new_level, member_id))
    conn.commit()
    conn.close()
    return {"xp": new_xp, "level": new_level, "xp_gained": int(payload.xp), "reason": payload.reason}


@app.post("/api/members/{member_id}/analogies/refresh")
async def refresh_analogies(member_id: int):
    try:
        return await nutrition_engine.generate_fresh_analogy(member_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Analogy generation failed: {exc}")


@app.post("/api/members/{member_id}/supplements/analyze")
async def analyze_supplements(member_id: int):
    try:
        return await nutrition_engine.generate_supplements_advice(member_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Supplement analysis failed: {exc}")


@app.post("/api/members/{member_id}/prism/check")
async def check_prism(member_id: int):
    try:
        return await nutrition_engine.run_prism_check(member_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Sarvam Prism triage failed: {exc}")


@app.post("/api/alerts/{alert_id}/status")
async def update_alert_status(alert_id: int, payload: AlertStatusPayload):
    conn = get_conn()
    cur = conn.execute("UPDATE alerts SET status = ? WHERE id = ?", (payload.status, alert_id))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Alert not found.")
    return {"id": alert_id, "status": payload.status}


@app.patch("/api/members/{member_id}/language")
async def update_member_language(member_id: int, payload: LanguagePayload):
    if payload.lang_code not in SUPPORTED_LANGUAGES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported language code '{payload.lang_code}'. Choose one of: {', '.join(SUPPORTED_LANGUAGES.keys())}.",
        )
    conn = get_conn()
    cur = conn.execute("UPDATE members SET lang_code = ? WHERE id = ?", (payload.lang_code, member_id))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Member not found.")
    return nutrition_engine.get_member_summary(member_id)


@app.post("/api/circles/{circle_id}/nudges")
async def send_nudge(circle_id: int, payload: NudgePayload):
    conn = get_conn()
    member = conn.execute("SELECT id, name, lang_code FROM members WHERE id = ? AND circle_id = ?", (payload.member_id, circle_id)).fetchone()
    conn.close()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found in circle.")

    target_lang = payload.target_lang if payload.target_lang in SUPPORTED_LANGUAGES else member["lang_code"]
    try:
        translated_text = await sarvam_client.translate_text(payload.text, payload.source_lang, target_lang)
        audio_b64 = None
        tts_model = None
        if payload.synthesize_voice:
            tts = await sarvam_client.text_to_speech(translated_text, language_code=target_lang, pace=0.98)
            audio_b64 = tts["audio_b64"]
            tts_model = tts["model_used"]
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Nudge translation/TTS error: {exc}")

    conn = get_conn()
    cur = conn.execute(
        """
        INSERT INTO nudges (
            circle_id, member_id, sender_name, source_lang, target_lang,
            original_text, translated_text, audio_b64, tone, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            circle_id,
            payload.member_id,
            payload.sender_name,
            payload.source_lang,
            target_lang,
            payload.text.strip(),
            translated_text,
            audio_b64,
            payload.tone,
            now_iso(),
        ),
    )
    nudge_id = cur.lastrowid
    conn.commit()
    conn.close()

    return {
        "id": nudge_id,
        "circle_id": circle_id,
        "member_id": payload.member_id,
        "member_name": member["name"],
        "sender_name": payload.sender_name,
        "source_lang": payload.source_lang,
        "target_lang": target_lang,
        "original_text": payload.text.strip(),
        "translated_text": translated_text,
        "audio_b64": audio_b64,
        "tts_model": tts_model,
        "tone": payload.tone,
        "created_at": now_iso(),
    }


@app.post("/api/circles/{circle_id}/challenges")
async def create_challenge(circle_id: int, payload: ChallengePayload):
    conn = get_conn()
    m = conn.execute("SELECT id FROM members WHERE id = ? AND circle_id = ?", (payload.member_id, circle_id)).fetchone()
    if not m:
        conn.close()
        raise HTTPException(status_code=404, detail="Member not found in circle.")
    cur = conn.execute(
        """
        INSERT INTO challenges (circle_id, member_id, title, description, target_count, current_count, xp_reward, status, created_at)
        VALUES (?, ?, ?, ?, ?, 0, ?, 'active', ?)
        """,
        (circle_id, payload.member_id, payload.title.strip(), payload.description.strip(), payload.target_count, payload.xp_reward, now_iso()),
    )
    cid = cur.lastrowid
    conn.commit()
    conn.close()
    return {"id": cid, "status": "active", "title": payload.title.strip()}


@app.post("/api/challenges/{challenge_id}/progress")
async def increment_challenge(challenge_id: int):
    conn = get_conn()
    ch = conn.execute("SELECT * FROM challenges WHERE id = ?", (challenge_id,)).fetchone()
    if not ch:
        conn.close()
        raise HTTPException(status_code=404, detail="Challenge not found.")
    if ch["status"] == "completed":
        conn.close()
        return {"id": challenge_id, "status": "completed", "current_count": ch["current_count"], "xp_awarded": 0}
    new_count = min(int(ch["target_count"]), int(ch["current_count"]) + 1)
    completed = new_count >= int(ch["target_count"])
    xp_awarded = int(ch["xp_reward"]) if completed else 10
    conn.execute(
        "UPDATE challenges SET current_count = ?, status = ? WHERE id = ?",
        (new_count, "completed" if completed else "active", challenge_id),
    )
    conn.execute(
        "UPDATE members SET xp = xp + ?, level = 1 + ((xp + ?) / 250) WHERE id = ?",
        (xp_awarded, xp_awarded, ch["member_id"]),
    )
    conn.commit()
    conn.close()
    return {"id": challenge_id, "current_count": new_count, "status": "completed" if completed else "active", "xp_awarded": xp_awarded}


@app.post("/api/circles/{circle_id}/brief")
async def circle_brief(circle_id: int):
    try:
        return await nutrition_engine.generate_circle_brief(circle_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Brief generation error: {exc}")


@app.get("/api/telemetry")
async def telemetry():
    conn = get_conn()
    rows = conn.execute("SELECT * FROM api_telemetry ORDER BY id DESC LIMIT 60").fetchall()
    stats = conn.execute(
        """
        SELECT product, model, COUNT(*) AS calls,
               ROUND(AVG(latency_ms)) AS avg_latency_ms,
               SUM(CASE WHEN status_code = 200 THEN 1 ELSE 0 END) AS ok_calls
        FROM api_telemetry
        GROUP BY product, model
        ORDER BY calls DESC
        """
    ).fetchall()
    conn.close()
    return {
        "logs": [dict(r) for r in rows],
        "summary": [dict(s) for s in stats],
        "integrated_products": [
            {"name": "Sarvam 105B", "model": "sarvam-105b-conversations", "role": "Agent, macros, supplements, analogies, briefs"},
            {"name": "Token Factory Vision", "model": "gemma4", "role": "Meal photo dish & macro estimation"},
            {"name": "Sarvam Prism", "model": "sarvam-prism", "role": "Calibrated risk triage & immediate alerts"},
            {"name": "Saaras v4", "model": "saaras:v4", "role": "Multilingual & Hinglish voice logging"},
            {"name": "Bulbul TTS", "model": "bulbul:v4-flash / v3", "role": "Spoken agent replies & care voice nudges"},
            {"name": "Mayura & Text-LID", "model": "mayura:v1 + text-lid", "role": "Cross-language translation & auto-detection"},
        ],
    }


@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    return JSONResponse(status_code=500, content={"detail": str(exc)})
