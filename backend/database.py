"""SQLite schema, connection helpers, and dual-persona realistic Indian seed data."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta
from typing import Any, Optional

from backend.config import DB_PATH


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db() -> None:
    conn = get_conn()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS circles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            persona_type TEXT NOT NULL CHECK(persona_type IN ('guardian', 'trainer')),
            overseer_name TEXT NOT NULL,
            overseer_role TEXT NOT NULL,
            overseer_lang TEXT NOT NULL DEFAULT 'en-IN',
            tagline TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            circle_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            role_label TEXT NOT NULL,
            age INTEGER NOT NULL,
            lang_code TEXT NOT NULL DEFAULT 'en-IN',
            diet_type TEXT NOT NULL DEFAULT 'Vegetarian',
            conditions TEXT NOT NULL DEFAULT '',
            goal TEXT NOT NULL DEFAULT '',
            avatar_emoji TEXT NOT NULL DEFAULT '🙂',
            avatar_bg TEXT NOT NULL DEFAULT '#E6F4F1',
            targets_json TEXT NOT NULL,
            xp INTEGER NOT NULL DEFAULT 0,
            level INTEGER NOT NULL DEFAULT 1,
            streak_days INTEGER NOT NULL DEFAULT 0,
            badges_json TEXT NOT NULL DEFAULT '[]',
            pending_draft_json TEXT,
            last_prism_json TEXT,
            last_analogy_quote TEXT,
            last_supplements_json TEXT,
            created_at TEXT NOT NULL,
            FOREIGN KEY (circle_id) REFERENCES circles(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS meals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            member_id INTEGER NOT NULL,
            meal_name TEXT NOT NULL,
            meal_type TEXT NOT NULL,
            items_json TEXT NOT NULL,
            totals_json TEXT NOT NULL,
            precision_mode TEXT NOT NULL DEFAULT 'ballpark',
            confidence_pct INTEGER NOT NULL DEFAULT 75,
            source TEXT NOT NULL DEFAULT 'text',
            photo_thumb_b64 TEXT,
            cheers_json TEXT NOT NULL DEFAULT '[]',
            logged_at TEXT NOT NULL,
            log_date TEXT NOT NULL,
            FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            member_id INTEGER NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
            content TEXT NOT NULL,
            lang_code TEXT NOT NULL DEFAULT 'en-IN',
            meta_json TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL,
            FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            circle_id INTEGER NOT NULL,
            member_id INTEGER NOT NULL,
            severity TEXT NOT NULL,
            risk_category TEXT NOT NULL,
            concern_prob REAL NOT NULL,
            urgency_score REAL NOT NULL,
            probabilities_json TEXT NOT NULL DEFAULT '{}',
            summary TEXT NOT NULL,
            recommended_action TEXT NOT NULL,
            supplements_json TEXT NOT NULL DEFAULT '[]',
            status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'acknowledged', 'resolved')),
            created_at TEXT NOT NULL,
            FOREIGN KEY (circle_id) REFERENCES circles(id) ON DELETE CASCADE,
            FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS nudges (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            circle_id INTEGER NOT NULL,
            member_id INTEGER NOT NULL,
            sender_name TEXT NOT NULL,
            source_lang TEXT NOT NULL,
            target_lang TEXT NOT NULL,
            original_text TEXT NOT NULL,
            translated_text TEXT NOT NULL,
            audio_b64 TEXT,
            tone TEXT NOT NULL DEFAULT 'warm',
            created_at TEXT NOT NULL,
            FOREIGN KEY (circle_id) REFERENCES circles(id) ON DELETE CASCADE,
            FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS challenges (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            circle_id INTEGER NOT NULL,
            member_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            target_count INTEGER NOT NULL DEFAULT 3,
            current_count INTEGER NOT NULL DEFAULT 0,
            xp_reward INTEGER NOT NULL DEFAULT 80,
            status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed')),
            created_at TEXT NOT NULL,
            FOREIGN KEY (circle_id) REFERENCES circles(id) ON DELETE CASCADE,
            FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS hydration_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            member_id INTEGER NOT NULL,
            amount_ml INTEGER NOT NULL,
            log_date TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS api_telemetry (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product TEXT NOT NULL,
            endpoint TEXT NOT NULL,
            model TEXT NOT NULL,
            latency_ms INTEGER NOT NULL,
            status_code INTEGER NOT NULL,
            summary TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );
        """
    )

    conn.commit()
    count = cur.execute("SELECT COUNT(*) FROM circles").fetchone()[0]
    if count == 0:
        _seed_data(conn)
    conn.close()


def log_telemetry(
    product: str,
    endpoint: str,
    model: str,
    latency_ms: int,
    status_code: int,
    summary: str = "",
) -> None:
    try:
        conn = get_conn()
        conn.execute(
            """
            INSERT INTO api_telemetry (product, endpoint, model, latency_ms, status_code, summary, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                product,
                endpoint,
                model,
                int(latency_ms),
                int(status_code),
                summary[:220],
                datetime.now().isoformat(timespec="seconds"),
            ),
        )
        conn.commit()
        conn.close()
    except Exception:
        # Telemetry must never break primary API flows.
        pass


def today_str() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def now_iso() -> str:
    return datetime.now().isoformat(timespec="seconds")


def _seed_data(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    now = datetime.now()
    today = now.strftime("%Y-%m-%d")

    def iso_days_ago(days: int, hour: int = 12, minute: int = 30) -> tuple[str, str]:
        dt = (now - timedelta(days=days)).replace(hour=hour, minute=minute, second=0, microsecond=0)
        return dt.isoformat(timespec="seconds"), dt.strftime("%Y-%m-%d")

    # ─── Two Core Circles ────────────────────────────────────────────────────
    cur.execute(
        """
        INSERT INTO circles (name, persona_type, overseer_name, overseer_role, overseer_lang, tagline, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            "Sharma Parivaar Care Circle",
            "guardian",
            "Ananya Sharma",
            "Family Guardian",
            "en-IN",
            "Keeping parents nourished & teen athlete fuelled across Hindi, Tamil & English.",
            now_iso(),
        ),
    )
    guardian_circle_id = cur.lastrowid

    cur.execute(
        """
        INSERT INTO circles (name, persona_type, overseer_name, overseer_role, overseer_lang, tagline, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            "Apex Strength & Longevity Studio",
            "trainer",
            "Coach Vikram Nair",
            "Lead Performance Coach",
            "en-IN",
            "Precision macro coaching & recovery triage for Resolution 02: Hit the Gym.",
            now_iso(),
        ),
    )
    trainer_circle_id = cur.lastrowid

    # ─── Six Members (3 Guardian, 3 Trainer) ─────────────────────────────────
    papa_prism = {
        "immediate_concern": 0.78,
        "risk_category": "glycemic_spike",
        "risk_probabilities": {
            "glycemic_spike": 0.81,
            "protein_deficit": 0.12,
            "sodium_excess": 0.04,
            "micronutrient_gap": 0.02,
            "calorie_deficit": 0.006,
            "balanced": 0.004,
        },
        "urgency_score": 2.82,
        "urgency_legend": {"0": "low", "1": "mild", "2": "moderate", "3": "high", "4": "critical"},
        "urgency_probabilities": {"0": 0.01, "1": 0.04, "2": 0.24, "3": 0.60, "4": 0.11},
        "checked_at": now_iso(),
    }

    papa_supplements = [
        {
            "name": "Psyllium Husk (Isabgol)",
            "priority": "high",
            "why_needed": "Helps blunt post-meal glucose spikes and boosts daily soluble fiber above 30g.",
            "food_first_indian_option": "1 bowl methi/palak dal + cucumber raita before sweet snacks",
            "timing_tip": "5g in warm water 15 min before dinner (with doctor approval).",
            "caution_note": "Space 2 hours away from diabetes/BP medications and drink plenty of water.",
        },
        {
            "name": "Vitamin B12 (Methylcobalamin)",
            "priority": "medium",
            "why_needed": "Vegetarian diets and long-term metformin use often lower B12 absorption in seniors.",
            "food_first_indian_option": "Fortified curd (dahi), buttermilk (chaas), or low-fat milk daily",
            "timing_tip": "After breakfast once daily per physician dosing.",
            "caution_note": "Confirm serum B12 levels with your family physician first.",
        },
        {
            "name": "Magnesium Glycinate",
            "priority": "medium",
            "why_needed": "Supports insulin sensitivity, healthy blood pressure, and restful sleep.",
            "food_first_indian_option": "Soaked almonds, pumpkin seeds, and roasted chana",
            "timing_tip": "Evening after dinner.",
            "caution_note": "Consult doctor if there is any kidney function concern.",
        },
    ]

    maa_prism = {
        "immediate_concern": 0.26,
        "risk_category": "micronutrient_gap",
        "risk_probabilities": {
            "balanced": 0.44,
            "micronutrient_gap": 0.34,
            "protein_deficit": 0.17,
            "calorie_deficit": 0.03,
            "glycemic_spike": 0.01,
            "sodium_excess": 0.01,
        },
        "urgency_score": 1.15,
        "urgency_legend": {"0": "low", "1": "mild", "2": "moderate", "3": "high", "4": "critical"},
        "urgency_probabilities": {"0": 0.25, "1": 0.42, "2": 0.26, "3": 0.06, "4": 0.01},
        "checked_at": now_iso(),
    }

    aarav_prism = {
        "immediate_concern": 0.08,
        "risk_category": "balanced",
        "risk_probabilities": {
            "balanced": 0.86,
            "protein_deficit": 0.08,
            "micronutrient_gap": 0.03,
            "glycemic_spike": 0.01,
            "calorie_deficit": 0.01,
            "sodium_excess": 0.01,
        },
        "urgency_score": 0.35,
        "urgency_legend": {"0": "low", "1": "mild", "2": "moderate", "3": "high", "4": "critical"},
        "urgency_probabilities": {"0": 0.72, "1": 0.22, "2": 0.05, "3": 0.01, "4": 0.00},
        "checked_at": now_iso(),
    }

    rohan_prism = {
        "immediate_concern": 0.11,
        "risk_category": "balanced",
        "risk_probabilities": {
            "balanced": 0.81,
            "protein_deficit": 0.09,
            "sodium_excess": 0.05,
            "micronutrient_gap": 0.03,
            "glycemic_spike": 0.01,
            "calorie_deficit": 0.01,
        },
        "urgency_score": 0.42,
        "urgency_legend": {"0": "low", "1": "mild", "2": "moderate", "3": "high", "4": "critical"},
        "urgency_probabilities": {"0": 0.68, "1": 0.24, "2": 0.06, "3": 0.02, "4": 0.00},
        "checked_at": now_iso(),
    }

    priya_prism = {
        "immediate_concern": 0.69,
        "risk_category": "calorie_deficit",
        "risk_probabilities": {
            "calorie_deficit": 0.61,
            "protein_deficit": 0.28,
            "micronutrient_gap": 0.06,
            "balanced": 0.03,
            "sodium_excess": 0.01,
            "glycemic_spike": 0.01,
        },
        "urgency_score": 2.41,
        "urgency_legend": {"0": "low", "1": "mild", "2": "moderate", "3": "high", "4": "critical"},
        "urgency_probabilities": {"0": 0.02, "1": 0.11, "2": 0.41, "3": 0.36, "4": 0.10},
        "checked_at": now_iso(),
    }

    priya_supplements = [
        {
            "name": "Electrolytes (Sodium + Potassium + Mg)",
            "priority": "high",
            "why_needed": "Replenishes sweat minerals lost during 10K training and helps curb post-run fatigue.",
            "food_first_indian_option": "Nimbu paani with pinch of black salt + tender coconut water",
            "timing_tip": "Immediately post-run or during long sessions >45 min.",
            "caution_note": "Avoid high-sugar sports drinks on rest days.",
        },
        {
            "name": "Whey Protein Isolate (1 scoop)",
            "priority": "high",
            "why_needed": "Bridges the gap to 105g protein target without heavy calories during fat loss.",
            "food_first_indian_option": "3 egg whites + 1 whole egg scramble or hung curd bowl",
            "timing_tip": "Within 90 min post-workout or when lunch is delayed.",
            "caution_note": "Check ingredient label for added sugar; stay hydrated.",
        },
        {
            "name": "Iron + Vitamin C Pairing",
            "priority": "medium",
            "why_needed": "Female distance runners commonly experience low ferritin affecting endurance.",
            "food_first_indian_option": "Palak dal / roasted chana squeezed with fresh lemon juice",
            "timing_tip": "Check serum ferritin before starting any iron pill.",
            "caution_note": "Do not supplement iron blindly without a blood test.",
        },
    ]

    kabir_prism = {
        "immediate_concern": 0.38,
        "risk_category": "protein_deficit",
        "risk_probabilities": {
            "protein_deficit": 0.56,
            "balanced": 0.21,
            "glycemic_spike": 0.12,
            "sodium_excess": 0.07,
            "micronutrient_gap": 0.03,
            "calorie_deficit": 0.01,
        },
        "urgency_score": 1.62,
        "urgency_legend": {"0": "low", "1": "mild", "2": "moderate", "3": "high", "4": "critical"},
        "urgency_probabilities": {"0": 0.12, "1": 0.31, "2": 0.42, "3": 0.13, "4": 0.02},
        "checked_at": now_iso(),
    }

    members_spec = [
        # Guardian circle
        {
            "circle_id": guardian_circle_id,
            "name": "Papa (Rajesh)",
            "role_label": "Father • 68",
            "age": 68,
            "lang_code": "hi-IN",
            "diet_type": "Vegetarian",
            "conditions": "Type-2 Diabetes, Mild Hypertension",
            "goal": "Steady blood sugar & gentle daily protein",
            "avatar_emoji": "👴🏽",
            "avatar_bg": "#FEF3C7",
            "targets": {"calories": 1850, "protein_g": 72, "carbs_g": 210, "fat_g": 55, "fiber_g": 30, "sugar_g": 30, "water_ml": 2500},
            "xp": 640,
            "level": 3,
            "streak_days": 6,
            "badges": ["Voice First", "Morning Logger"],
            "prism": papa_prism,
            "analogy": "Keeping a 6-day streak is already like flipping heads 6 times straight (1 in 64 odds). Skip tonight's sweet chai and your 30-day sugar savings equals almost 2 full boxes of sugar cubes!",
            "supplements": papa_supplements,
        },
        {
            "circle_id": guardian_circle_id,
            "name": "Maa (Sunita)",
            "role_label": "Mother • 62",
            "age": 62,
            "lang_code": "ta-IN",
            "diet_type": "Vegetarian",
            "conditions": "Bone Health & Mild Iron Gap",
            "goal": "Strong bones, calcium + protein harmony",
            "avatar_emoji": "👵🏽",
            "avatar_bg": "#FCE7F3",
            "targets": {"calories": 1650, "protein_g": 62, "carbs_g": 200, "fat_g": 50, "fiber_g": 26, "sugar_g": 32, "water_ml": 2200},
            "xp": 890,
            "level": 4,
            "streak_days": 9,
            "badges": ["7-Day Flame", "Voice First", "Hydration Hero"],
            "prism": maa_prism,
            "analogy": "9 straight days of tracking is a 1-in-512 coin-flip streak—rarer than guessing the exact month AND day on a calendar in two tries!",
            "supplements": [],
        },
        {
            "circle_id": guardian_circle_id,
            "name": "Aarav",
            "role_label": "Brother • 16",
            "age": 16,
            "lang_code": "en-IN",
            "diet_type": "Eggetarian",
            "conditions": "Teen Cricket Athlete (Growth Phase)",
            "goal": "Hit 110g protein & clean energy for practice",
            "avatar_emoji": "🏏",
            "avatar_bg": "#E0F2FE",
            "targets": {"calories": 2450, "protein_g": 110, "carbs_g": 310, "fat_g": 75, "fiber_g": 32, "sugar_g": 45, "water_ml": 3200},
            "xp": 1180,
            "level": 5,
            "streak_days": 12,
            "badges": ["7-Day Flame", "Protein Pioneer", "Photo Logger", "Exact Chef"],
            "prism": aarav_prism,
            "analogy": "12 consecutive days is 1-in-4,096—roughly like flipping 12 straight heads! Your protein bricks today are building match-winning stamina.",
            "supplements": [],
        },
        # Trainer circle
        {
            "circle_id": trainer_circle_id,
            "name": "Rohan",
            "role_label": "Client • Lean Bulk",
            "age": 28,
            "lang_code": "hi-IN",
            "diet_type": "Non-Vegetarian",
            "conditions": "None (Strength Training 5x/week)",
            "goal": "Clean muscle gain — Hit the Gym",
            "avatar_emoji": "💪🏽",
            "avatar_bg": "#DCFCE7",
            "targets": {"calories": 2600, "protein_g": 145, "carbs_g": 310, "fat_g": 75, "fiber_g": 34, "sugar_g": 40, "water_ml": 3500},
            "xp": 1240,
            "level": 5,
            "streak_days": 11,
            "badges": ["Exact Chef", "Protein Pioneer", "7-Day Flame", "Sugar Smart"],
            "prism": rohan_prism,
            "analogy": "Hitting 11 straight tracked days is a 1-in-2,048 streak. Logging exact weights adds ~18% sharper macro accuracy every meal!",
            "supplements": [],
        },
        {
            "circle_id": trainer_circle_id,
            "name": "Priya",
            "role_label": "Client • 10K Prep",
            "age": 31,
            "lang_code": "kn-IN",
            "diet_type": "Eggetarian",
            "conditions": "Endurance Runner (Morning 8km)",
            "goal": "Fat loss without muscle or energy crash",
            "avatar_emoji": "🏃🏽‍♀️",
            "avatar_bg": "#FFEDD5",
            "targets": {"calories": 1750, "protein_g": 105, "carbs_g": 195, "fat_g": 52, "fiber_g": 28, "sugar_g": 30, "water_ml": 3000},
            "xp": 790,
            "level": 4,
            "streak_days": 8,
            "badges": ["7-Day Flame", "Hydration Hero"],
            "prism": priya_prism,
            "analogy": "Skipping lunch leaves a ~1,000 kcal deficit after your run—over 30 days, that pace would risk losing muscle instead of pure stamina.",
            "supplements": priya_supplements,
        },
        {
            "circle_id": trainer_circle_id,
            "name": "Kabir",
            "role_label": "Client • Metabolic Reset",
            "age": 35,
            "lang_code": "en-IN",
            "diet_type": "Vegetarian",
            "conditions": "Borderline LDL, Desk Job",
            "goal": "Swap fried snacks & double daily protein",
            "avatar_emoji": "🧑🏽‍💻",
            "avatar_bg": "#EDE9FE",
            "targets": {"calories": 2050, "protein_g": 110, "carbs_g": 230, "fat_g": 62, "fiber_g": 32, "sugar_g": 30, "water_ml": 2800},
            "xp": 480,
            "level": 2,
            "streak_days": 5,
            "badges": ["Sugar Smart"],
            "prism": kabir_prism,
            "analogy": "Just swapping 1 samosa break for roasted chana saves ~200 kcal a day—nearly 48 flights of stairs climbed every single day!",
            "supplements": [],
        },
    ]

    member_ids: dict[str, int] = {}
    for m in members_spec:
        cur.execute(
            """
            INSERT INTO members (
                circle_id, name, role_label, age, lang_code, diet_type, conditions, goal,
                avatar_emoji, avatar_bg, targets_json, xp, level, streak_days, badges_json,
                last_prism_json, last_analogy_quote, last_supplements_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                m["circle_id"],
                m["name"],
                m["role_label"],
                m["age"],
                m["lang_code"],
                m["diet_type"],
                m["conditions"],
                m["goal"],
                m["avatar_emoji"],
                m["avatar_bg"],
                json.dumps(m["targets"]),
                m["xp"],
                m["level"],
                m["streak_days"],
                json.dumps(m["badges"]),
                json.dumps(m["prism"]),
                m["analogy"],
                json.dumps(m["supplements"]),
                now_iso(),
            ),
        )
        member_ids[m["name"]] = cur.lastrowid

    # Helper to add meal
    def add_meal(
        member_name: str,
        meal_name: str,
        meal_type: str,
        items: list[dict[str, Any]],
        totals: dict[str, Any],
        precision_mode: str,
        confidence_pct: int,
        source: str,
        days_ago: int,
        hour: int,
        cheers: Optional[list[dict[str, str]]] = None,
    ) -> None:
        ts, d = iso_days_ago(days_ago, hour=hour, minute=15)
        cur.execute(
            """
            INSERT INTO meals (
                member_id, meal_name, meal_type, items_json, totals_json,
                precision_mode, confidence_pct, source, cheers_json, logged_at, log_date
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                member_ids[member_name],
                meal_name,
                meal_type,
                json.dumps(items),
                json.dumps(totals),
                precision_mode,
                confidence_pct,
                source,
                json.dumps(cheers or []),
                ts,
                d,
            ),
        )

    # ─── Today's Meals ───────────────────────────────────────────────────────
    # Papa (triggers high glycemic spike alert!)
    add_meal(
        "Papa (Rajesh)", "Poha & Masala Chai", "breakfast",
        [
            {"name": "Kanda Poha with peanuts", "quantity": "1.5 katori", "calories": 290, "protein_g": 6, "carbs_g": 48, "fat_g": 8, "fiber_g": 4, "sugar_g": 4},
            {"name": "Sweet Masala Chai", "quantity": "1 cup (1.5 tsp sugar)", "calories": 95, "protein_g": 2, "carbs_g": 14, "fat_g": 3, "fiber_g": 0, "sugar_g": 10},
        ],
        {"calories": 385, "protein_g": 8, "carbs_g": 62, "fat_g": 11, "fiber_g": 4, "sugar_g": 14, "sodium_mg": 520},
        "ballpark", 76, "voice", 0, 8,
    )
    add_meal(
        "Papa (Rajesh)", "Dal, 2 Phulkas & Bhindi Sabzi", "lunch",
        [
            {"name": "Moong Dal Tadka", "quantity": "1 katori", "calories": 165, "protein_g": 10, "carbs_g": 22, "fat_g": 4, "fiber_g": 5, "sugar_g": 2},
            {"name": "Whole wheat phulka", "quantity": "2 rotis", "calories": 210, "protein_g": 7, "carbs_g": 40, "fat_g": 2, "fiber_g": 5, "sugar_g": 1},
            {"name": "Bhindi Sabzi", "quantity": "1 katori", "calories": 120, "protein_g": 3, "carbs_g": 11, "fat_g": 7, "fiber_g": 4, "sugar_g": 2},
        ],
        {"calories": 495, "protein_g": 20, "carbs_g": 73, "fat_g": 13, "fiber_g": 14, "sugar_g": 5, "sodium_mg": 680},
        "exact", 92, "text", 0, 13,
        cheers=[{"emoji": "💚", "by": "Ananya Sharma"}],
    )
    add_meal(
        "Papa (Rajesh)", "3 Gulab Jamuns & Sweet Chai", "snack",
        [
            {"name": "Gulab Jamun", "quantity": "3 pieces in syrup", "calories": 480, "protein_g": 7, "carbs_g": 84, "fat_g": 14, "fiber_g": 1, "sugar_g": 66},
            {"name": "Sweet Chai", "quantity": "1 cup", "calories": 110, "protein_g": 2, "carbs_g": 17, "fat_g": 3, "fiber_g": 0, "sugar_g": 13},
        ],
        {"calories": 590, "protein_g": 9, "carbs_g": 101, "fat_g": 17, "fiber_g": 1, "sugar_g": 79, "sodium_mg": 160},
        "ballpark", 78, "voice", 0, 17,
    )

    # Maa
    add_meal(
        "Maa (Sunita)", "2 Idli, Sambar & Filter Coffee", "breakfast",
        [
            {"name": "Steamed Idli", "quantity": "2 pcs", "calories": 130, "protein_g": 4, "carbs_g": 27, "fat_g": 0.5, "fiber_g": 1.5, "sugar_g": 1},
            {"name": "Drumstick Sambar", "quantity": "1 bowl", "calories": 140, "protein_g": 6, "carbs_g": 19, "fat_g": 4, "fiber_g": 5, "sugar_g": 3},
            {"name": "Light-sugar Filter Coffee", "quantity": "1 cup", "calories": 85, "protein_g": 3, "carbs_g": 11, "fat_g": 3, "fiber_g": 0, "sugar_g": 7},
        ],
        {"calories": 355, "protein_g": 13, "carbs_g": 57, "fat_g": 7.5, "fiber_g": 6.5, "sugar_g": 11, "sodium_mg": 540},
        "exact", 91, "voice", 0, 8,
        cheers=[{"emoji": "🔥", "by": "Ananya Sharma"}],
    )
    add_meal(
        "Maa (Sunita)", "Curd Rice, Keerai Poriyal & Roasted Chana", "lunch",
        [
            {"name": "Curd Rice with pomegranate", "quantity": "1.5 katori", "calories": 340, "protein_g": 11, "carbs_g": 52, "fat_g": 9, "fiber_g": 3, "sugar_g": 7},
            {"name": "Keerai (Spinach) Poriyal", "quantity": "1 katori", "calories": 125, "protein_g": 5, "carbs_g": 9, "fat_g": 7, "fiber_g": 5, "sugar_g": 1},
            {"name": "Roasted Chana", "quantity": "30g", "calories": 110, "protein_g": 6, "carbs_g": 17, "fat_g": 2, "fiber_g": 4, "sugar_g": 2},
        ],
        {"calories": 575, "protein_g": 22, "carbs_g": 78, "fat_g": 18, "fiber_g": 12, "sugar_g": 10, "sodium_mg": 470},
        "ballpark", 80, "voice", 0, 13,
    )

    # Aarav
    add_meal(
        "Aarav", "4 Egg Whites + 2 Whole Eggs Toast", "breakfast",
        [
            {"name": "Boiled eggs (4 whites, 2 whole)", "quantity": "6 eggs", "calories": 212, "protein_g": 26, "carbs_g": 2, "fat_g": 10, "fiber_g": 0, "sugar_g": 1},
            {"name": "Multigrain toast + peanut butter", "quantity": "2 slices + 1 tbsp", "calories": 280, "protein_g": 11, "carbs_g": 32, "fat_g": 12, "fiber_g": 5, "sugar_g": 4},
        ],
        {"calories": 492, "protein_g": 37, "carbs_g": 34, "fat_g": 22, "fiber_g": 5, "sugar_g": 5, "sodium_mg": 410},
        "exact", 94, "photo", 0, 7,
        cheers=[{"emoji": "🔥", "by": "Ananya Sharma"}],
    )
    add_meal(
        "Aarav", "Paneer Bhurji Wrap & Banana Shake", "lunch",
        [
            {"name": "Paneer Bhurji whole wheat roll", "quantity": "150g paneer", "calories": 610, "protein_g": 35, "carbs_g": 54, "fat_g": 28, "fiber_g": 6, "sugar_g": 5},
            {"name": "Banana milk shake (no added sugar)", "quantity": "300ml", "calories": 250, "protein_g": 10, "carbs_g": 38, "fat_g": 6, "fiber_g": 3, "sugar_g": 20},
        ],
        {"calories": 860, "protein_g": 45, "carbs_g": 92, "fat_g": 34, "fiber_g": 9, "sugar_g": 25, "sodium_mg": 620},
        "exact", 91, "text", 0, 13,
    )

    # Rohan (Trainer circle)
    add_meal(
        "Rohan", "Whey Oats + Almonds", "breakfast",
        [
            {"name": "Rolled Oats", "quantity": "80g", "calories": 300, "protein_g": 10, "carbs_g": 54, "fat_g": 5, "fiber_g": 8, "sugar_g": 1},
            {"name": "Whey Isolate", "quantity": "1.5 scoops", "calories": 180, "protein_g": 38, "carbs_g": 3, "fat_g": 2, "fiber_g": 0, "sugar_g": 1},
            {"name": "Almonds & Banana", "quantity": "15g + 1 medium", "calories": 195, "protein_g": 4, "carbs_g": 29, "fat_g": 8, "fiber_g": 5, "sugar_g": 14},
        ],
        {"calories": 675, "protein_g": 52, "carbs_g": 86, "fat_g": 15, "fiber_g": 13, "sugar_g": 16, "sodium_mg": 210},
        "exact", 96, "text", 0, 8,
        cheers=[{"emoji": "💪", "by": "Coach Vikram Nair"}],
    )
    add_meal(
        "Rohan", "Grilled Chicken, Basmati Rice & Broccoli", "lunch",
        [
            {"name": "Grilled chicken breast (weighed)", "quantity": "200g", "calories": 330, "protein_g": 62, "carbs_g": 0, "fat_g": 7, "fiber_g": 0, "sugar_g": 0},
            {"name": "Steamed rice", "quantity": "220g cooked", "calories": 286, "protein_g": 6, "carbs_g": 62, "fat_g": 1, "fiber_g": 1, "sugar_g": 0},
            {"name": "Steamed broccoli + 1 tsp olive oil", "quantity": "120g", "calories": 85, "protein_g": 3, "carbs_g": 8, "fat_g": 5, "fiber_g": 4, "sugar_g": 2},
        ],
        {"calories": 701, "protein_g": 71, "carbs_g": 70, "fat_g": 13, "fiber_g": 5, "sugar_g": 2, "sodium_mg": 490},
        "exact", 95, "photo", 0, 13,
    )

    # Priya (Severe deficit after 8km morning run!)
    add_meal(
        "Priya", "Ragi Dosa & Black Coffee (Post-8km Run)", "breakfast",
        [
            {"name": "Ragi dosa (thin)", "quantity": "2 small", "calories": 220, "protein_g": 7, "carbs_g": 41, "fat_g": 3, "fiber_g": 5, "sugar_g": 1},
            {"name": "Coconut chutney", "quantity": "1 tbsp", "calories": 65, "protein_g": 1, "carbs_g": 3, "fat_g": 6, "fiber_g": 1, "sugar_g": 1},
            {"name": "Black coffee", "quantity": "1 cup", "calories": 5, "protein_g": 0, "carbs_g": 1, "fat_g": 0, "fiber_g": 0, "sugar_g": 0},
        ],
        {"calories": 290, "protein_g": 8, "carbs_g": 45, "fat_g": 9, "fiber_g": 6, "sugar_g": 2, "sodium_mg": 280},
        "ballpark", 79, "voice", 0, 8,
    )
    add_meal(
        "Priya", "Apple & 10 Almonds (Skipped Lunch)", "snack",
        [
            {"name": "Medium Apple", "quantity": "1 pc", "calories": 95, "protein_g": 0.5, "carbs_g": 25, "fat_g": 0.3, "fiber_g": 4, "sugar_g": 19},
            {"name": "Raw almonds", "quantity": "10 pcs", "calories": 70, "protein_g": 2.5, "carbs_g": 2.5, "fat_g": 6, "fiber_g": 1.5, "sugar_g": 0.5},
        ],
        {"calories": 165, "protein_g": 3, "carbs_g": 27.5, "fat_g": 6.3, "fiber_g": 5.5, "sugar_g": 19.5, "sodium_mg": 5},
        "exact", 90, "text", 0, 15,
    )

    # Kabir
    add_meal(
        "Kabir", "Aloo Paratha & Pickle", "breakfast",
        [
            {"name": "Aloo Paratha with ghee", "quantity": "2 pcs", "calories": 540, "protein_g": 11, "carbs_g": 72, "fat_g": 23, "fiber_g": 6, "sugar_g": 3},
            {"name": "Mango pickle + Curd", "quantity": "1 tbsp + 0.5 katori", "calories": 95, "protein_g": 3, "carbs_g": 6, "fat_g": 6, "fiber_g": 0, "sugar_g": 3},
        ],
        {"calories": 635, "protein_g": 14, "carbs_g": 78, "fat_g": 29, "fiber_g": 6, "sugar_g": 6, "sodium_mg": 980},
        "ballpark", 74, "voice", 0, 9,
    )
    add_meal(
        "Kabir", "Rajma Chawal (Office Canteen)", "lunch",
        [
            {"name": "Rajma masala", "quantity": "1 bowl", "calories": 240, "protein_g": 12, "carbs_g": 34, "fat_g": 6, "fiber_g": 8, "sugar_g": 4},
            {"name": "Steamed white rice", "quantity": "1.5 bowl", "calories": 310, "protein_g": 6, "carbs_g": 68, "fat_g": 1, "fiber_g": 1, "sugar_g": 0},
        ],
        {"calories": 550, "protein_g": 18, "carbs_g": 102, "fat_g": 7, "fiber_g": 9, "sugar_g": 4, "sodium_mg": 820},
        "ballpark", 73, "text", 0, 14,
    )

    # ─── 6 Days of Historical Meals for Trend Charts ─────────────────────────
    history_profiles = {
        "Papa (Rajesh)": [(1720, 62, 24), (1690, 65, 22), (1890, 58, 38), (1760, 68, 20), (1680, 64, 21), (1810, 69, 26)],
        "Maa (Sunita)": [(1580, 55, 22), (1620, 60, 19), (1540, 52, 25), (1690, 63, 18), (1610, 59, 20), (1640, 61, 19)],
        "Aarav": [(2410, 108, 34), (2520, 115, 31), (2380, 102, 36), (2490, 118, 28), (2450, 112, 30), (2550, 120, 29)],
        "Rohan": [(2580, 144, 28), (2640, 152, 24), (2520, 138, 30), (2690, 155, 25), (2590, 147, 27), (2620, 150, 22)],
        "Priya": [(1680, 96, 22), (1720, 104, 19), (1590, 88, 24), (1740, 108, 18), (1650, 95, 20), (1480, 82, 21)],
        "Kabir": [(2180, 74, 42), (2090, 82, 35), (2260, 68, 46), (1980, 89, 28), (2040, 92, 26), (2120, 84, 31)],
    }

    for name, days in history_profiles.items():
        for idx, (kcal, prot, sug) in enumerate(days, start=1):
            add_meal(
                name,
                "Daily Balanced Home Log",
                "lunch",
                [{"name": "Home-cooked Indian meals (daily summary)", "quantity": "3 meals", "calories": kcal, "protein_g": prot, "carbs_g": round(kcal * 0.48 / 4), "fat_g": round(kcal * 0.28 / 9), "fiber_g": 24, "sugar_g": sug}],
                {"calories": kcal, "protein_g": prot, "carbs_g": round(kcal * 0.48 / 4), "fat_g": round(kcal * 0.28 / 9), "fiber_g": 24, "sugar_g": sug, "sodium_mg": 1650},
                "exact" if idx % 2 == 0 else "ballpark",
                90 if idx % 2 == 0 else 77,
                "voice" if idx % 3 == 0 else "text",
                idx,
                19,
            )

    # ─── Hydration Logs (Today) ──────────────────────────────────────────────
    hydration_seed = {
        "Papa (Rajesh)": 1250,
        "Maa (Sunita)": 1500,
        "Aarav": 2250,
        "Rohan": 2750,
        "Priya": 1000,
        "Kabir": 1500,
    }
    for name, ml in hydration_seed.items():
        cur.execute(
            "INSERT INTO hydration_logs (member_id, amount_ml, log_date, created_at) VALUES (?, ?, ?, ?)",
            (member_ids[name], ml, today, now_iso()),
        )

    # ─── Pre-Populated Sarvam Prism Alerts ───────────────────────────────────
    cur.execute(
        """
        INSERT INTO alerts (
            circle_id, member_id, severity, risk_category, concern_prob, urgency_score,
            probabilities_json, summary, recommended_action, supplements_json, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
        """,
        (
            guardian_circle_id,
            member_ids["Papa (Rajesh)"],
            "high",
            "glycemic_spike",
            0.78,
            2.82,
            json.dumps(papa_prism["risk_probabilities"]),
            "Papa (Rajesh) logged 3 Gulab Jamuns + Sweet Chai — pushing today's sugar to 98g (3.3× his 30g diabetes limit) while protein is only 37g/72g.",
            "Send a warm Hindi voice check-in suggesting a 15-min gentle walk after tea, extra water, and a dal/paneer protein-rich light dinner.",
            json.dumps(papa_supplements),
            now_iso(),
        ),
    )

    cur.execute(
        """
        INSERT INTO alerts (
            circle_id, member_id, severity, risk_category, concern_prob, urgency_score,
            probabilities_json, summary, recommended_action, supplements_json, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
        """,
        (
            trainer_circle_id,
            member_ids["Priya"],
            "high",
            "calorie_deficit",
            0.69,
            2.41,
            json.dumps(priya_prism["risk_probabilities"]),
            "Priya ran 8km this morning yet has only logged 455 kcal and 11g protein by late afternoon (skipped lunch) — acute recovery deficit risk.",
            "Send a Kannada voice nudge encouraging an immediate protein + electrolyte recovery meal (whey/eggs + nimbu paani + rice bowl).",
            json.dumps(priya_supplements),
            now_iso(),
        ),
    )

    # ─── Sample Nudges & Micro-Challenges ────────────────────────────────────
    cur.execute(
        """
        INSERT INTO nudges (
            circle_id, member_id, sender_name, source_lang, target_lang,
            original_text, translated_text, audio_b64, tone, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
        """,
        (
            guardian_circle_id,
            member_ids["Maa (Sunita)"],
            "Ananya Sharma",
            "en-IN",
            "ta-IN",
            "So proud of your 9-day streak, Maa! Enjoy a warm bowl of sambar and drink one extra glass of water tonight.",
            "உங்கள் 9 நாள் தொடர்ச்சி குறித்து மிகவும் பெருமைப்படுகிறேன், அம்மா! இன்று இரவு சூடான சாம்பார் சாப்பிட்டு, ஒரு கூடுதல் டம்ளர் தண்ணீர் குடிக்கவும்.",
            "warm",
            now_iso(),
        ),
    )

    cur.execute(
        """
        INSERT INTO nudges (
            circle_id, member_id, sender_name, source_lang, target_lang,
            original_text, translated_text, audio_b64, tone, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
        """,
        (
            trainer_circle_id,
            member_ids["Rohan"],
            "Coach Vikram Nair",
            "en-IN",
            "hi-IN",
            "Textbook precision today Rohan! 95% exact logging and already at 123g protein before dinner. Keep the streak alive!",
            "आज बेहतरीन सटीकता रोहन! 95% सटीक लॉगिंग और रात के खाने से पहले ही 123 ग्राम प्रोटीन। अपनी स्ट्रीक जारी रखें!",
            "motivating",
            now_iso(),
        ),
    )

    challenges_seed = [
        (guardian_circle_id, member_ids["Papa (Rajesh)"], "Post-Dinner 15-Min Walk", "Walk gently after dinner to flatten glucose spikes.", 5, 3, 120),
        (guardian_circle_id, member_ids["Maa (Sunita)"], "Daily Calcium & Keerai Boost", "Add curd/buttermilk or leafy greens to lunch.", 4, 3, 100),
        (guardian_circle_id, member_ids["Aarav"], "110g Protein Hat-Trick", "Hit your cricket-growth protein target 3 days running.", 3, 2, 150),
        (trainer_circle_id, member_ids["Rohan"], "Exact Kitchen-Scale Week", "Log weighed exact ingredients for 5 dinners.", 5, 4, 150),
        (trainer_circle_id, member_ids["Priya"], "Never Skip Post-Run Fuel", "Log >=30g protein within 2 hrs of morning runs.", 3, 1, 130),
        (trainer_circle_id, member_ids["Kabir"], "Swap Fried Chai Snack", "Choose roasted chana or sprouts instead of samosa.", 5, 2, 110),
    ]
    for cid, mid, title, desc, target, curr, xp_rew in challenges_seed:
        cur.execute(
            """
            INSERT INTO challenges (
                circle_id, member_id, title, description, target_count, current_count, xp_reward, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)
            """,
            (cid, mid, title, desc, target, curr, xp_rew, now_iso()),
        )

    # Initial chat welcome messages for Papa and Rohan
    cur.execute(
        "INSERT INTO chat_messages (member_id, role, content, lang_code, meta_json, created_at) VALUES (?, 'assistant', ?, 'hi-IN', '{}', ?)",
        (
            member_ids["Papa (Rajesh)"],
            "नमस्ते राजेश जी! 🙏 आज आपने जो खाया वो बोलकर (Mic), लिखकर, या फ़ोटो अपलोड करके बताएं। मैं तुरंत पोषण का अनुमान लगाऊंगा और ज़रूरत हो तो बस एक आसान सवाल पूछूंगा।",
            now_iso(),
        ),
    )
    cur.execute(
        "INSERT INTO chat_messages (member_id, role, content, lang_code, meta_json, created_at) VALUES (?, 'assistant', ?, 'en-IN', '{}', ?)",
        (
            member_ids["Rohan"],
            "Hey Rohan! 💪 Tell me your next meal by voice, text (English/Hinglish), or photo. Give gram weights for ~95% exact precision (+45 XP) or log fast ballpark (+30 XP).",
            now_iso(),
        ),
    )

    conn.commit()
