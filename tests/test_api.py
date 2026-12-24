"""Live End-to-End API test suite verifying all 6 Sarvam AI products against AaharSaathi."""

from __future__ import annotations

import base64
import io
import sys
import httpx
from PIL import Image, ImageDraw

BASE = "http://127.0.0.1:8000"


def make_test_meal_image() -> bytes:
    """Create a synthetic plate image (rotis + dal bowl) to verify Gemma 4 Vision pipeline."""
    img = Image.new("RGB", (320, 240), (245, 240, 232))
    draw = ImageDraw.Draw(img)
    draw.ellipse((30, 20, 290, 220), fill=(255, 255, 255), outline=(180, 170, 155), width=4)
    # Two rotis
    draw.ellipse((60, 65, 150, 155), fill=(214, 174, 114), outline=(168, 126, 68), width=2)
    draw.ellipse((90, 95, 175, 180), fill=(222, 184, 128), outline=(168, 126, 68), width=2)
    # Dal bowl
    draw.ellipse((185, 70, 265, 150), fill=(230, 165, 45), outline=(120, 115, 110), width=4)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)
    return buf.getvalue()


def main() -> None:
    client = httpx.Client(base_url=BASE, timeout=60.0)

    print("1. Checking GET / and /api/health ...")
    r_home = client.get("/")
    assert r_home.status_code == 200 and "AaharSaathi" in r_home.text
    r_health = client.get("/api/health")
    assert r_health.status_code == 200 and r_health.json()["sarvam_key_configured"] is True
    print("   OK: UI served & Sarvam key configured")

    print("2. Checking GET /api/bootstrap ...")
    boot = client.get("/api/bootstrap").json()
    assert len(boot["circles"]) == 2
    assert len(boot["members"]) >= 6
    assert len(boot["active_alerts"]) >= 2
    papa = next(m for m in boot["members"] if "Papa" in m["name"])
    maa = next(m for m in boot["members"] if "Maa" in m["name"])
    rohan = next(m for m in boot["members"] if "Rohan" in m["name"])
    print(f"   OK: 2 circles, {len(boot['members'])} members, {len(boot['active_alerts'])} active alerts")

    print("3. Testing Progressive-Precision Agent (Sarvam 105B + Text-LID) ...")
    r_chat = client.post(
        f"/api/members/{papa['id']}/agent/chat",
        json={"message": "Maine subah 1 bowl moong dal chilla aur unsweetened dahi khaya", "language_code": "auto", "source": "text"},
    )
    assert r_chat.status_code == 200, r_chat.text
    chat_data = r_chat.json()
    assert chat_data["reply_text"]
    print(f"   OK: detected_lang={chat_data['detected_language']}, intent={chat_data['intent']}, has_draft={bool(chat_data['draft_meal'])}")

    if chat_data["draft_meal"]:
        print("4. Confirming draft meal + Live Sarvam Prism Safety Triage ...")
        r_conf = client.post(f"/api/members/{papa['id']}/meals/confirm", json={})
        assert r_conf.status_code == 200, r_conf.text
        conf_data = r_conf.json()
        assert "immediate_concern" in conf_data["prism"]
        print(f"   OK: +{conf_data['gamification']['xp_gained']} XP, prism concern={conf_data['prism']['immediate_concern']}, cat={conf_data['prism']['risk_category']}")
    else:
        print("4. Running direct Sarvam Prism check ...")
        r_prism = client.post(f"/api/members/{papa['id']}/prism/check")
        assert r_prism.status_code == 200, r_prism.text
        p = r_prism.json()
        assert "immediate_concern" in p
        print(f"   OK: prism concern={p['immediate_concern']}, cat={p['risk_category']}")

    print("5. Testing Photo Meal Upload (Token Factory Vision gemma4) ...")
    img_bytes = make_test_meal_image()
    r_photo = client.post(
        f"/api/members/{rohan['id']}/agent/photo",
        files={"file": ("meal.jpg", img_bytes, "image/jpeg")},
        data={"caption": "2 rotis and dal bowl", "auto_log": "false"},
    )
    assert r_photo.status_code == 200, r_photo.text
    photo_data = r_photo.json()
    assert photo_data["draft_meal"] and photo_data["draft_meal"]["totals"]["calories"] > 0
    print(f"   OK: vision meal='{photo_data['draft_meal']['meal_name']}', kcal={photo_data['draft_meal']['totals']['calories']}, conf={photo_data['draft_meal']['confidence_pct']}%")

    print("6. Testing Bulbul TTS (hi-IN + ta-IN) -> Saaras v4 STT round-trip ...")
    r_tts_hi = client.post("/api/voice/speak", json={"text": "Aaj maine do roti aur paneer bhurji khaya.", "language_code": "hi-IN"})
    assert r_tts_hi.status_code == 200, r_tts_hi.text
    hi_wav = base64.b64decode(r_tts_hi.json()["audio_b64"])
    assert len(hi_wav) > 1000

    r_stt = client.post(
        "/api/voice/transcribe",
        files={"file": ("roundtrip.wav", hi_wav, "audio/wav")},
        data={"language_code": "unknown", "mode": "transcribe"},
    )
    assert r_stt.status_code == 200, r_stt.text
    stt_data = r_stt.json()
    assert stt_data["transcript"]
    print(f"   OK: STT lang={stt_data['language_code']}, transcript='{stt_data['transcript']}'")

    print("7. Testing Mayura Translate + Bulbul Tamil Voice Care Nudge ...")
    r_nudge = client.post(
        f"/api/circles/{maa['circle_id']}/nudges",
        json={
            "member_id": maa["id"],
            "sender_name": "Ananya Sharma",
            "text": "Wonderful job today Maa! Please drink a glass of warm water after dinner.",
            "source_lang": "en-IN",
            "tone": "warm",
            "synthesize_voice": True,
        },
    )
    assert r_nudge.status_code == 200, r_nudge.text
    nudge = r_nudge.json()
    assert nudge["translated_text"] and nudge["audio_b64"]
    print(f"   OK: ta-IN nudge='{nudge['translated_text'][:60]}...', tts_model={nudge['tts_model']}")

    print("8. Testing Supplements Advisor & Fresh AI Analogy ...")
    r_supp = client.post(f"/api/members/{papa['id']}/supplements/analyze")
    assert r_supp.status_code == 200, r_supp.text
    assert len(r_supp.json()["recommendations"]) >= 1
    r_ana = client.post(f"/api/members/{papa['id']}/analogies/refresh")
    assert r_ana.status_code == 200, r_ana.text
    assert r_ana.json()["ai_quote"]
    print(f"   OK: {len(r_supp.json()['recommendations'])} supplements & analogy='{r_ana.json()['ai_quote'][:70]}...'")

    print("9. Verifying ALL 6 Sarvam AI Products in /api/telemetry ...")
    tel = client.get("/api/telemetry").json()
    products_ok = {s["product"] for s in tel["summary"] if s["ok_calls"] > 0}
    expected = {"Sarvam 105B", "Token Factory Vision", "Sarvam Prism", "Saaras v4", "Bulbul TTS", "Mayura & Text-LID"}
    missing = expected - products_ok
    print("   Products verified HTTP 200:", sorted(products_ok))
    assert not missing, f"Missing live 200 telemetry for: {missing}"
    print("\nALL E2E CHECKS PASSED (6/6 Sarvam AI products verified live!).")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"\nTEST FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
