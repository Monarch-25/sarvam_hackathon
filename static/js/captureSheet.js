/**
 * One-Tap Capture Sheet + Progressive-Precision Card Flip (Zero Chat UI)
 * Stage "capture"  : giant mic (16kHz WAV -> Saaras v4) + Snap Meal Photo (gemma4)
 *                    + 4 quick-tap Indian meal chips + tucked 1-line text option
 * Stage "loading"  : warm spotting / listening shimmer animation
 * Stage "ballpark" : Step 1 (~75% Ballpark Card) with dishes, confidence ring,
 *                    Protein Bricks & Sugar Cubes SVGs, Bulbul audio, calm Prism pill
 * Stage "upgrade"  : Step 2 (Precision Upgrade Mini-Game) with 4 chunky tappable
 *                    pills + mini mic -> sweeps ring ~75% -> ~93% + bonus XP + confetti
 */

import { api } from "./api.js";
import { isRecording, playBase64Wav, startRecording, stopAllAudio, stopRecording } from "./audio.js";
import { celebrateXP } from "./confetti.js";
import { escapeHtml, renderConfidenceRingSVG, renderMiniVisualBadges } from "./visualizations.js";

const QUICK_CHIPS = [
  { icon: "🥞", label: "2 Idli + Sambar", meal: "2 steamed idli with 1 katori sambar and coconut chutney" },
  { icon: "🍛", label: "Dal + 2 Roti", meal: "1 katori dal tadka with 2 phulka roti and cucumber salad" },
  { icon: "🥚", label: "Paneer / Egg Toast", meal: "paneer bhurji or 2 boiled eggs with 2 whole wheat toast" },
  { icon: "☕", label: "Chai + Fruit", meal: "1 cup masala chai with mild sugar and 1 banana" },
];

const UPGRADE_PRESETS = [
  { label: "Home-cooked · little oil/ghee (1 tsp)", answer: "It was home-cooked with just 1 teaspoon of oil or ghee and no extra sugar." },
  { label: "Medium ghee/butter (1–2 tbsp)", answer: "About 1.5 tablespoons of ghee or oil was used during cooking." },
  { label: "Restaurant / rich tadka", answer: "It was restaurant-style with generous oil/butter and a slightly larger portion." },
  { label: "Exact small bowl · light salt", answer: "Standard small home katori portions with very light salt and zero added sugar." },
];

function speakLangHint(member) {
  const code = member.lang_code || "en-IN";
  const name = member.lang_name || "English";
  if (code === "en-IN") return "Speak in English, Hinglish, or any Indian language.";
  return `Speak in ${name}, Hinglish, or English.`;
}

function buildWaveformBars() {
  return Array.from({ length: 9 }, () => `<span class="waveform-bar"></span>`).join("");
}

export function openCaptureSheet(ctx, { initialMealType = null, resumeDraft = false } = {}) {
  const { state, openSheet, closeSheet, showToast, refreshMember } = ctx;
  const member = state.member;

  const sheetState = {
    stage: resumeDraft && member.pending_draft ? "ballpark" : "capture",
    draft: resumeDraft && member.pending_draft ? member.pending_draft : null,
    mealType: initialMealType || null,
    detectedLang: member.lang_code || "auto",
    lidConfidence: null,
    transcript: "",
    loadingText: "Estimating your meal…",
    loadingSub: "Warm ballpark estimate coming right up.",
    showTextFallback: false,
    micNotice: "",
    playing: false,
    sweepTargetPct: null,
  };

  function cleanup() {
    stopAllAudio();
    sheetState.playing = false;
  }

  function render() {
    const contentEl = document.getElementById("sheetContent");
    if (!contentEl) return;

    if (sheetState.stage === "loading") {
      contentEl.innerHTML = `
        <div class="sheet-head">
          <h2 id="sheetTitle" class="card-title">Almost ready…</h2>
          <button type="button" class="sheet-close-btn" data-close-sheet="true" aria-label="Close">×</button>
        </div>
        <div class="spotting-loader">
          <div style="font-size:44px;" aria-hidden="true">${sheetState.loadingIcon || "🍲"}</div>
          <h3 class="card-title">${escapeHtml(sheetState.loadingText)}</h3>
          <p class="card-subtitle">${escapeHtml(sheetState.loadingSub)}</p>
          <div class="shimmer-bar"></div>
          <div class="shimmer-bar" style="width:62%;"></div>
        </div>
      `;
      return;
    }

    if (sheetState.stage === "ballpark" && sheetState.draft) {
      const d = sheetState.draft;
      const pct = Number(sheetState.sweepTargetPct ?? d.confidence_pct ?? 75);
      const totals = d.totals || {};
      const items = d.items || [];
      const sugarHigh = Number(totals.sugar_g || 0) > Math.max(12, Number(member.targets?.sugar_g || 30) * 0.45);
      const summaryLine = `${d.meal_name}: around ${Math.round(totals.calories || 0)} calories, ${Math.round(totals.protein_g || 0)} grams protein, and ${Math.round(totals.sugar_g || 0)} grams sugar.`;

      contentEl.innerHTML = `
        <div class="sheet-head">
          <div>
            <span class="section-kicker">Step 1 · Quick Estimate</span>
            <h2 id="sheetTitle" class="card-title">Looks delicious!</h2>
          </div>
          <button type="button" class="sheet-close-btn" data-close-sheet="true" aria-label="Close">×</button>
        </div>

        <div class="precision-card">
          <div class="precision-top">
            ${renderConfidenceRingSVG(pct, 80)}
            <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;">
              <h3 class="card-title" style="font-size:18px;">${escapeHtml(d.meal_name || "Your meal")}</h3>
              <p class="card-subtitle">${Math.round(totals.calories || 0)} kcal · ${Math.round(totals.carbs_g || 0)}g carbs · ${Math.round(totals.fat_g || 0)}g fat</p>
              <button type="button" class="speak-mini-btn ${sheetState.playing ? "is-playing" : ""}" style="align-self:flex-start;margin-top:2px;" data-cap-action="speak-summary" data-text="${escapeHtml(summaryLine)}">
                🔊 <span>${sheetState.playing ? "Stop" : "Hear Summary"}</span>
              </button>
            </div>
          </div>

          ${
            d.photo_thumb_b64
              ? `<img src="data:image/jpeg;base64,${d.photo_thumb_b64}" alt="Uploaded meal photo" style="width:100%;max-height:150px;object-fit:cover;border-radius:16px;border:1.5px solid var(--border-warm);" />`
              : ""
          }

          ${renderMiniVisualBadges(totals)}

          <div class="dish-list">
            ${items
              .slice(0, 6)
              .map(
                (it) => `
                  <div class="dish-row">
                    <span>${escapeHtml(it.name || "Dish")} <span class="dish-qty">(${escapeHtml(it.quantity || "1 serving")})</span></span>
                    <span style="color:var(--leaf-ink);white-space:nowrap;">${Math.round(it.calories || 0)} kcal</span>
                  </div>`
              )
              .join("")}
          </div>

          <div style="display:flex;align-items:center;gap:8px;padding:9px 12px;border-radius:14px;background:${sugarHigh ? "var(--terra-soft)" : "var(--bg-sage-wash)"};color:${sugarHigh ? "var(--terra-ink)" : "var(--leaf-ink)"};font-size:12.5px;font-weight:800;">
            <span>${sugarHigh ? "⚠️" : "🌿"}</span>
            <span>${sugarHigh ? "Slightly sweet plate — a short walk or extra protein helps balance it." : "Calm check: looks well balanced for a quick meal log."}</span>
          </div>
        </div>

        <button type="button" class="btn btn-gold btn-block" data-cap-action="goto-upgrade">
          ✨ Boost to ~93% Precision (+15 bonus XP)
        </button>
        <button type="button" class="btn btn-primary btn-block" data-cap-action="confirm-ballpark">
          ✓ Keep ~${pct}% &amp; Log (+30 XP)
        </button>
        <button type="button" class="btn btn-ghost btn-sm btn-block" data-cap-action="discard">
          Discard &amp; Try Again
        </button>
      `;
      bindEvents();
      return;
    }

    if (sheetState.stage === "upgrade" && sheetState.draft) {
      const d = sheetState.draft;
      const question = d.follow_up_question || "How was this prepared (oil/ghee, butter, or portion size)?";
      contentEl.innerHTML = `
        <div class="sheet-head">
          <div>
            <span class="section-kicker" style="color:var(--gold-ink);">Step 2 · Precision Mini-Game</span>
            <h2 id="sheetTitle" class="card-title">Boost to ~93%?</h2>
          </div>
          <button type="button" class="sheet-close-btn" data-close-sheet="true" aria-label="Close">×</button>
        </div>

        <div class="upgrade-question-card">
          <div style="display:flex;align-items:center;gap:12px;">
            ${renderConfidenceRingSVG(sheetState.sweepTargetPct ?? d.confidence_pct ?? 75, 72)}
            <p style="font-size:15px;font-weight:800;color:var(--leaf-ink);line-height:1.35;">${escapeHtml(question)}</p>
          </div>
          <div class="upgrade-pills">
            ${UPGRADE_PRESETS.map(
              (p, i) => `
                <button type="button" class="upgrade-pill-btn" data-cap-action="pick-upgrade" data-idx="${i}">
                  <span>${escapeHtml(p.label)}</span>
                  <span style="color:var(--gold-ink);font-size:12.5px;white-space:nowrap;">→ ~93%</span>
                </button>`
            ).join("")}
          </div>
          <button type="button" class="btn btn-secondary btn-sm btn-block" data-cap-action="toggle-mini-mic" id="upgradeMicBtn">
            ${isRecording() ? "⏹ Stop & Refine" : "🎙️ Or say it in 3 seconds"}
          </button>
          <button type="button" class="tucked-toggle-btn" data-cap-action="back-ballpark">
            ← Back to quick estimate
          </button>
        </div>
      `;
      bindEvents();
      return;
    }

    // Default Stage: "capture"
    const recording = isRecording();
    const lidBadge =
      sheetState.detectedLang && sheetState.detectedLang !== "auto"
        ? `<span class="lid-pill">🌐 Detected: ${escapeHtml(sheetState.detectedLang)}</span>`
        : `<span class="lid-pill">🌐 Auto-detects 11 Indian languages</span>`;

    contentEl.innerHTML = `
      <div class="sheet-head">
        <div>
          <span class="section-kicker">${sheetState.mealType ? `Logging ${escapeHtml(sheetState.mealType)}` : "Quick 5-Second Meal Log"}</span>
          <h2 id="sheetTitle" class="card-title">What did you eat?</h2>
        </div>
        <button type="button" class="sheet-close-btn" data-close-sheet="true" aria-label="Close">×</button>
      </div>

      <div class="capture-mic-zone">
        <button type="button" id="bigMicBtn" class="big-mic-btn ${recording ? "is-recording" : ""}" data-cap-action="toggle-mic" aria-label="${recording ? "Stop recording" : "Tap to speak your meal"}">
          ${
            recording
              ? `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="3"/></svg>`
              : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 10.5a7 7 0 0 0 14 0"/><path d="M12 17.5V21"/><path d="M9 21h6"/></svg>`
          }
        </button>
        <div id="waveformBars" class="waveform-bars ${recording ? "is-recording" : ""}" aria-hidden="true">
          ${buildWaveformBars()}
        </div>
        <p style="font-family:var(--font-display);font-size:16px;font-weight:600;color:var(--leaf-ink);">
          ${recording ? "Listening… tap again when done" : "Tap to tell us your meal"}
        </p>
        <p class="card-subtitle">${escapeHtml(speakLangHint(member))}</p>
        ${lidBadge}
        ${sheetState.micNotice ? `<div style="background:var(--terra-soft);color:var(--terra-ink);border:1px solid var(--terra-border);border-radius:14px;padding:8px 11px;font-size:12.5px;font-weight:700;">${escapeHtml(sheetState.micNotice)}</div>` : ""}
      </div>

      <input id="mealPhotoInput" type="file" accept="image/*" capture="environment" class="sr-only" />
      <button type="button" class="photo-capture-btn" data-cap-action="trigger-photo">
        <span style="font-size:24px;" aria-hidden="true">📸</span>
        <span>Snap Meal Photo</span>
      </button>

      <div style="display:flex;flex-direction:column;gap:8px;">
        <span class="section-kicker">One-Tap Indian Quick Picks</span>
        <div class="quick-chip-grid">
          ${QUICK_CHIPS.map(
            (c, i) => `
              <button type="button" class="quick-chip" data-cap-action="quick-chip" data-idx="${i}">
                <span style="font-size:20px;" aria-hidden="true">${c.icon}</span>
                <span>${escapeHtml(c.label)}</span>
              </button>`
          ).join("")}
        </div>
      </div>

      ${
        sheetState.showTextFallback
          ? `<form id="dishFallbackForm" class="inline-input-row">
              <label for="dishFallbackInput" class="sr-only">Type dish name</label>
              <input id="dishFallbackInput" class="field-input" type="text" placeholder="e.g. 2 moong chilla with curd" autocomplete="off" />
              <button type="submit" class="btn btn-primary btn-sm">Go</button>
            </form>`
          : `<button type="button" class="tucked-toggle-btn" data-cap-action="show-text-fallback">Type dish name instead</button>`
      }
    `;
    bindEvents();
  }

  function animateWaveform(level, bins) {
    const bars = document.querySelectorAll("#waveformBars .waveform-bar");
    bars.forEach((bar, idx) => {
      const binVal = bins && bins.length ? bins[(idx * 2) % bins.length] / 255 : level;
      const h = Math.max(6, Math.round(6 + Math.max(level, binVal) * 22));
      bar.style.height = `${h}px`;
    });
  }

  async function processMealString(text, source = "text", langCode = "auto") {
    const mealPrefix = sheetState.mealType ? `For ${sheetState.mealType}: ` : "";
    sheetState.stage = "loading";
    sheetState.loadingIcon = source === "voice" ? "🎙️" : "🍲";
    sheetState.loadingText = source === "voice" ? "Understanding your plate…" : "Estimating your meal…";
    sheetState.loadingSub = "Building a friendly ballpark macro card.";
    render();

    try {
      const res = await api.analyzeMealText(member.id, `${mealPrefix}${text}`, {
        language_code: langCode,
        source,
      });
      if (res.detected_language) sheetState.detectedLang = res.detected_language;

      if (res.logged_result) {
        const xp = res.logged_result.gamification?.xp_gained || 30;
        await refreshMember(member.id);
        celebrateXP(xp, "Meal logged!");
        showToast(`Logged ${res.logged_result.meal.meal_name} (+${xp} XP)`, "gold");
        closeSheet();
        return;
      }

      if (res.draft_meal) {
        sheetState.draft = res.draft_meal;
        sheetState.sweepTargetPct = res.draft_meal.confidence_pct || 75;
        sheetState.stage = "ballpark";
        render();
        return;
      }

      sheetState.stage = "capture";
      sheetState.micNotice = "Try naming the dish (for example: 2 roti and dal).";
      render();
    } catch (err) {
      sheetState.stage = "capture";
      sheetState.micNotice = err.message;
      render();
      showToast(err.message, "error");
    }
  }

  async function applyPrecisionUpgrade(answerText, source = "text") {
    sheetState.stage = "loading";
    sheetState.loadingIcon = "✨";
    sheetState.loadingText = "Sharpening precision…";
    sheetState.loadingSub = "Updating your confidence ring from ~75% to ~93%.";
    render();

    try {
      const res = await api.analyzeMealText(member.id, answerText, {
        language_code: sheetState.detectedLang || "auto",
        source,
      });

      let xp = 45;
      let mealName = sheetState.draft?.meal_name || "Meal";
      if (res.logged_result) {
        xp = res.logged_result.gamification?.xp_gained || 45;
        mealName = res.logged_result.meal.meal_name;
      } else {
        // Ensure one-tap upgrade always checks off the node cleanly
        const upgraded = {
          ...(res.draft_meal || sheetState.draft),
          precision_mode: "exact",
          confidence_pct: Math.max(92, Number(res.draft_meal?.confidence_pct || 93)),
        };
        const committed = await api.confirmMeal(member.id, upgraded, source);
        xp = committed.gamification?.xp_gained || 45;
        mealName = committed.meal?.meal_name || mealName;
      }

      await refreshMember(member.id);
      celebrateXP(xp, "~93% Exact!");
      showToast(`${mealName} logged at ~93% precision (+${xp} XP)!`, "gold");
      closeSheet();
    } catch (err) {
      sheetState.stage = "ballpark";
      render();
      showToast(err.message, "error");
    }
  }

  async function handleMicToggle(isUpgrade = false) {
    if (isRecording()) {
      try {
        const wav = await stopRecording();
        sheetState.stage = "loading";
        sheetState.loadingIcon = "🎧";
        sheetState.loadingText = "Transcribing your voice…";
        sheetState.loadingSub = "Detecting language automatically.";
        render();
        const stt = await api.transcribeAudio(wav, "unknown", "transcribe");
        sheetState.detectedLang = stt.language_code || member.lang_code || "en-IN";
        const heard = (stt.transcript || "").trim();
        if (!heard) {
          sheetState.stage = isUpgrade ? "upgrade" : "capture";
          sheetState.micNotice = "Didn't catch words clearly — try speaking closer or tap a quick chip.";
          render();
          return;
        }
        if (isUpgrade) {
          await applyPrecisionUpgrade(heard, "voice");
        } else {
          await processMealString(heard, "voice", sheetState.detectedLang);
        }
      } catch (err) {
        sheetState.stage = isUpgrade ? "upgrade" : "capture";
        sheetState.micNotice = err.message;
        render();
        showToast(err.message, "error");
      }
      return;
    }

    sheetState.micNotice = "";
    try {
      await startRecording({ onLevel: animateWaveform });
      render();
    } catch (err) {
      sheetState.micNotice = err.message;
      render();
      showToast(err.message, "error");
    }
  }

  function bindEvents() {
    const contentEl = document.getElementById("sheetContent");
    if (!contentEl) return;

    contentEl.querySelectorAll("[data-cap-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const action = btn.dataset.capAction;

        if (action === "toggle-mic") {
          await handleMicToggle(false);
        } else if (action === "toggle-mini-mic") {
          await handleMicToggle(true);
        } else if (action === "trigger-photo") {
          document.getElementById("mealPhotoInput")?.click();
        } else if (action === "quick-chip") {
          const chip = QUICK_CHIPS[Number(btn.dataset.idx)];
          if (chip) await processMealString(chip.meal, "text", "en-IN");
        } else if (action === "show-text-fallback") {
          sheetState.showTextFallback = true;
          render();
          document.getElementById("dishFallbackInput")?.focus();
        } else if (action === "goto-upgrade") {
          sheetState.stage = "upgrade";
          render();
        } else if (action === "back-ballpark") {
          stopAllAudio();
          sheetState.stage = "ballpark";
          render();
        } else if (action === "pick-upgrade") {
          const preset = UPGRADE_PRESETS[Number(btn.dataset.idx)];
          if (preset) await applyPrecisionUpgrade(preset.answer, "text");
        } else if (action === "confirm-ballpark") {
          sheetState.stage = "loading";
          sheetState.loadingIcon = "✅";
          sheetState.loadingText = "Saving to today's trail…";
          sheetState.loadingSub = "Running a calm nutrition check.";
          render();
          try {
            const committed = await api.confirmMeal(member.id, sheetState.draft, sheetState.draft?.source || "text");
            const xp = committed.gamification?.xp_gained || 30;
            await refreshMember(member.id);
            celebrateXP(xp, "Trail checked!");
            showToast(`Logged ${committed.meal.meal_name} (+${xp} XP)`, "gold");
            closeSheet();
          } catch (err) {
            sheetState.stage = "ballpark";
            render();
            showToast(err.message, "error");
          }
        } else if (action === "discard") {
          try {
            await api.discardDraft(member.id);
            await refreshMember(member.id);
          } catch {}
          showToast("Draft cleared");
          closeSheet();
        } else if (action === "speak-summary") {
          if (sheetState.playing) {
            stopAllAudio();
            sheetState.playing = false;
            render();
            return;
          }
          try {
            sheetState.playing = true;
            render();
            const tts = await api.speakText(btn.dataset.text, member.lang_code || "en-IN", 1.0);
            playBase64Wav(tts.audio_b64, {
              onEnd: () => {
                sheetState.playing = false;
                render();
              },
            });
          } catch (err) {
            sheetState.playing = false;
            render();
            showToast(err.message, "error");
          }
        }
      });
    });

    const photoInput = document.getElementById("mealPhotoInput");
    if (photoInput) {
      photoInput.addEventListener("change", async () => {
        const file = photoInput.files?.[0];
        if (!file) return;
        sheetState.stage = "loading";
        sheetState.loadingIcon = "📸";
        sheetState.loadingText = "Spotting your thali…";
        sheetState.loadingSub = "Identifying dishes & estimating everyday Indian portions.";
        render();
        try {
          const res = await api.analyzeMealPhoto(member.id, file, sheetState.mealType || "", false);
          if (res.draft_meal) {
            sheetState.draft = res.draft_meal;
            sheetState.sweepTargetPct = res.draft_meal.confidence_pct || 74;
            sheetState.stage = "ballpark";
            render();
          } else {
            throw new Error("Could not spot food in this image. Try a brighter angle.");
          }
        } catch (err) {
          sheetState.stage = "capture";
          sheetState.micNotice = err.message;
          render();
          showToast(err.message, "error");
        }
      });
    }

    const form = document.getElementById("dishFallbackForm");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const val = document.getElementById("dishFallbackInput")?.value?.trim();
        if (!val) return;
        await processMealString(val, "text", "auto");
      });
    }
  }

  openSheet({ onClose: cleanup });
  render();
}
