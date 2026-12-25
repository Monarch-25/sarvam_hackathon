"""Domain logic for AaharSaathi: Progressive-Precision Agent, Vision, Prism Triage,
Human-Scale Visual Analogies, Gamification, and Supplement Advisor.
"""

from __future__ import annotations

import json
import math
from datetime import datetime, timedelta
from typing import Any, Optional

from backend import sarvam_client
from backend.config import get_lang_label
from backend.database import get_conn, now_iso, today_str

MEDICAL_DISCLAIMER = (
    "Educational nutrition guidance only — not medical diagnosis or prescription. "
    "Consult a qualified physician before starting any supplement, especially with diabetes, BP, or kidney conditions."
)

RISK_LABELS = {
    "glycemic_spike": "Glycemic / Sugar Spike Risk",
    "protein_deficit": "Protein Shortfall Risk",
    "calorie_deficit": "Acute Calorie Deficit",
    "sodium_excess": "High Sodium / Fried Fat Load",
    "micronutrient_gap": "Fiber & Micronutrient Gap",
    "balanced": "Balanced & On Track",
}

BADGE_CATALOG = {
    "Voice First": "Logged a meal using Sarvam Saaras voice",
    "Photo Logger": "Analyzed a meal plate with Gemma 4 Vision",
    "Exact Chef": "Provided exact ingredients/weights for >90% precision",
    "Protein Pioneer": "Hit 100% of daily protein target",
    "7-Day Flame": "Maintained a 7+ day consistency streak",
    "Sugar Smart": "Logged a full day staying under daily sugar limit",
    "Hydration Hero": "Hit 100% of daily hydration target",
    "Morning Logger": "Logged breakfast before 10 AM",
}


def _safe_num(val: Any, default: float = 0.0) -> float:
    try:
        n = float(val)
        return n if math.isfinite(n) else default
    except (TypeError, ValueError):
        return default


def normalize_totals(items: list[dict[str, Any]], raw_totals: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    """Ensure totals dict has clean numeric keys even if model omits fields."""
    raw = raw_totals or {}
    if items:
        calc_cal = sum(_safe_num(i.get("calories")) for i in items)
        calc_p = sum(_safe_num(i.get("protein_g")) for i in items)
        calc_c = sum(_safe_num(i.get("carbs_g")) for i in items)
        calc_f = sum(_safe_num(i.get("fat_g")) for i in items)
        calc_fib = sum(_safe_num(i.get("fiber_g")) for i in items)
        calc_sug = sum(_safe_num(i.get("sugar_g")) for i in items)
    else:
        calc_cal = calc_p = calc_c = calc_f = calc_fib = calc_sug = 0.0

    def pick(key: str, calc_val: float) -> float:
        val = _safe_num(raw.get(key), 0.0)
        return round(val if val > 0 or calc_val == 0 else calc_val, 1)

    return {
        "calories": round(pick("calories", calc_cal)),
        "protein_g": pick("protein_g", calc_p),
        "carbs_g": pick("carbs_g", calc_c),
        "fat_g": pick("fat_g", calc_f),
        "fiber_g": pick("fiber_g", calc_fib),
        "sugar_g": pick("sugar_g", calc_sug),
        "sodium_mg": round(_safe_num(raw.get("sodium_mg"), 380)),
    }


def _sum_meals(meals_rows: list[Any]) -> dict[str, float]:
    out = {"calories": 0.0, "protein_g": 0.0, "carbs_g": 0.0, "fat_g": 0.0, "fiber_g": 0.0, "sugar_g": 0.0, "sodium_mg": 0.0}
    for row in meals_rows:
        t = json.loads(row["totals_json"]) if isinstance(row["totals_json"], str) else row["totals_json"]
        for k in out:
            out[k] += _safe_num(t.get(k))
    return {k: round(v, 1) for k, v in out.items()}


def get_rarity_benchmark(days: int) -> dict[str, Any]:
    """Compute intuitive coin-flip / rare-event odds analogous to a streak length."""
    days = max(0, min(int(days), 365))
    odds = 2 ** days if days <= 60 else None
    if days == 0:
        comp = "Start your first coin flip today — log 1 meal to begin the chain."
        tier = "Starting Line"
    elif days <= 2:
        comp = f"Flipping a fair coin and getting heads {days} time{'s' if days > 1 else ''} in a row (1 in {odds})."
        tier = "First Spark"
    elif days <= 4:
        comp = f"Flipping heads {days} times straight (1 in {odds}) — rarer than rolling a specific number on a die!"
        tier = "Momentum Builder"
    elif days <= 6:
        comp = f"Flipping {days} heads straight (1 in {odds}) — tougher than guessing the exact month & day of a 2-month window!"
        tier = "Habit Forming"
    elif days <= 9:
        comp = f"Flipping {days} heads straight (1 in {odds:,}) — beating odds harder than guessing a random birthday in a year!"
        tier = "Rare Consistency"
    elif days <= 13:
        comp = f"Flipping {days} heads straight (1 in {odds:,}) — rarer than spotting a four-leaf clover on your very first glance!"
        tier = "Outlier Discipline"
    elif days <= 19:
        comp = f"Flipping {days} heads straight (1 in {odds:,}) — harder than picking one specific seat inside a roaring IPL stadium!"
        tier = "Elite Consistency"
    elif days <= 29:
        comp = f"Flipping {days} heads straight (1 in {odds:,}) — like calling a lucky coin flip across a whole city!"
        tier = "Extraordinary Streak"
    else:
        if odds is not None:
            comp = f"Flipping {days} heads straight (1 in {odds:,}) — rarer than winning multiple back-to-back jackpot spins!"
        else:
            comp = f"Flipping {days} heads straight (1 in 2^{days}) — statistically outside everyday chance, pure lifestyle mastery!"
        tier = "Living Legend"

    return {
        "days": days,
        "odds_label": f"1 in {odds:,}" if odds is not None else f"1 in 2^{days}",
        "odds_value": odds if odds is not None else 0,
        "tier": tier,
        "comparison": comp,
    }


def build_visual_analogies(member: dict[str, Any], totals: dict[str, float], water_ml: int) -> dict[str, Any]:
    """Build deterministic quantitative human-scale visual analogies for any member."""
    targets = member["targets"]
    streak = int(member.get("streak_days", 0))
    rarity = get_rarity_benchmark(streak)

    sugar_g = float(totals.get("sugar_g", 0))
    sugar_limit = max(float(targets.get("sugar_g", 30)), 1.0)
    sugar_cubes = round(sugar_g / 4.0, 1)
    sugar_limit_cubes = round(sugar_limit / 4.0, 1)
    excess_sugar_g = max(0.0, sugar_g - sugar_limit)

    protein_g = float(totals.get("protein_g", 0))
    protein_target = max(float(targets.get("protein_g", 70)), 1.0)
    protein_gap = max(0.0, protein_target - protein_g)
    eggs_needed = math.ceil(protein_gap / 6.0) if protein_gap > 0 else 0
    paneer_g_needed = round((protein_gap / 18.0) * 100) if protein_gap > 0 else 0
    dal_katoris_needed = round(protein_gap / 9.0, 1) if protein_gap > 0 else 0

    cal = float(totals.get("calories", 0))
    cal_target = max(float(targets.get("calories", 2000)), 1.0)
    cal_delta = cal - cal_target
    excess_kcal_effort = max(excess_sugar_g * 4.0, max(0.0, cal_delta))
    flights_stairs = int(round(excess_kcal_effort / 3.5)) if excess_kcal_effort > 0 else 0
    brisk_walk_min = int(round(excess_kcal_effort / 4.5)) if excess_kcal_effort > 0 else 0
    cricket_sprints = int(round(excess_kcal_effort / 2.2)) if excess_kcal_effort > 0 else 0

    # 30-day compounding projection
    monthly_sugar_kg = round((sugar_g * 30.0) / 1000.0, 2)
    monthly_sugar_excess_kg = round((excess_sugar_g * 30.0) / 1000.0, 2)
    monthly_protein_kg = round((protein_g * 30.0) / 1000.0, 2)
    monthly_fat_equiv_kg = round((abs(cal_delta) * 30.0) / 7700.0, 2)
    water_glasses_done = round(water_ml / 250.0, 1)
    water_glasses_target = max(1, int(round(float(targets.get("water_ml", 2500)) / 250.0)))

    if excess_sugar_g > 0:
        effort_headline = f"Extra {round(excess_sugar_g)}g sugar ≈ {flights_stairs} flights of stairs or a {brisk_walk_min}-min brisk walk"
    elif cal_delta < -600:
        effort_headline = f"Running {abs(round(cal_delta))} kcal below target — like skipping a full meal + recovery fuel!"
    else:
        effort_headline = "Sugar & energy balance look steady today — zero steep staircase catch-up needed!"

    if cal_delta > 150:
        proj_headline = f"Repeating today's +{round(cal_delta)} kcal surplus for 30 days ≈ {monthly_fat_equiv_kg} kg energy shift (about {round(monthly_fat_equiv_kg * 1, 1)} full 1L water bottles of weight)."
    elif cal_delta < -700:
        proj_headline = f"Repeating today's {round(cal_delta)} kcal gap for 30 days risks losing ~{monthly_fat_equiv_kg} kg (muscle + glycogen)."
    else:
        proj_headline = f"At today's pace, over 30 days you'd deliver {monthly_protein_kg} kg of pure protein bricks — fuel for real resilience."

    return {
        "rarity_analogy": rarity,
        "tangible_units": {
            "sugar_cubes": sugar_cubes,
            "sugar_limit_cubes": sugar_limit_cubes,
            "excess_sugar_g": round(excess_sugar_g, 1),
            "protein_bricks_done": int(round(protein_g / 10.0)),
            "protein_bricks_target": max(1, int(round(protein_target / 10.0))),
            "protein_gap_g": round(protein_gap, 1),
            "protein_equivalents": {
                "boiled_eggs": eggs_needed,
                "paneer_g": paneer_g_needed,
                "dal_katoris": dal_katoris_needed,
            },
            "water_glasses_done": water_glasses_done,
            "water_glasses_target": water_glasses_target,
        },
        "effort_analogy": {
            "headline": effort_headline,
            "flights_stairs": flights_stairs,
            "brisk_walk_min": brisk_walk_min,
            "cricket_sprints": cricket_sprints,
            "excess_kcal": round(excess_kcal_effort),
        },
        "projection_30d": {
            "headline": proj_headline,
            "monthly_sugar_kg": monthly_sugar_kg,
            "monthly_sugar_excess_kg": monthly_sugar_excess_kg,
            "monthly_protein_kg": monthly_protein_kg,
            "monthly_fat_equiv_kg": monthly_fat_equiv_kg,
            "cal_delta": round(cal_delta),
        },
        "ai_quote": member.get("last_analogy_quote") or rarity["comparison"],
    }


def _row_to_member_dict(row: Any) -> dict[str, Any]:
    return {
        "id": row["id"],
        "circle_id": row["circle_id"],
        "name": row["name"],
        "role_label": row["role_label"],
        "age": row["age"],
        "lang_code": row["lang_code"],
        "lang_name": get_lang_label(row["lang_code"]),
        "diet_type": row["diet_type"],
        "conditions": row["conditions"],
        "goal": row["goal"],
        "avatar_emoji": row["avatar_emoji"],
        "avatar_bg": row["avatar_bg"],
        "targets": json.loads(row["targets_json"]),
        "xp": row["xp"],
        "level": row["level"],
        "streak_days": row["streak_days"],
        "badges": json.loads(row["badges_json"]),
        "pending_draft": json.loads(row["pending_draft_json"]) if row["pending_draft_json"] else None,
        "last_prism": json.loads(row["last_prism_json"]) if row["last_prism_json"] else None,
        "last_analogy_quote": row["last_analogy_quote"],
        "last_supplements": json.loads(row["last_supplements_json"]) if row["last_supplements_json"] else [],
    }


def get_member_summary(member_id: int) -> dict[str, Any]:
    """Fetch complete member profile + today's totals + 7-day history + analogies + meals + alerts + nudges + challenges."""
    conn = get_conn()
    row = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
    if not row:
        conn.close()
        raise ValueError(f"Member {member_id} not found.")
    member = _row_to_member_dict(row)
    circle_row = conn.execute("SELECT * FROM circles WHERE id = ?", (member["circle_id"],)).fetchone()

    today = today_str()
    today_meals_rows = conn.execute(
        "SELECT * FROM meals WHERE member_id = ? AND log_date = ? ORDER BY logged_at DESC",
        (member_id, today),
    ).fetchall()
    today_totals = _sum_meals(today_meals_rows)

    water_row = conn.execute(
        "SELECT COALESCE(SUM(amount_ml), 0) AS total_ml FROM hydration_logs WHERE member_id = ? AND log_date = ?",
        (member_id, today),
    ).fetchone()
    water_ml = int(water_row["total_ml"] if water_row else 0)

    # Precision score across last 7 days
    week_ago = (datetime.now() - timedelta(days=6)).strftime("%Y-%m-%d")
    recent_meals = conn.execute(
        "SELECT * FROM meals WHERE member_id = ? AND log_date >= ? ORDER BY log_date ASC, logged_at ASC",
        (member_id, week_ago),
    ).fetchall()

    precision_avg = (
        round(sum(int(m["confidence_pct"]) for m in recent_meals) / len(recent_meals))
        if recent_meals
        else 0
    )

    # 7-day chart series
    history = []
    for offset in range(6, -1, -1):
        d = (datetime.now() - timedelta(days=offset)).strftime("%Y-%m-%d")
        label = (datetime.now() - timedelta(days=offset)).strftime("%a")
        day_rows = [m for m in recent_meals if m["log_date"] == d]
        day_totals = _sum_meals(day_rows)
        history.append(
            {
                "date": d,
                "label": "Today" if offset == 0 else label,
                "calories": day_totals["calories"],
                "protein_g": day_totals["protein_g"],
                "sugar_g": day_totals["sugar_g"],
                "fiber_g": day_totals["fiber_g"],
                "meal_count": len(day_rows),
            }
        )

    def meal_to_dict(r: Any) -> dict[str, Any]:
        return {
            "id": r["id"],
            "member_id": r["member_id"],
            "meal_name": r["meal_name"],
            "meal_type": r["meal_type"],
            "items": json.loads(r["items_json"]),
            "totals": json.loads(r["totals_json"]),
            "precision_mode": r["precision_mode"],
            "confidence_pct": r["confidence_pct"],
            "source": r["source"],
            "photo_thumb_b64": r["photo_thumb_b64"],
            "cheers": json.loads(r["cheers_json"]),
            "logged_at": r["logged_at"],
            "log_date": r["log_date"],
        }

    chats = [
        {
            "id": c["id"],
            "role": c["role"],
            "content": c["content"],
            "lang_code": c["lang_code"],
            "meta": json.loads(c["meta_json"]),
            "created_at": c["created_at"],
        }
        for c in conn.execute(
            "SELECT * FROM chat_messages WHERE member_id = ? ORDER BY id ASC LIMIT 40",
            (member_id,),
        ).fetchall()
    ]

    alerts = [
        {
            "id": a["id"],
            "circle_id": a["circle_id"],
            "member_id": a["member_id"],
            "severity": a["severity"],
            "risk_category": a["risk_category"],
            "risk_label": RISK_LABELS.get(a["risk_category"], a["risk_category"]),
            "concern_prob": a["concern_prob"],
            "urgency_score": a["urgency_score"],
            "probabilities": json.loads(a["probabilities_json"]),
            "summary": a["summary"],
            "recommended_action": a["recommended_action"],
            "supplements": json.loads(a["supplements_json"]),
            "status": a["status"],
            "created_at": a["created_at"],
        }
        for a in conn.execute(
            "SELECT * FROM alerts WHERE member_id = ? ORDER BY id DESC LIMIT 10",
            (member_id,),
        ).fetchall()
    ]

    nudges = [
        {
            "id": n["id"],
            "circle_id": n["circle_id"],
            "member_id": n["member_id"],
            "sender_name": n["sender_name"],
            "source_lang": n["source_lang"],
            "target_lang": n["target_lang"],
            "original_text": n["original_text"],
            "translated_text": n["translated_text"],
            "audio_b64": n["audio_b64"],
            "tone": n["tone"],
            "created_at": n["created_at"],
        }
        for n in conn.execute(
            "SELECT * FROM nudges WHERE member_id = ? ORDER BY id DESC LIMIT 15",
            (member_id,),
        ).fetchall()
    ]

    challenges = [
        {
            "id": ch["id"],
            "circle_id": ch["circle_id"],
            "member_id": ch["member_id"],
            "title": ch["title"],
            "description": ch["description"],
            "target_count": ch["target_count"],
            "current_count": ch["current_count"],
            "xp_reward": ch["xp_reward"],
            "status": ch["status"],
            "created_at": ch["created_at"],
        }
        for ch in conn.execute(
            "SELECT * FROM challenges WHERE member_id = ? ORDER BY id DESC",
            (member_id,),
        ).fetchall()
    ]

    conn.close()

    analogies = build_visual_analogies(member, today_totals, water_ml)
    member["today_totals"] = today_totals
    member["water_ml"] = water_ml
    member["precision_avg"] = precision_avg
    member["today_meals"] = [meal_to_dict(m) for m in today_meals_rows]
    member["meals_count_today"] = len(today_meals_rows)
    member["history_7d"] = history
    member["analogies"] = analogies
    member["chat_messages"] = chats
    member["alerts"] = alerts
    member["nudges"] = nudges
    member["challenges"] = challenges
    member["circle"] = dict(circle_row) if circle_row else None
    member["medical_disclaimer"] = MEDICAL_DISCLAIMER
    member["badge_catalog"] = BADGE_CATALOG
    return member


def get_bootstrap_payload() -> dict[str, Any]:
    conn = get_conn()
    circles = [dict(r) for r in conn.execute("SELECT * FROM circles ORDER BY id ASC").fetchall()]
    member_rows = conn.execute("SELECT * FROM members ORDER BY circle_id ASC, xp DESC").fetchall()
    today = today_str()

    members_out = []
    for row in member_rows:
        m = _row_to_member_dict(row)
        t_meals = conn.execute(
            "SELECT * FROM meals WHERE member_id = ? AND log_date = ? ORDER BY logged_at DESC",
            (m["id"], today),
        ).fetchall()
        totals = _sum_meals(t_meals)
        water_row = conn.execute(
            "SELECT COALESCE(SUM(amount_ml), 0) AS total_ml FROM hydration_logs WHERE member_id = ? AND log_date = ?",
            (m["id"], today),
        ).fetchone()
        water_ml = int(water_row["total_ml"] if water_row else 0)
        prec = round(sum(int(x["confidence_pct"]) for x in t_meals) / len(t_meals)) if t_meals else 80
        m["today_totals"] = totals
        m["water_ml"] = water_ml
        m["precision_avg"] = prec
        m["meals_count_today"] = len(t_meals)
        m["last_meal_name"] = t_meals[0]["meal_name"] if t_meals else "No meals logged today"
        m["rarity"] = get_rarity_benchmark(m["streak_days"])
        # Avoid shipping large pending/supplements clutter inside roster list
        members_out.append(m)

    active_alerts = [
        {
            "id": a["id"],
            "circle_id": a["circle_id"],
            "member_id": a["member_id"],
            "member_name": a["member_name"],
            "member_avatar": a["member_avatar"],
            "member_lang": a["member_lang"],
            "severity": a["severity"],
            "risk_category": a["risk_category"],
            "risk_label": RISK_LABELS.get(a["risk_category"], a["risk_category"]),
            "concern_prob": a["concern_prob"],
            "urgency_score": a["urgency_score"],
            "probabilities": json.loads(a["probabilities_json"]),
            "summary": a["summary"],
            "recommended_action": a["recommended_action"],
            "supplements": json.loads(a["supplements_json"]),
            "status": a["status"],
            "created_at": a["created_at"],
        }
        for a in conn.execute(
            """
            SELECT a.*, m.name AS member_name, m.avatar_emoji AS member_avatar, m.lang_code AS member_lang
            FROM alerts a
            JOIN members m ON m.id = a.member_id
            WHERE a.status = 'active'
            ORDER BY a.concern_prob DESC, a.id DESC
            """
        ).fetchall()
    ]

    recent_nudges = [
        {
            "id": n["id"],
            "circle_id": n["circle_id"],
            "member_id": n["member_id"],
            "member_name": n["member_name"],
            "sender_name": n["sender_name"],
            "source_lang": n["source_lang"],
            "target_lang": n["target_lang"],
            "original_text": n["original_text"],
            "translated_text": n["translated_text"],
            "has_audio": bool(n["audio_b64"]),
            "tone": n["tone"],
            "created_at": n["created_at"],
        }
        for n in conn.execute(
            """
            SELECT n.*, m.name AS member_name
            FROM nudges n JOIN members m ON m.id = n.member_id
            ORDER BY n.id DESC LIMIT 12
            """
        ).fetchall()
    ]

    telemetry_stats = conn.execute(
        "SELECT COUNT(*) AS total_calls, COUNT(DISTINCT product) AS products_used FROM api_telemetry"
    ).fetchone()
    conn.close()

    return {
        "circles": circles,
        "members": members_out,
        "active_alerts": active_alerts,
        "recent_nudges": recent_nudges,
        "telemetry_summary": {
            "total_calls": int(telemetry_stats["total_calls"]) if telemetry_stats else 0,
            "products_used": int(telemetry_stats["products_used"]) if telemetry_stats else 0,
            "integrated_products": [
                "Sarvam 105B",
                "Token Factory Vision",
                "Sarvam Prism",
                "Saaras v4",
                "Bulbul TTS",
                "Mayura & Text-LID",
            ],
        },
        "medical_disclaimer": MEDICAL_DISCLAIMER,
    }


def _build_prism_state(member: dict[str, Any], totals: dict[str, float], meal: Optional[dict[str, Any]] = None) -> str:
    t = member["targets"]
    meal_desc = (
        f"Latest meal just logged: {meal['meal_name']} ({meal['meal_type']}) — "
        f"{meal['totals'].get('calories', 0)} kcal, {meal['totals'].get('protein_g', 0)}g protein, "
        f"{meal['totals'].get('carbs_g', 0)}g carbs, {meal['totals'].get('sugar_g', 0)}g sugar, "
        f"{meal['totals'].get('sodium_mg', 0)}mg sodium."
        if meal
        else "No brand-new meal in this check; evaluating current daily running log."
    )
    return (
        f"Member: {member['name']} ({member['age']}yo, {member['diet_type']}). "
        f"Health conditions/notes: {member['conditions'] or 'None'}. "
        f"Goal: {member['goal']}. "
        f"Daily targets: {t['calories']} kcal, {t['protein_g']}g protein, {t['fiber_g']}g fiber, max {t['sugar_g']}g sugar. "
        f"Running totals today: {totals['calories']} kcal, {totals['protein_g']}g protein, "
        f"{totals['carbs_g']}g carbs, {totals['fat_g']}g fat, {totals['fiber_g']}g fiber, "
        f"{totals['sugar_g']}g sugar, {totals['sodium_mg']}mg sodium. "
        f"{meal_desc}"
    )


async def run_prism_check(member_id: int, latest_meal: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    """Run Sarvam Prism safety triage on the member's current daily nutrition state."""
    summary = get_member_summary(member_id)
    state_text = _build_prism_state(summary, summary["today_totals"], latest_meal)
    prism_result = await sarvam_client.prism_triage(state_text)
    prism_result["checked_at"] = now_iso()

    conn = get_conn()
    conn.execute(
        "UPDATE members SET last_prism_json = ? WHERE id = ?",
        (json.dumps(prism_result), member_id),
    )

    alert_created = None
    should_alert = (
        prism_result["immediate_concern"] >= 0.55
        or (prism_result["urgency_score"] >= 2.2 and prism_result["risk_category"] != "balanced")
    )
    if should_alert:
        severity = "critical" if prism_result["urgency_score"] >= 3.0 or prism_result["immediate_concern"] >= 0.80 else "high"
        rc = prism_result["risk_category"]
        t = summary["today_totals"]
        tgt = summary["targets"]
        if rc == "glycemic_spike":
            alert_summary = f"{summary['name']} reached {t['sugar_g']}g sugar today (limit {tgt['sugar_g']}g) — high glycemic spike probability."
            rec_action = "Send a warm voice check-in suggesting water, a 15-min post-meal walk, and a protein/fiber-rich low-sugar next meal."
        elif rc == "calorie_deficit":
            alert_summary = f"{summary['name']} is at only {round(t['calories'])}/{tgt['calories']} kcal with {t['protein_g']}g protein — acute recovery deficit risk."
            rec_action = "Nudge immediately to have a balanced protein + complex carb meal plus hydration/electrolytes."
        elif rc == "protein_deficit":
            alert_summary = f"{summary['name']} is behind on protein ({t['protein_g']}g/{tgt['protein_g']}g target)."
            rec_action = "Suggest an easy Indian protein anchor (paneer bhurji, eggs, sprouts, dal + curd, or whey shake)."
        elif rc == "sodium_excess":
            alert_summary = f"{summary['name']} has high sodium intake ({round(t['sodium_mg'])}mg) today."
            rec_action = "Recommend hydration, potassium-rich fruit/coconut water, and a lighter home-cooked low-salt dinner."
        else:
            alert_summary = f"{summary['name']} triggered a {RISK_LABELS.get(rc, rc)} flag (concern {round(prism_result['immediate_concern'] * 100)}%)."
            rec_action = "Review today's meals and send a gentle supportive check-in nudge."

        supps = summary.get("last_supplements") or _fallback_supplements_for_risk(rc, summary["diet_type"])
        # One active alert per member: retire older ones so overseers never see duplicates.
        conn.execute(
            "UPDATE alerts SET status = 'resolved' WHERE member_id = ? AND status = 'active'",
            (member_id,),
        )
        cur = conn.execute(
            """
            INSERT INTO alerts (
                circle_id, member_id, severity, risk_category, concern_prob, urgency_score,
                probabilities_json, summary, recommended_action, supplements_json, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
            """,
            (
                summary["circle_id"],
                member_id,
                severity,
                rc,
                prism_result["immediate_concern"],
                prism_result["urgency_score"],
                json.dumps(prism_result["risk_probabilities"]),
                alert_summary,
                rec_action,
                json.dumps(supps),
                now_iso(),
            ),
        )
        alert_created = {"id": cur.lastrowid, "severity": severity, "summary": alert_summary, "risk_category": rc}

    conn.commit()
    conn.close()
    prism_result["alert_created"] = alert_created
    return prism_result


def _fallback_supplements_for_risk(risk_category: str, diet_type: str) -> list[dict[str, str]]:
    if risk_category == "glycemic_spike":
        return [
            {
                "name": "Psyllium Husk (Isabgol)",
                "priority": "high",
                "why_needed": "Soluble fiber helps flatten post-meal glucose surges.",
                "food_first_indian_option": "Methi/palak dal + cucumber salad before carbs",
                "timing_tip": "5g in water 15 min before dinner.",
                "caution_note": "Space 2 hrs apart from prescription medicines.",
            }
        ]
    if risk_category in ("protein_deficit", "calorie_deficit"):
        return [
            {
                "name": "Whey Isolate or Plant Pea Protein",
                "priority": "high",
                "why_needed": "Closes protein deficits rapidly without excessive fat or sugar.",
                "food_first_indian_option": "Paneer bhurji, roasted chana + curd, or 3 boiled eggs" if diet_type != "Vegetarian" else "Paneer bhurji, tofu, or moong dal chilla with hung curd",
                "timing_tip": "Post-workout or as an evening recovery snack.",
                "caution_note": "Check ingredient labels for zero added sugar.",
            }
        ]
    return [
        {
            "name": "Vitamin D3 + B12 Check",
            "priority": "medium",
            "why_needed": "Widely under-consumed across Indian vegetarian and indoor lifestyles.",
            "food_first_indian_option": "Morning sunlight + fortified milk/dahi",
            "timing_tip": "With a meal containing healthy fats after doctor lab check.",
            "caution_note": "Confirm blood levels before dosing.",
        }
    ]


async def commit_meal_log(
    member_id: int,
    draft: dict[str, Any],
    source: str = "text",
    photo_thumb_b64: Optional[str] = None,
) -> dict[str, Any]:
    """Commit a meal log, award gamification XP/streaks/badges, and trigger Sarvam Prism triage."""
    conn = get_conn()
    row = conn.execute("SELECT * FROM members WHERE id = ?", (member_id,)).fetchone()
    if not row:
        conn.close()
        raise ValueError(f"Member {member_id} not found.")
    member = _row_to_member_dict(row)
    today = today_str()

    existing_today = conn.execute(
        "SELECT COUNT(*) FROM meals WHERE member_id = ? AND log_date = ?",
        (member_id, today),
    ).fetchone()[0]

    items = draft.get("items") or []
    totals = normalize_totals(items, draft.get("totals"))
    precision_mode = draft.get("precision_mode") if draft.get("precision_mode") in ("exact", "ballpark") else "ballpark"
    confidence_pct = int(draft.get("confidence_pct") or (92 if precision_mode == "exact" else 76))
    meal_name = (draft.get("meal_name") or "Home-Cooked Meal").strip()[:100]
    meal_type = (draft.get("meal_type") or "snack").strip().lower()
    if meal_type not in ("breakfast", "lunch", "dinner", "snack"):
        meal_type = "snack"

    # Insert meal
    cur = conn.execute(
        """
        INSERT INTO meals (
            member_id, meal_name, meal_type, items_json, totals_json,
            precision_mode, confidence_pct, source, photo_thumb_b64, cheers_json, logged_at, log_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?)
        """,
        (
            member_id,
            meal_name,
            meal_type,
            json.dumps(items),
            json.dumps(totals),
            precision_mode,
            confidence_pct,
            source,
            photo_thumb_b64,
            now_iso(),
            today,
        ),
    )
    meal_id = cur.lastrowid

    # Gamification math
    xp_gain = 45 if precision_mode == "exact" else 30
    if source == "photo":
        xp_gain += 10
    if source == "voice":
        xp_gain += 5

    today_meals_now = conn.execute(
        "SELECT totals_json FROM meals WHERE member_id = ? AND log_date = ?",
        (member_id, today),
    ).fetchall()
    new_totals = _sum_meals(today_meals_now)
    targets = member["targets"]

    badges = list(member["badges"])
    unlocked = []

    def grant_badge(b: str) -> None:
        if b not in badges:
            badges.append(b)
            unlocked.append(b)

    if source == "voice":
        grant_badge("Voice First")
    if source == "photo":
        grant_badge("Photo Logger")
    if precision_mode == "exact" and confidence_pct >= 90:
        grant_badge("Exact Chef")
    if meal_type == "breakfast" and datetime.now().hour < 10:
        grant_badge("Morning Logger")
    if new_totals["protein_g"] >= targets["protein_g"]:
        xp_gain += 20
        grant_badge("Protein Pioneer")

    streak = int(member["streak_days"])
    if existing_today == 0:
        streak += 1
    if streak >= 7:
        grant_badge("7-Day Flame")

    new_xp = int(member["xp"]) + xp_gain
    new_level = 1 + new_xp // 250

    conn.execute(
        """
        UPDATE members
        SET xp = ?, level = ?, streak_days = ?, badges_json = ?, pending_draft_json = NULL
        WHERE id = ?
        """,
        (new_xp, new_level, streak, json.dumps(badges), member_id),
    )
    conn.commit()
    conn.close()

    # Run Sarvam Prism safety triage live!
    meal_obj = {"id": meal_id, "meal_name": meal_name, "meal_type": meal_type, "totals": totals}
    prism_result = await run_prism_check(member_id, latest_meal=meal_obj)

    return {
        "meal": {
            "id": meal_id,
            "meal_name": meal_name,
            "meal_type": meal_type,
            "items": items,
            "totals": totals,
            "precision_mode": precision_mode,
            "confidence_pct": confidence_pct,
            "source": source,
        },
        "gamification": {
            "xp_gained": xp_gain,
            "total_xp": new_xp,
            "level": new_level,
            "streak_days": streak,
            "unlocked_badges": unlocked,
        },
        "prism": prism_result,
    }


async def process_agent_message(
    member_id: int,
    message: str,
    language_code: str = "auto",
    source: str = "text",
    auto_finalize_ballpark: bool = False,
) -> dict[str, Any]:
    """Conversational progressive-precision nutrition agent powered by Sarvam 105B + Text-LID."""
    member_data = get_member_summary(member_id)
    user_msg = (message or "").strip()
    if not user_msg:
        raise ValueError("Message cannot be empty.")

    # Detect language if auto/unknown
    detected_lang = language_code
    if not detected_lang or detected_lang in ("auto", "unknown"):
        lid = await sarvam_client.detect_language(user_msg)
        detected_lang = lid.get("language_code") or member_data["lang_code"]

    # Save user message
    conn = get_conn()
    conn.execute(
        "INSERT INTO chat_messages (member_id, role, content, lang_code, meta_json, created_at) VALUES (?, 'user', ?, ?, ?, ?)",
        (member_id, user_msg, detected_lang, json.dumps({"source": source}), now_iso()),
    )
    conn.commit()
    conn.close()

    pending = member_data.get("pending_draft")
    pending_str = json.dumps(pending, ensure_ascii=False) if pending else "None"
    t = member_data["today_totals"]
    tgt = member_data["targets"]

    system_prompt = (
        "You are AaharSaathi, a warm, empathetic Indian family & fitness nutrition agent. "
        "Understand English, Hindi, Hinglish, Tamil, Telugu, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia.\n"
        f"Member: {member_data['name']} ({member_data['age']}yo, {member_data['diet_type']}), "
        f"Conditions: {member_data['conditions'] or 'None'}, Goal: {member_data['goal']}, "
        f"Preferred language: {member_data['lang_code']} ({get_lang_label(member_data['lang_code'])}).\n"
        f"Today so far: {t['calories']}/{tgt['calories']} kcal, {t['protein_g']}/{tgt['protein_g']}g protein, "
        f"{t['sugar_g']}/{tgt['sugar_g']}g sugar limit, {t['fiber_g']}/{tgt['fiber_g']}g fiber.\n"
        f"Current pending draft meal (if user is refining/adding exact ingredients): {pending_str}.\n\n"
        "Respond ONLY with valid JSON matching this schema:\n"
        "{\n"
        '  "intent": "log_new_meal|refine_draft|nutrition_question|general_chat",\n'
        '  "reply_text": "Warm 2-3 sentence reply matching the user language (or simple Hinglish/English if input is Latin). Mention ballpark estimate gently and if vague offer 1 easy optional question about oil/ghee/weights/sugar.",\n'
        '  "ready_to_log": false,\n'
        '  "draft_meal": {\n'
        '    "meal_name": "Short meal title",\n'
        '    "meal_type": "breakfast|lunch|dinner|snack",\n'
        '    "items": [{"name": "Paneer Paratha", "quantity": "1 piece", "calories": 280, "protein_g": 11, "carbs_g": 32, "fat_g": 12, "fiber_g": 4, "sugar_g": 2}],\n'
        '    "totals": {"calories": 280, "protein_g": 11, "carbs_g": 32, "fat_g": 12, "fiber_g": 4, "sugar_g": 2, "sodium_mg": 420},\n'
        '    "precision_mode": "ballpark|exact",\n'
        '    "confidence_pct": 75,\n'
        '    "follow_up_question": "1 short optional question to make exact, or null if already exact"\n'
        "  }\n"
        "}\n"
        "Rules:\n"
        "- NEVER output 0 calories for real food; estimate realistic Indian home-cooked macros.\n"
        "- If intent is nutrition_question or general_chat, set draft_meal to null and ready_to_log to false.\n"
        "- If the user provides gram weights / exact oil/ghee/sugar details OR replies refining a pending draft with specifics, set precision_mode='exact', confidence_pct=91-95, ready_to_log=true, follow_up_question=null.\n"
        "- If the user mentions food casually without exact ingredients (e.g. '2 paneer paratha and chai'), set precision_mode='ballpark', confidence_pct=72-79, ready_to_log=false, and include 1 friendly optional follow_up_question.\n"
        "- For Indian foods use realistic home-cooked macros (e.g., 1 paneer paratha ~260-310 kcal depending on ghee, 1 gulab jamun ~155 kcal / 22g sugar)."
    )

    raw_reply = await sarvam_client.chat_complete(
        [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_msg},
        ],
        model="sarvam-105b-conversations",
        max_tokens=1000,
        temperature=0.25,
        summary_label=f"agent chat ({member_data['name']})",
    )
    parsed = sarvam_client.extract_json(raw_reply)
    if not parsed:
        parsed = {
            "intent": "general_chat",
            "reply_text": raw_reply[:350] or "Thanks! Tell me what you ate (and optional oil/ghee or weight) and I'll estimate the macros right away.",
            "ready_to_log": False,
            "draft_meal": None,
        }

    draft = parsed.get("draft_meal")
    if isinstance(draft, dict) and (draft.get("items") or draft.get("totals")):
        draft["totals"] = normalize_totals(draft.get("items") or [], draft.get("totals"))
        draft["source"] = source
        draft["precision_mode"] = draft.get("precision_mode") if draft.get("precision_mode") in ("exact", "ballpark") else "ballpark"
        draft["confidence_pct"] = int(draft.get("confidence_pct") or (92 if draft["precision_mode"] == "exact" else 76))
    else:
        draft = None

    reply_text = (parsed.get("reply_text") or "Got it! Let me know if you want to refine any ingredients.").strip()
    logged_result = None

    if draft and (parsed.get("ready_to_log") or auto_finalize_ballpark):
        logged_result = await commit_meal_log(member_id, draft, source=source)
        draft = None
    elif draft:
        conn = get_conn()
        conn.execute(
            "UPDATE members SET pending_draft_json = ? WHERE id = ?",
            (json.dumps(draft), member_id),
        )
        conn.commit()
        conn.close()

    # Save assistant message
    meta = {
        "intent": parsed.get("intent", "general_chat"),
        "has_draft": bool(draft),
        "logged": bool(logged_result),
        "xp_gained": logged_result["gamification"]["xp_gained"] if logged_result else 0,
    }
    conn = get_conn()
    conn.execute(
        "INSERT INTO chat_messages (member_id, role, content, lang_code, meta_json, created_at) VALUES (?, 'assistant', ?, ?, ?, ?)",
        (member_id, reply_text, detected_lang, json.dumps(meta), now_iso()),
    )
    conn.commit()
    conn.close()

    return {
        "intent": parsed.get("intent", "general_chat"),
        "detected_language": detected_lang,
        "reply_text": reply_text,
        "draft_meal": draft,
        "logged_result": logged_result,
        "member": get_member_summary(member_id),
    }


async def process_meal_photo(
    member_id: int,
    image_bytes: bytes,
    caption: str = "",
    auto_log: bool = False,
) -> dict[str, Any]:
    """Analyze an uploaded meal photo using Token Factory Vision (gemma4)."""
    member_data = get_member_summary(member_id)
    ctx = f"{member_data['name']}, {member_data['age']}yo, {member_data['diet_type']}, goal: {member_data['goal']}"
    parsed, thumb_b64 = await sarvam_client.analyze_meal_photo(image_bytes, caption=caption, member_context=ctx)

    items = parsed.get("items") or []
    draft = {
        "meal_name": parsed.get("meal_name") or "Photo Meal Estimate",
        "meal_type": parsed.get("meal_type") or "lunch",
        "items": items,
        "totals": normalize_totals(items, parsed.get("totals")),
        "precision_mode": "ballpark",
        "confidence_pct": int(parsed.get("confidence_pct") or 74),
        "follow_up_question": parsed.get("follow_up_question") or "How much oil/ghee or exact portion did you use?",
        "source": "photo",
        "photo_thumb_b64": thumb_b64,
    }
    reply_text = parsed.get("reply_text") or "Here's a quick ballpark estimate from your meal photo!"

    conn = get_conn()
    conn.execute(
        "INSERT INTO chat_messages (member_id, role, content, lang_code, meta_json, created_at) VALUES (?, 'user', ?, ?, ?, ?)",
        (member_id, f"📸 Uploaded meal photo{': ' + caption if caption else ''}", member_data["lang_code"], json.dumps({"source": "photo", "photo_thumb_b64": thumb_b64}), now_iso()),
    )
    conn.execute(
        "INSERT INTO chat_messages (member_id, role, content, lang_code, meta_json, created_at) VALUES (?, 'assistant', ?, ?, ?, ?)",
        (member_id, reply_text, "en-IN", json.dumps({"source": "photo", "has_draft": not auto_log}), now_iso()),
    )
    conn.commit()
    conn.close()

    logged_result = None
    if auto_log:
        logged_result = await commit_meal_log(member_id, draft, source="photo", photo_thumb_b64=thumb_b64)
        draft = None
    else:
        conn = get_conn()
        conn.execute("UPDATE members SET pending_draft_json = ? WHERE id = ?", (json.dumps(draft), member_id))
        conn.commit()
        conn.close()

    return {
        "reply_text": reply_text,
        "draft_meal": draft,
        "logged_result": logged_result,
        "member": get_member_summary(member_id),
    }


async def generate_fresh_analogy(member_id: int) -> dict[str, Any]:
    """Use Sarvam 105B to craft a vivid, human-scale analogy for the member's current nutrition & streak."""
    summary = get_member_summary(member_id)
    a = summary["analogies"]
    prompt = (
        f"Member: {summary['name']} ({summary['role_label']}, goal: {summary['goal']}).\n"
        f"Current streak: {summary['streak_days']} days ({a['rarity_analogy']['odds_label']} coin-flip streak).\n"
        f"Today: {summary['today_totals']['calories']}/{summary['targets']['calories']} kcal, "
        f"{summary['today_totals']['protein_g']}/{summary['targets']['protein_g']}g protein, "
        f"{summary['today_totals']['sugar_g']}g sugar ({a['tangible_units']['sugar_cubes']} sugar cubes) vs limit {summary['targets']['sugar_g']}g.\n"
        "Write ONE memorable, warm, non-judgmental 2-sentence visual analogy comparing their progress (or today's biggest gap) "
        "to an everyday physical or probability concept an Indian family or gym-goer immediately pictures "
        "(like coin flips, cricket overs, flights of stairs, sugar cubes, or water bottles). Plain text only."
    )
    quote = await sarvam_client.chat_complete(
        [
            {"role": "system", "content": "You write crisp, inspiring, memorable human-scale health analogies. Max 50 words."},
            {"role": "user", "content": prompt},
        ],
        model="sarvam-105b-conversations",
        max_tokens=180,
        temperature=0.6,
        summary_label=f"analogy ({summary['name']})",
    )
    quote = quote.strip().strip('"')
    conn = get_conn()
    conn.execute("UPDATE members SET last_analogy_quote = ? WHERE id = ?", (quote, member_id))
    conn.commit()
    conn.close()
    a["ai_quote"] = quote
    return {"ai_quote": quote, "analogies": a}


async def generate_supplements_advice(member_id: int) -> dict[str, Any]:
    """Use 7-day rolling intake + conditions + Sarvam 105B to recommend food-first + targeted supplements."""
    summary = get_member_summary(member_id)
    hist = summary["history_7d"]
    n_days = max(1, len([h for h in hist if h["meal_count"] > 0]))
    avg_cal = round(sum(h["calories"] for h in hist) / n_days)
    avg_prot = round(sum(h["protein_g"] for h in hist) / n_days, 1)
    avg_sug = round(sum(h["sugar_g"] for h in hist) / n_days, 1)
    avg_fib = round(sum(h["fiber_g"] for h in hist) / n_days, 1)

    prompt = (
        f"Member: {summary['name']} ({summary['age']}yo, {summary['diet_type']}).\n"
        f"Conditions: {summary['conditions'] or 'None'}. Goal: {summary['goal']}.\n"
        f"Targets: {summary['targets']['calories']} kcal, {summary['targets']['protein_g']}g protein, {summary['targets']['fiber_g']}g fiber, max {summary['targets']['sugar_g']}g sugar.\n"
        f"7-day averages: {avg_cal} kcal, {avg_prot}g protein, {avg_fib}g fiber, {avg_sug}g sugar.\n"
        "Return ONLY valid JSON with key `recommendations` containing 3 to 4 practical items. Keep each field concise (under 18 words) so all 3-4 JSON objects complete cleanly:\n"
        "{\n"
        '  "recommendations": [\n'
        '    {"name": "...", "priority": "high|medium|low", "why_needed": "...", "food_first_indian_option": "...", "timing_tip": "...", "caution_note": "..."}\n'
        "  ]\n"
        "}"
    )
    raw = await sarvam_client.chat_complete(
        [
            {"role": "system", "content": "You are a cautious evidence-based Indian nutrition educator. Always pair supplements with Indian food-first options and safety cautions. Output JSON only."},
            {"role": "user", "content": prompt},
        ],
        model="sarvam-105b-conversations",
        max_tokens=1400,
        temperature=0.25,
        summary_label=f"supplements ({summary['name']})",
    )
    parsed = sarvam_client.extract_json(raw)
    recs = (parsed or {}).get("recommendations")
    if not isinstance(recs, list) or not recs:
        rc = (summary.get("last_prism") or {}).get("risk_category", "balanced")
        recs = _fallback_supplements_for_risk(rc, summary["diet_type"])

    conn = get_conn()
    conn.execute("UPDATE members SET last_supplements_json = ? WHERE id = ?", (json.dumps(recs), member_id))
    conn.commit()
    conn.close()
    return {
        "recommendations": recs,
        "averages_7d": {"calories": avg_cal, "protein_g": avg_prot, "fiber_g": avg_fib, "sugar_g": avg_sug},
        "medical_disclaimer": MEDICAL_DISCLAIMER,
    }


async def generate_circle_brief(circle_id: int) -> dict[str, Any]:
    """Generate an executive Guardian/Trainer daily care brief via Sarvam 105B."""
    boot = get_bootstrap_payload()
    circle = next((c for c in boot["circles"] if c["id"] == circle_id), None)
    if not circle:
        raise ValueError(f"Circle {circle_id} not found.")
    members = [m for m in boot["members"] if m["circle_id"] == circle_id]
    alerts = [a for a in boot["active_alerts"] if a["circle_id"] == circle_id]

    snapshot = "\n".join(
        f"- {m['name']} ({m['lang_name']}, streak {m['streak_days']}d, {m['xp']} XP): "
        f"{round(m['today_totals']['calories'])}/{m['targets']['calories']} kcal, "
        f"{m['today_totals']['protein_g']}/{m['targets']['protein_g']}g P, "
        f"{m['today_totals']['sugar_g']}/{m['targets']['sugar_g']}g sugar, "
        f"Prism: {(m.get('last_prism') or {}).get('risk_category', 'balanced')}"
        for m in members
    )
    alert_text = "\n".join(f"- ALERT {a['member_name']}: {a['summary']}" for a in alerts) or "No active alerts."

    prompt = (
        f"Circle: {circle['name']} ({circle['persona_type']}), Overseer: {circle['overseer_name']}.\n"
        f"Members today:\n{snapshot}\n\nActive Prism Alerts:\n{alert_text}\n\n"
        "Give a crisp, warm executive brief (3 short bullet points + 1 top priority action for today). "
        "Keep it encouraging and under 110 words."
    )
    brief = await sarvam_client.chat_complete(
        [
            {"role": "system", "content": "You are a concise, caring nutrition oversight assistant for Indian families and fitness trainers."},
            {"role": "user", "content": prompt},
        ],
        model="sarvam-105b-conversations",
        max_tokens=300,
        temperature=0.35,
        summary_label=f"circle brief ({circle['name']})",
    )
    return {"circle_id": circle_id, "brief": brief, "generated_at": now_iso()}
