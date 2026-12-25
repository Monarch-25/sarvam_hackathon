# AaharSaathi (आहार साथी)

> **Voice-first, multilingual Indian Nutrition Care & Coaching agent** uniting **Family Guardians** and **Fitness Trainers** with their loved ones and clients—built for the **[Sarvam AI Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon)** (Dec 25–30, 2026).

**Main Track:** Resolution 02 — **Hit the Gym** *(with high-empathy crossover into Resolution 06 — **Call Family More**)*

---

## Why AaharSaathi Wins

Logging Indian home-cooked meals gram-by-gram fails most families and gym-goers. **AaharSaathi** replaces cold calorie spreadsheets with a warm, human-connected care loop powered by **6 live Sarvam AI products**:

1. **Progressive-Precision Voice, Text & Photo Logging** — Speak in Hindi, Hinglish, Tamil, Kannada (11 Indic languages + English) or snap a meal photo. Get an instant ballpark estimate (~75% confidence), with **1 gentle optional follow-up** to unlock exact-ingredient precision (~93% confidence + bonus XP).
2. **Calibrated Immediate-Concern Triage (`Sarvam Prism`)** — Every meal runs through `POST /v2/systemone` (`sarvam-prism`) returning calibrated probabilities for `immediate_concern` (`noul`), `risk_category` (`choice`), and `urgency` (`score` 0–4). Guardians and trainers see live probability bars and actionable alerts—never brittle keyword hacks.
3. **Human-Scale Visual Analogies** — Numbers like "12-day streak" or "40g excess sugar" don't stick emotionally. Interactive SVG visualizers turn them into:
   - **Coin-Flip Consistency Rarity Ladder** (interactive slider 1–60 days: e.g., 12d ≈ `1 in 4,096` straight heads; 30d ≈ `1 in 1,073,741,824`!)
   - **Sugar Cubes (4g)**, **Protein Building Bricks (10g)** with Indian swaps (eggs/paneer/dal), and **Water Glasses**
   - **Staircase Effort Scale** & **30-Day Compounding Lens**
4. **True Human Connection Loop** — Overseers send **translated Voice Care Nudges** (English → Hindi/Tamil/Kannada via **Mayura** + spoken audio via **Bulbul**), 1-tap **meal cheers (+5 XP)**, and gamified **Micro-Challenges**.
5. **Food-First & Supplement Guidance** — 7-day rolling intake analysis pairs everyday Indian food options with targeted supplements and safety cautions (with clear educational medical disclaimer).

---

## 6 Live Sarvam AI Products Integrated

| # | Sarvam Product | Model / Endpoint | Exact Code Location | Role |
| --- | --- | --- | --- | --- |
| 1 | **Sarvam 105B** | `sarvam-105b-conversations` (`POST /v2/chat/completions`) | [`backend/sarvam_client.py`](backend/sarvam_client.py) | Meal agent, macro estimation, supplements, analogies, AI care brief |
| 2 | **Token Factory Vision** | `gemma4` (`POST /v2/chat/completions`, inline base64 JPEG) | [`backend/sarvam_client.py`](backend/sarvam_client.py) | Meal photo dish identification & ballpark macros |
| 3 | **Sarvam Prism** | `sarvam-prism` (`POST /v2/systemone`) | [`backend/sarvam_client.py`](backend/sarvam_client.py) | Calibrated probabilistic risk triage & immediate alerts |
| 4 | **Saaras v4** | `saaras:v4` (`POST /speech-to-text`) | [`backend/sarvam_client.py`](backend/sarvam_client.py) | Multilingual & code-mixed browser voice logging |
| 5 | **Bulbul TTS** | `bulbul:v4-flash` (`en-IN`/`hi-IN`) + `bulbul:v3` (11 Indic langs) (`POST /text-to-speech`) | [`backend/sarvam_client.py`](backend/sarvam_client.py) | Spoken agent replies & Guardian/Trainer voice nudges |
| 6 | **Mayura & Text-LID** | `mayura:v1` (`POST /translate`) + `POST /text-lid` | [`backend/sarvam_client.py`](backend/sarvam_client.py) | Auto language detection & cross-language care bridge |

---

## Architecture

```mermaid
flowchart LR
    U[Browser UI<br/>HTML5 / CSS / ES6 + SVG<br/>Web Audio 16kHz WAV] -->|REST JSON / Multipart| API[FastAPI Backend<br/>backend/main.py]
    API --> DB[(SQLite<br/>aaharsaathi.db)]
    API --> ENG[Nutrition Engine<br/>Agent • Prism • Analogies • XP]
    ENG --> S1[Sarvam 105B<br/>/v2/chat/completions]
    ENG --> S2[Token Factory Vision<br/>gemma4]
    ENG --> S3[Sarvam Prism<br/>/v2/systemone]
    API --> S4[Saaras v4<br/>/speech-to-text]
    API --> S5[Bulbul TTS<br/>/text-to-speech]
    ENG --> S6[Mayura & Text-LID<br/>/translate & /text-lid]
```

---

## Quickstart

### 1. Clone & Install
```bash
git clone <your-public-repo-url>
cd sarvam_hackathon
pip install -r requirements.txt
```

### 2. Configure Your Sarvam API Key
```bash
cp config.example.md config.md
# Edit config.md and add your real key:
# sarvam_api = sk_...
```
*(Or export `SARVAM_API_KEY=sk_...` in your environment. `config.md` and `*.db` are gitignored so keys are never leaked.)*

### 3. Build Frontend (React + Vite + Tailwind v4 + shadcn/ui) & Run
```bash
cd frontend && npm install && npm run build && cd ..
python3 run.py
```
Open **`http://127.0.0.1:8000`** in your browser.

### 4. Run the Live 6-API Smoke Test
With the server running in another terminal:
```bash
python3 tests/test_api.py
```

---

## 2-Minute Demo Walkthrough

1. **Family Guardian (`Sharma Parivaar Care Circle`)**: Review **Papa (Rajesh)**'s live **Sarvam Prism** `glycemic_spike` alert after 3 gulab jamuns & sweet chai.
2. **Send a Multilingual Voice Nudge**: Click **Send Voice Nudge** → write in English → **Mayura** translates to Hindi/Tamil/Kannada → **Bulbul** synthesizes natural speech!
3. **Member Check-In Studio**: Switch to **Member Check-In** → tap the **🎤 Mic** (or click the Hinglish demo chip) → see instant ballpark draft + optional ingredient follow-up → confirm to earn XP & trigger live Prism triage.
4. **Photo Logging**: Click **📸 Photo** → upload any Indian meal image → **Gemma 4 Vision** extracts items & macros.
5. **Visual Analogies Studio**: Drag the **Coin-Flip Rarity Slider** from 7 → 30 days and inspect Sugar Cubes, Protein Bricks, and Staircase Effort.
6. **Live Sarvam Telemetry**: Click **`⚡ 6 Sarvam APIs`** in the header to verify every real HTTP 200 API call & latency.

---

## Hackathon Leaderboard Checklist (100/100 Target)
- [x] **30/30 Sarvam Products Used**: 6 live products implemented & verified (`tests/test_api.py`).
- [x] **25/25 Progress Stage (`Shipped`)**: Working app + complete PRD + README + setup instructions.
- [ ] **15/15 Build Streak**: Push this repo publicly (confirm `config.md` is NOT tracked!) and make daily commits Dec 25–29.
- [ ] **20/20 Social Shares**: Post 2 build updates on X/LinkedIn/Instagram tagging `@SarvamAI` `@SarvamForDevs` `#SarvamYearEndHackathon` and submit links on the hackathon portal.
- [ ] **10/10 Product Feedback**: Share real API DX notes (`sarvam-105b-conversations` vs `sarvam-105b` reasoning tokens, `bulbul:v4-flash` vs `v3` language routing, and `sarvam-prism` ergonomics).

---

*Note: Nutrition estimates and supplement guidance are for educational coaching only and do not constitute medical diagnosis or prescription.*
