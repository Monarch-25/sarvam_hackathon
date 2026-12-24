# AaharSaathi (आहार साथी) — Product Requirements Document (PRD)

**Event:** [Sarvam AI Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) (Dec 25 – Dec 30, 2026)  
**Primary Track:** **Resolution 02 — Hit the Gym** *(with high-empathy crossover into **Resolution 06 — Call Family More**)*  
**Core Promise:** A voice-first, multilingual Indian Nutrition Care & Coaching agent that connects **Family Guardians** and **Fitness Trainers** with their loved ones and clients—turning everyday home-cooked meals into actionable insights, human-scale visual analogies, immediate safety alerts, and warm voice care nudges.

---

## 1. Hackathon Scoring & Winning Strategy

The final score in the Sarvam Year-End Hackathon combines **10% Live Leaderboard** and **90% Judges' Review** (8 tracks, 8 independent winners).

### 1.1 Leaderboard Optimization (10% of Final Score — Target: 100/100 pts)

| Category | Max Pts | Verification Rule | Our Strategy |
| --- | :---: | --- | --- |
| **Sarvam Products Used** | 30 | 10 pts/product (up to 3), audited in public GitHub repo | Cleanly integrate **6 live Sarvam AI products** (2x buffer, every call logged to telemetry). |
| **Progress Stages** | 25 | Started (5) → Building (15) → Shipped (25 w/ README + working app) | Ship complete app + README with setup, architecture diagram, and live smoke tests. |
| **Build Streak** | 15 | 3 pts/day committed (up to 5 days: Dec 25–29) | Atomic milestone commits starting now; user pushes daily commits Dec 25–29. |
| **Social Shares** | 20 | 10 pts/post (up to 2 posts tagging `@SarvamAI` `@SarvamForDevs` `#SarvamYearEndHackathon`) | Checklist below for Day 2 demo clip and Day 4 final launch thread. |
| **Product Feedback** | 10 | 1x feedback form submission using Luma email | Document API DX notes encountered during build for a high-signal submission. |

### 1.2 Six Live Sarvam AI Products Integrated

| # | Sarvam Product | Endpoint & Model | Role in AaharSaathi |
| --- | --- | --- | --- |
| 1 | **Sarvam 105B** | `POST /v2/chat/completions` (`sarvam-105b-conversations`) | Conversational meal logging, progressive exact-vs-ballpark macro estimation, supplement & food-first advisor, custom vivid analogies, and overseer executive care briefs. |
| 2 | **Token Factory Vision** | `POST /v2/chat/completions` (`gemma4`, inline base64 `image_url`) | Optional meal photo upload for instant dish identification, portion guesswork, and ballpark macro breakdown. |
| 3 | **Sarvam Prism** | `POST /v2/systemone` (`sarvam-prism`) | Calibrated probabilistic safety triage (`immediate_concern` yes/no, `risk_category` distribution, `urgency` 0–4 score) triggering live Guardian/Trainer alerts. |
| 4 | **Saaras v4** | `POST /speech-to-text` (`saaras:v4`) | Multilingual & code-mixed (Hinglish + 11 Indian languages) browser voice meal logging with auto language detection. |
| 5 | **Bulbul TTS** | `POST /text-to-speech` (`bulbul:v4-flash` for `en-IN`/`hi-IN`, `bulbul:v3` across 11 Indic languages) | Warm spoken agent responses and translated Guardian/Trainer Voice Care Nudges. |
| 6 | **Mayura Translate + Text-LID** | `POST /translate` (`mayura:v1`) + `POST /text-lid` | Auto-detects member language and bridges English/Hindi overseers with regional-language family members and clients. |

### 1.3 Judges' Review Differentiators (90% of Final Score)
1. **Authentic India-First Friction Elimination:** Real Indian home cooking (dal, roti, paneer paratha, poha, idli, chai) is painful to log gram-by-gram. Users simply *speak in Hinglish/Tamil/Kannada* or *snap a photo*—zero tedious forms.
2. **Progressive Precision:** Instant ballpark macro estimate (~75% confidence) with 1 gentle optional question to unlock exact ingredient precision (~93% confidence + bonus XP).
3. **Calibrated AI Governance with Sarvam Prism:** Instead of fragile keyword heuristics or opaque LLM alerts, every logged meal runs through `sarvam-prism` and renders exact probability bars (`immediate_concern`, `risk_category`, `urgency`).
4. **Human-Scale Visual Analogies:** Makes abstract numbers visceral and motivating (e.g., *Coin-Flip Consistency Rarity Ladder*: a 10-day streak = `1 in 1,024` heads in a row; Sugar Cubes; Protein Building Bricks; Flights of Stairs; 30-Day Compounding Stack).
5. **True Human Connection Loop:** Not just a solo macro tracker—Guardians and Trainers stay genuinely close to their circle via 1-tap meal cheers, custom Micro-Challenges, and **translated Voice Care Nudges** heard in the member's mother tongue.

---

## 2. Personas & Central Oversight Model

### Persona A — Family Guardian (*"Parivaar Care Circle"*)
- **Archetype:** Ananya Sharma (34, Bengaluru), coordinating daily nutrition for her aging parents and teen brother.
- **Circle Members (Seeded):**
  - **Papa (Rajesh, 68, `hi-IN`):** Type-2 diabetes & mild hypertension; vegetarian; needs glycemic spike protection and gentle Hindi voice reminders.
  - **Maa (Sunita, 62, `ta-IN`):** Bone health & iron support; vegetarian; responds best to warm Tamil voice care nudges.
  - **Aarav (16, `en-IN`):** Teen cricketer; eggetarian; high-protein growth targets & streak competition.
- **Goals:** Catch worrying patterns early (high sugar spikes, skipped meals), understand nutrient gaps simply, suggest safe Indian food-first/supplement options, and send affectionate care nudges without nagging.

### Persona B — Fitness Trainer (*"Apex Strength & Longevity Studio"*)
- **Archetype:** Coach Vikram Nair (32), managing remote strength & metabolic clients.
- **Circle Members (Seeded):**
  - **Rohan (28, `hi-IN`):** Lean bulk (*"Hit the Gym"*); non-veg; logs exact weights (chicken/paneer/rice) for ~93% precision.
  - **Priya (31, `kn-IN`):** Fat loss & 10K prep; eggetarian; risks under-fueling post-run (active calorie-deficit alert).
  - **Kabir (35, `en-IN`):** Desk-worker metabolic reset; vegetarian; swapping fried snacks for protein-rich alternatives.
- **Goals:** Track macro adherence vs ballpark confidence, catch crash deficits or protein shortfalls via Prism, assign XP Micro-Challenges, prescribe supplement timing, and cheer milestones.

### Shared Experience — Member Check-In Studio
- Used by any family member or client (mobile-friendly, calm typography, huge mic button, zero jargon).
- Supports **Voice (Saaras v4)**, **Text (Hinglish/Indic)**, and **Meal Photo (Gemma 4 Vision)**.
- Shows daily macro rings, streak flame, XP progress, visual analogies, **Voice Care Nudges inbox** (play in native tongue via Bulbul TTS), and **Active Micro-Challenges**.

---

## 3. Functional Requirements

### FR-1: Progressive-Precision Nutrition Agent
- Accept free-form text, browser-recorded WAV audio (`saaras:v4`), or optional meal photo (`gemma4` Vision).
- Extract dish items, portion sizes, and estimated macros (`calories`, `protein_g`, `carbs_g`, `fat_g`, `fiber_g`, `sugar_g`, `sodium_mg`).
- Assign `precision_mode`: `"ballpark"` (~72–78% confidence) when details are vague, or `"exact"` (~90–95% confidence) when weights/oils/exact ingredients are given.
- If ballpark: display an instant **Draft Meal Preview Card** with 1-tap **"Log Ballpark Now (+30 XP)"** AND **1 gentle follow-up question** allowing the user to reply with exact ingredients for **+45 XP** (~93% confidence).
- Bonus `+10 XP` when logged with a photo; `+20 XP` when protein or fiber target is hit.

### FR-2: Human-Scale Visual Analogy System
Because abstract numbers like "10 standard deviations", "28g excess sugar", or "12-day streak" rarely stick emotionally, AaharSaathi renders **4 interactive SVG visualizers** plus fresh **Sarvam 105B** bespoke analogies:
1. **Coin-Flip & Rare-Event Consistency Ladder** *(interactive slider 1–60 days)*: Maps streak length `n` to `2^n` consecutive coin-flip heads and relatable real-world rarity benchmarks (1–3 days coin toss → 7 days 1-in-128 → 10 days 1-in-1,024 → 21 days 1-in-2M → 30 days 1-in-1B).
2. **Tangible Nutrient Units:** Physical **Sugar Cubes** (`4g` per cube), **Protein Building Bricks** (`10g` blocks filled vs remaining, with Indian equivalents like boiled eggs / paneer cubes / dal katoris), and **Water Glasses** (`250ml`).
3. **Physical Effort Scale:** Excess calories/sugar mapped to **flights of stairs** (`~3.5 kcal/flight`), **brisk walk minutes** (`~4.5 kcal/min`), and **cricket-pitch sprints**.
4. **30-Day Compounding Projection:** Translates today's daily calorie/protein delta into 30-day physical mass & food-stack equivalents.

### FR-3: Gamification & Motivation Engine
- Daily **Macro Target Rings** (Calories, Protein, Carbs, Fat, Fiber, Sugar limit).
- **XP & Levels:** `Level = 1 + floor(XP / 250)`.
- **Daily Streak Flames** tracked per member with rarity badge.
- **Unlockable Badges:** `Exact Chef`, `Protein Pioneer`, `7-Day Flame`, `Photo Logger`, `Voice First`, `Sugar Smart`, `Hydration Hero`.
- **Circle Leaderboard:** Ranked by XP & streak inside each Guardian/Trainer circle.
- **Micro-Challenges:** Custom goals created by Guardian/Trainer (e.g., *"No sweet chai after 5 PM for 3 days — +100 XP"*).

### FR-4: Sarvam Prism Immediate Concern Triage & Supplement Advisor
- Triggered automatically on every logged meal (and on-demand via **"Run Live Prism Check"**).
- Evaluates member profile (age, conditions, diet, targets) + daily running totals + latest meal via `POST /v2/systemone` (`sarvam-prism`).
- Questions evaluated in a single calibrated call:
  - `immediate_concern` (`noul`, 0–1 probability)
  - `risk_category` (`choice`: `glycemic_spike`, `protein_deficit`, `calorie_deficit`, `sodium_excess`, `micronutrient_gap`, `balanced`)
  - `urgency` (`score`, 0–4: `low`, `mild`, `moderate`, `high`, `critical`)
- Raises an **Immediate Concern Alert** whenever `immediate_concern >= 0.55` OR (`urgency >= 2.2` AND `risk_category != "balanced"`).
- **Supplement & Food-First Advisor:** Uses 7-day rolling averages + conditions + `sarvam-105b-conversations` to return 3–4 structured suggestions pairing **Indian food-first options** with **targeted supplements**, timing tips, and caution notes.
- **Medical Safety Disclaimer:** Prominently displayed alongside all supplement and triage outputs (*"Educational nutrition guidance only — not medical diagnosis or prescription. Consult a physician before starting supplements."*).

### FR-5: Active Engagement & Human Care Loop
- **Multilingual Voice Care Nudge:** Guardian/Trainer writes a warm message in English (or preferred language) → **Mayura Translate** converts it to the member's preferred language (`hi-IN`, `ta-IN`, `kn-IN`, etc.) → **Bulbul TTS** synthesizes a natural voice note → delivered to the member's inbox with 1-tap playback.
- **1-Tap Meal Cheers:** Overseer reacts to any logged meal (`🔥`, `💚`, `💧`, `🥗`) awarding instant `+5 XP`.
- **AI Executive Brief:** One-click circle status digest generated by **Sarvam 105B** summarizing wins, active alerts, and the #1 recommended action for today.

---

## 4. Technical Architecture

```text
Browser (Vanilla HTML5 / CSS3 / ES6 + Custom SVG + Web Audio 16kHz WAV Encoder)
   │
   ▼ HTTP JSON / Multipart
FastAPI Backend (backend/main.py)
   ├── backend/config.py           (env SARVAM_API_KEY → fallback config.md)
   ├── backend/database.py         (SQLite aaharsaathi.db + realistic 7-day dual-persona seed)
   ├── backend/nutrition_engine.py (Agent, Vision, Prism Triage, Analogies, Gamification, Supplements)
   └── backend/sarvam_client.py    (6 live Sarvam AI APIs + api_telemetry logging)
```

### 4.1 Core Data Tables (SQLite)
- `circles` — `id, name, persona_type ('guardian'|'trainer'), overseer_name, overseer_lang`
- `members` — `id, circle_id, name, role_label, age, lang_code, diet_type, conditions, goal, avatar_emoji, targets_json, xp, level, streak_days, badges_json, pending_draft_json, last_prism_json, last_analogy_quote, last_supplements_json`
- `meals` — `id, member_id, meal_name, meal_type, items_json, totals_json, precision_mode, confidence_pct, source ('voice'|'text'|'photo'), photo_thumb_b64, cheers_json, logged_at, log_date`
- `chat_messages` — `id, member_id, role ('user'|'assistant'), content, lang_code, meta_json, created_at`
- `alerts` — `id, circle_id, member_id, severity, risk_category, concern_prob, urgency_score, probabilities_json, summary, recommended_action, supplements_json, status ('active'|'acknowledged'|'resolved'), created_at`
- `nudges` — `id, circle_id, member_id, sender_name, source_lang, target_lang, original_text, translated_text, audio_b64, tone, created_at`
- `challenges` — `id, circle_id, member_id, title, target_count, current_count, xp_reward, status, created_at`
- `hydration_logs` — `id, member_id, amount_ml, log_date, created_at`
- `api_telemetry` — `id, product, endpoint, model, latency_ms, status_code, summary, created_at`

### 4.2 API Surface
- `GET /api/bootstrap` — Circles, members with today's totals, active alerts, recent nudges, challenges, telemetry count
- `GET /api/members/{member_id}` — Full member detail, 7-day history, meals, chat history, analogies, Prism snapshot, supplements, nudges, challenges
- `POST /api/members` — Add new family member or client
- `POST /api/members/{member_id}/agent/chat` — Conversational meal logging & refinement (`sarvam-105b-conversations` + `text-lid`)
- `POST /api/members/{member_id}/agent/photo` — Meal photo vision analysis (`gemma4` Vision)
- `POST /api/members/{member_id}/meals/confirm` — Commit draft or direct meal + gamification + `sarvam-prism` triage
- `POST /api/members/{member_id}/meals/{meal_id}/cheer` — React to meal (+5 XP)
- `POST /api/members/{member_id}/hydration` — Quick water log (`+250ml`)
- `POST /api/voice/transcribe` — Audio WAV → transcript (`saaras:v4`)
- `POST /api/voice/speak` — Text → base64 WAV (`bulbul:v4-flash` / `bulbul:v3`)
- `POST /api/members/{member_id}/analogies/refresh` — Fresh bespoke analogy (`sarvam-105b-conversations`)
- `POST /api/members/{member_id}/supplements/analyze` — 7-day deficit + food-first/supplement guidance (`sarvam-105b-conversations`)
- `POST /api/members/{member_id}/prism/check` — On-demand calibrated safety check (`sarvam-prism`)
- `POST /api/alerts/{alert_id}/status` — Acknowledge or resolve alert
- `POST /api/circles/{circle_id}/nudges` — Translate (`mayura:v1`) + optionally voice-synthesize (`bulbul`) Care Nudge
- `POST /api/circles/{circle_id}/challenges` — Create Micro-Challenge
- `POST /api/challenges/{challenge_id}/progress` — Increment challenge progress & claim XP
- `POST /api/circles/{circle_id}/brief` — Generate AI executive care brief (`sarvam-105b-conversations`)
- `GET /api/telemetry` — Live Sarvam API call log & latency stats

---

## 5. Non-Functional Requirements & Design Principles
- **Security:** `config.md` and `*.db` are gitignored; API key is never returned to the frontend or logged. Remote URLs are never fetched inside Vision calls (inline base64 JPEG only).
- **UI/UX Tone:** Calm, warm, human-friendly health-tech aesthetic — cream canvas (`#FAF8F5`), botanical emerald (`#0F766E`), warm terracotta (`#E07A5F`), soft amber (`#D97706`), slate ink (`#1E293B`), `Plus Jakarta Sans` + `Noto Sans` for crisp Indic script rendering.
- **Resilience:** Graceful JSON parsing fallback, automatic Bulbul v4-flash → v3 fallback, clear user-friendly inline error states, zero external JS chart library failure risk (custom crisp SVG visualizations).
- **Zero-ffmpeg Audio:** Pure Web Audio API browser recorder produces clean 16kHz 16-bit mono PCM WAV directly for `saaras:v4`.

---

## 6. 2-Minute Judge Demo Script
1. **Family Guardian View (`Sharma Parivaar`):** Point out Papa's live **Sarvam Prism Immediate Concern Alert** (`glycemic_spike` after gulab jamuns & sweet chai) with calibrated probability bars.
2. **Multilingual Voice Care Nudge:** Click **"Send Voice Care Nudge"** to Maa (`ta-IN`) or Papa (`hi-IN`) → watch **Mayura Translate** convert English to Tamil/Hindi and **Bulbul TTS** synthesize natural spoken warmth.
3. **Member Check-In Studio:** Switch to Member View → tap the **Mic** (or demo chip *"2 paneer paratha, dahi, chai"*) → see instant ballpark macro draft + 1 optional exact-ingredient question → refine or tap **Log Ballpark Now** → watch **XP, Streak Flame, and live Sarvam Prism check** update!
4. **Photo Upload (Gemma 4 Vision):** Upload any Indian meal photo → watch dish detection & macro estimate populate automatically.
5. **Visual Analogies Studio:** Drag the **Coin-Flip Consistency Rarity Slider** from 7 → 30 days (`1 in 128` → `1 in 1B`!) and inspect Sugar Cubes, Protein Bricks, and Staircase Effort.
6. **Sarvam Telemetry Drawer:** Click `⚡ 6 Sarvam APIs` in the header to show judges every live Sarvam API call, model, latency, and HTTP 200 status.

---

## 7. User Checklist to Claim 100/100 Hackathon Leaderboard Points
- [ ] Create a **public GitHub repo** and push this project (double-check `config.md` is NOT tracked!).
- [ ] Commit progress across 5 days (Dec 25–29) for full **15/15 Build Streak** points.
- [ ] Submit **"Send update"** on `sarvam.ai/year-end-hackathon` with your Luma email, public repo URL, and the 6 Sarvam products used (**30/30** product pts + **25/25** shipped pts).
- [ ] Publish 2 build-in-public posts on X/LinkedIn/Instagram tagging `@SarvamAI` `@SarvamForDevs` `#SarvamYearEndHackathon` and add both links (**20/20** social pts).
- [ ] Submit the **Product Feedback Form** with real DX feedback on `sarvam-105b-conversations` vs `sarvam-105b` reasoning tokens, `bulbul:v4-flash` vs `v3` language coverage, and `sarvam-prism` (**10/10** feedback pts).
