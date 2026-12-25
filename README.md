# AaharSaathi (आहार साथी)

> **Voice-first, multilingual Indian Nutrition Care & Coaching app** uniting **Family Guardians** and **Fitness Trainers** with their loved ones and clients—built for the **[Sarvam AI Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon)** (Dec 25–30, 2026).

![Track](https://img.shields.io/badge/Track-Hit%20the%20Gym%20%2B%20Call%20Family%20More-549632?style=flat-square)
![Sarvam AI](https://img.shields.io/badge/Sarvam%20AI-6%20Live%20Products-F59E0B?style=flat-square)
![Languages](https://img.shields.io/badge/Languages-10%20Indian%20%2B%20English-2B8EA8?style=flat-square)
![Stack](https://img.shields.io/badge/Stack-FastAPI%20%2B%20Vanilla%20ES6%20(Zero--Build)-244614?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-DFDFCC?style=flat-square)

---

## Why AaharSaathi

Logging Indian home-cooked meals gram-by-gram fails most families and gym-goers. **AaharSaathi** replaces cold calorie spreadsheets and chat boxes with a warm, playful, **3-tab habit loop** (`Today` · `Insights` · `Circle`) powered end-to-end by **6 live Sarvam AI products**:

- **Zero-Chat One-Tap Capture:** Speak naturally in 10 Indian languages or Hinglish (16kHz WAV → **Saaras**), snap a plate photo (**Token Factory Vision** `gemma4`), or tap a quick Indian meal chip.
- **Progressive-Precision Card Flip:** Get an instant **~75% ballpark card** with Protein Bricks & Sugar Cubes, plus **one playful optional mini-game question** to sweep precision to **~93%** for bonus XP and confetti.
- **Calibrated Risk Triage (`Sarvam Prism`):** Every meal runs through `POST /v2/systemone` returning calibrated probability gauges for immediate concern risk, urgency score (0–4), and risk category distribution—never brittle keyword hacks.
- **Human-Scale Visual Analogies:** Abstract numbers become visceral pictures—an interactive **Coin-Flip Streak Ladder** (`1–60 days`, e.g., `12d = 1 in 4,096`, `30d = 1 in 1,073,741,824`), **Protein Building Bricks (10g)** with Indian swaps (*eggs / paneer / dal*), **Sugar Cubes (4g)**, **Water Glasses**, **Staircase Effort Scale**, and **30-Day Compounding Lens**.
- **True Care Connection Loop:** Guardians and Trainers send **cross-language Voice Care Nudges** (English → any of 10 Indian languages via **Mayura** + spoken warmth via **Bulbul**), 1-tap **Meal Cheers (+5 XP)**, and **Micro-Challenges**.
- **Food-First & Supplement Guidance:** Rolling 7-day analysis pairs everyday Indian food options with targeted supplements, timing tips, safety cautions, and a calm educational disclaimer.

---

## Screenshots

| Today — Winding Meal Trail | One-Tap Voice & Photo Capture | Human-Scale Insights |
| :---: | :---: | :---: |
| <img src="docs/screenshots/today-trail.png" width="240" alt="Today tab with winding meal trail, mascot, care circle strip, and bottom navigation" /> | <img src="docs/screenshots/capture-sheet.png" width="240" alt="One-tap capture sheet with giant microphone button, meal photo button, and quick-pick Indian meal chips" /> | <img src="docs/screenshots/insights-analogies.png" width="240" alt="Insights tab with interactive 30-day coin-flip streak ladder showing 1 in 1,073,741,824 odds" /> |

| Sarvam Prism Risk Gauges | Voice Care Nudge (Mayura + Bulbul) | Desktop Centered Shell |
| :---: | :---: | :---: |
| <img src="docs/screenshots/circle-prism.png" width="240" alt="Guardian and Trainer view showing live Sarvam Prism calibrated probability bars" /> | <img src="docs/screenshots/circle-overseer.png" width="240" alt="Cross-language Voice Care Nudge composer with live Hindi Mayura translation preview" /> | <img src="docs/screenshots/desktop-shell.png" width="320" alt="Desktop centered 440px mobile-first shell on warm cream backdrop" /> |

---

## 6 Live Sarvam AI Products Integrated

| # | Sarvam Product | Model & Endpoint | Code Reference | Role in AaharSaathi |
| :-: | --- | --- | --- | --- |
| 1 | **Sarvam 105B** | `sarvam-105b-conversations` (`POST /v2/chat/completions`) | [`backend/sarvam_client.py`](backend/sarvam_client.py) · [`backend/nutrition_engine.py`](backend/nutrition_engine.py) | Ballpark/exact macro extraction, 3–4 structured supplement items, personal analogies, AI Care Brief |
| 2 | **Token Factory** | `gemma4` Vision (`POST /v2/chat/completions`, inline base64 JPEG) | [`backend/sarvam_client.py`](backend/sarvam_client.py) | Meal photo dish identification & ballpark macro estimation |
| 3 | **Sarvam Prism** | `sarvam-prism` (`POST /v2/systemone`) | [`backend/sarvam_client.py`](backend/sarvam_client.py) · [`backend/nutrition_engine.py`](backend/nutrition_engine.py) | Calibrated probabilistic safety triage (`noul`, `choice`, `score` 0–4) & deduplicated care alerts |
| 4 | **Saaras** | `saaras:v4` (`POST /speech-to-text`) | [`backend/sarvam_client.py`](backend/sarvam_client.py) · [`static/js/audio.js`](static/js/audio.js) | Multilingual & Hinglish voice logging from pure Web Audio 16kHz PCM WAV |
| 5 | **Bulbul** | `bulbul:v4-flash` (`en-IN`/`hi-IN`) & `bulbul:v3` (all Indic langs) (`POST /text-to-speech`) | [`backend/sarvam_client.py`](backend/sarvam_client.py) | Spoken Saathi companion replies, meal summaries & Voice Care Nudges |
| 6 | **Mayura / Sarvam Translate** | `mayura:v1` (`POST /translate`) + `POST /text-lid` | [`backend/sarvam_client.py`](backend/sarvam_client.py) · [`backend/main.py`](backend/main.py) | Auto language detection & cross-language care bridge with live preview |

Every live Sarvam call is logged to SQLite (`api_telemetry`) with model, endpoint, latency, and HTTP status—inspectable inside the app via **`Powered by Sarvam AI · 6 live models`** at the bottom of `Today`.

---

## 10 Indian Languages (+ English) Supported

Switch the **active member language** inside the profile switcher (`PATCH /api/members/{id}/language`) or pick any target language directly inside the **Voice Care Nudge Composer** (`POST /api/translate` + `POST /api/circles/{id}/nudges`). All 10 Indian languages are verified live via Mayura with dedicated `Noto Sans` Indic webfonts:

| Language | Code | Script Font | STT (`Saaras v4`) | Translate (`Mayura v1`) | TTS (`Bulbul`) |
| --- | :---: | --- | :---: | :---: | :---: |
| Hindi | `hi-IN` | Noto Sans Devanagari | ✓ | ✓ | `bulbul:v4-flash` |
| Tamil | `ta-IN` | Noto Sans Tamil | ✓ | ✓ | `bulbul:v3` |
| Telugu | `te-IN` | Noto Sans Telugu | ✓ | ✓ | `bulbul:v3` |
| Kannada | `kn-IN` | Noto Sans Kannada | ✓ | ✓ | `bulbul:v3` |
| Malayalam | `ml-IN` | Noto Sans Malayalam | ✓ | ✓ | `bulbul:v3` |
| Marathi | `mr-IN` | Noto Sans Devanagari | ✓ | ✓ | `bulbul:v3` |
| Bengali | `bn-IN` | Noto Sans Bengali | ✓ | ✓ | `bulbul:v3` |
| Gujarati | `gu-IN` | Noto Sans Gujarati | ✓ | ✓ | `bulbul:v3` |
| Punjabi | `pa-IN` | Noto Sans Gurmukhi | ✓ | ✓ | `bulbul:v3` |
| Odia | `od-IN` | Noto Sans Oriya | ✓ | ✓ | `bulbul:v3` |
| English (IN) | `en-IN` | Fredoka / Nunito | ✓ | ✓ | `bulbul:v4-flash` |

---

## Architecture

```mermaid
flowchart LR
    U[Browser App<br/>Zero-Build HTML5 / CSS3 / ES6<br/>Inline SVG • Web Audio 16kHz WAV] -->|REST JSON / Multipart| API[FastAPI Server<br/>backend/main.py]
    API --> DB[(SQLite<br/>aaharsaathi.db)]
    API --> ENG[Nutrition Engine<br/>Progressive Precision • Prism<br/>Analogies • XP • Supplements]
    ENG --> S1[Sarvam 105B<br/>/v2/chat/completions]
    ENG --> S2[Token Factory Vision<br/>gemma4]
    ENG --> S3[Sarvam Prism<br/>/v2/systemone]
    API --> S4[Saaras v4<br/>/speech-to-text]
    API --> S5[Bulbul TTS<br/>/text-to-speech]
    ENG --> S6[Mayura & Text-LID<br/>/translate & /text-lid]
```

**Zero build step:** no Node, React, Vite, or ffmpeg required to run the app.

---

## 30-Second Local Quickstart

```bash
# 1. Clone the repository
git clone https://github.com/Monarch-25/sarvam_hackathon.git
cd sarvam_hackathon

# 2. Install Python dependencies
pip install -r requirements.txt

# 3. Configure your Sarvam API key (never committed; gitignored)
cp config.example.md config.md
# Edit config.md -> sarvam_api = sk_...
# (Alternatively: export SARVAM_API_KEY=sk_...)

# 4. Run the server
python3 run.py
```

Open **`http://127.0.0.1:8000`** in your browser. SQLite (`aaharsaathi.db`) seeds automatically with **2 demo circles** (*Sharma Parivaar Care Circle* & *Apex Strength & Longevity Studio*) and **6 multilingual members**.

### Run the Live 6-API E2E Verification Suite

With the server running in another terminal:

```bash
python3 tests/test_api.py
```

Checks all 6 Sarvam AI products live (`Sarvam 105B`, `Token Factory Vision`, `Sarvam Prism`, `Saaras v4`, `Bulbul TTS`, `Mayura & Text-LID`) and verifies HTTP 200 entries in `/api/telemetry`.

---

## Cloud Deployment (Render / Docker)

### Option A — Render (Blueprint)
1. Fork or connect `https://github.com/Monarch-25/sarvam_hackathon` on Render.
2. Render auto-detects [`render.yaml`](render.yaml) (`buildCommand: pip install -r requirements.txt`, `startCommand: python3 run.py`, `healthCheckPath: /api/health`).
3. Set the **`SARVAM_API_KEY`** environment variable in Render and deploy.

### Option B — Docker
```bash
docker build -t aaharsaathi .
docker run -p 8000:8000 -e SARVAM_API_KEY=sk_... aaharsaathi
```

---

## 2-Minute Judge Demo Script

1. **`Today` Tab (Meal Trail):** Check the streak + Coin-Flip rarity pill (`12d · 1 in 4,096`), Care Circle avatar strip, **Saathi mascot** with **Bulbul** audio playback, and the winding Meal Trail.
2. **One-Tap Capture Sheet + Card Flip:** Tap the center **Mic/Camera FAB** → speak in Hinglish/Hindi (`Saaras v4`), snap a plate photo (`gemma4`), or tap **`2 Idli + Sambar`** → inspect **Step 1 (~75% ballpark card)** with Protein Bricks & Sugar Cubes → tap **`Boost to ~93% Precision`** for **Step 2** and earn bonus XP + confetti.
3. **`Insights` Tab (Visual Analogies):** Drag the **Coin-Flip Streak Ladder** from `12d` to `30d` (`1 in 1,073,741,824`), tap **Paneer / Dal** protein swaps, log **+1 Glass of Water**, and review the **4 food-first & supplement items** + medical disclaimer.
4. **`Circle` Tab → `Guardian / Trainer View`:** Switch between *Sharma Parivaar* and *Apex Studio*, inspect **Papa**'s live **Sarvam Prism** `glycemic_spike` gauge bars, generate the **3-chip AI Care Brief**, choose any of **10 Indian languages** in the Voice Care Nudge Composer, click **`🌐 Translate`** (**Mayura**), preview voice (**Bulbul**), and send directly to the member's `Today` avatar strip.
5. **Live Judge Telemetry:** Tap **`Powered by Sarvam AI · 6 live models`** at the bottom of `Today` to inspect real HTTP 200 API counts and average latencies.

---

## Medical Safety Disclaimer

AaharSaathi provides **educational nutrition coaching only**—not medical diagnosis, treatment, or prescription. Supplement and risk guidance should always be reviewed with a qualified healthcare professional, especially for diabetes, blood pressure, or kidney conditions.

## License

Released under the [MIT License](LICENSE).
