/**
 * AaharSaathi (आहार साथी) — Flow-First Vanilla ES6 App Controller
 * Strictly 3 bottom tabs (Today, Insights, Circle) + elevated Capture FAB.
 * Zero chat UI. Guaranteed audio/mic cleanup on tab switch and sheet close.
 */

import { api } from "./api.js";
import { isRecording, playBase64Wav, startRecording, stopAllAudio, stopRecording } from "./audio.js";
import { openCaptureSheet } from "./captureSheet.js";
import { CHALLENGE_PRESETS, renderCircleView } from "./circleView.js";
import { celebrateXP } from "./confetti.js";
import { renderInsightsView } from "./insightsView.js";
import { renderTodayView } from "./todayView.js";
import { escapeHtml, getRarityComparisonForDays, renderCoinFlipCoinsSVG, renderConfidenceRingSVG, renderMiniVisualBadges } from "./visualizations.js";

const state = {
  tab: "today",
  circleMode: "member",
  circles: [],
  members: [],
  activeAlerts: [],
  member: null,
  languages: {},
  sarvamKeyConfigured: true,
  telemetrySummary: null,
  overseerCircleId: null,
  proteinSwap: "eggs",
  coinSliderDays: null,
  playingId: null,
  claimedNudgeIds: new Set(),
  claimedChestKey: null,
  circleBriefs: {},
  loadingSupplements: false,
  checkingPrism: false,
  loadingBrief: false,
  nudgeRecording: false,
  nudgeComposer: { text: "", translated: "", targetLang: null, translating: false, sending: false },
};

let currentSheetOnClose = null;
let lastFocusedBeforeSheet = null;

function showToast(message, variant = "default") {
  const host = document.getElementById("toastHost");
  if (!host) return;
  const el = document.createElement("div");
  el.className = `toast ${variant === "error" ? "is-error" : variant === "gold" ? "is-gold" : ""}`;
  el.textContent = message;
  host.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

function updateNavUI() {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    const active = btn.dataset.tab === state.tab;
    btn.classList.toggle("is-active", active);
    if (active) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
  const dot = document.getElementById("circleAlertDot");
  if (dot) {
    dot.hidden = !(state.activeAlerts || []).length;
  }
}

function openSheet({ onClose = null } = {}) {
  stopAllAudio();
  state.playingId = null;
  lastFocusedBeforeSheet = document.activeElement;
  currentSheetOnClose = onClose;

  const overlay = document.getElementById("sheetOverlay");
  const nav = document.getElementById("bottomNav");
  if (overlay) {
    overlay.hidden = false;
    overlay.setAttribute("aria-hidden", "false");
  }
  if (nav) nav.classList.add("is-hidden");
}

function closeSheet() {
  stopAllAudio();
  state.playingId = null;
  if (typeof currentSheetOnClose === "function") {
    const cb = currentSheetOnClose;
    currentSheetOnClose = null;
    cb();
  }
  const overlay = document.getElementById("sheetOverlay");
  const content = document.getElementById("sheetContent");
  const nav = document.getElementById("bottomNav");
  if (overlay) {
    overlay.hidden = true;
    overlay.setAttribute("aria-hidden", "true");
  }
  if (content) content.innerHTML = "";
  if (nav) nav.classList.remove("is-hidden");
  if (lastFocusedBeforeSheet && typeof lastFocusedBeforeSheet.focus === "function") {
    try { lastFocusedBeforeSheet.focus(); } catch {}
  }
}

async function refreshMember(memberId = state.member?.id) {
  if (!memberId) return;
  const [boot, detail] = await Promise.all([api.bootstrap(), api.getMember(memberId)]);
  state.circles = boot.circles || [];
  state.members = boot.members || [];
  state.activeAlerts = boot.active_alerts || [];
  state.languages = boot.languages || state.languages;
  if (typeof boot.sarvam_key_configured === "boolean") state.sarvamKeyConfigured = boot.sarvam_key_configured;
  state.telemetrySummary = boot.telemetry_summary || state.telemetrySummary;
  state.member = detail;
  if (!state.overseerCircleId) state.overseerCircleId = detail.circle_id;
  updateNavUI();
  renderScreen();
}

async function switchMember(memberId) {
  stopAllAudio();
  state.playingId = null;
  state.coinSliderDays = null;
  state.nudgeComposer = { text: "", translated: "", targetLang: null, translating: false, sending: false };
  try {
    const detail = await api.getMember(memberId);
    state.member = detail;
    state.overseerCircleId = detail.circle_id;
    renderScreen();
  } catch (err) {
    showToast(err.message, "error");
  }
}

function switchTab(tab) {
  if (state.tab === tab) return;
  stopAllAudio();
  state.playingId = null;
  state.nudgeRecording = false;
  state.tab = tab;
  updateNavUI();
  renderScreen();
  const root = document.getElementById("screenRoot");
  if (root) root.scrollTop = 0;
  window.scrollTo({ top: 0 });
}

function renderScreen() {
  const root = document.getElementById("screenRoot");
  if (!root || !state.member) return;

  if (state.tab === "today") {
    root.innerHTML = renderTodayView(state);
    bindTodayEvents(root);
  } else if (state.tab === "insights") {
    root.innerHTML = renderInsightsView(state);
    bindInsightsEvents(root);
  } else {
    root.innerHTML = renderCircleView(state);
    bindCircleEvents(root);
  }
}

/* ─── Secondary Sheets ─────────────────────────────────────────────────────── */

function openMemberSwitcherSheet() {
  openSheet();
  const content = document.getElementById("sheetContent");
  const langOptions = Object.entries(state.languages || {})
    .map(
      ([code, meta]) =>
        `<option value="${escapeHtml(code)}" ${code === state.member.lang_code ? "selected" : ""}>${escapeHtml(meta.name)} (${escapeHtml(meta.native || code)})</option>`
    )
    .join("");
  content.innerHTML = `
    <div class="sheet-head">
      <div>
        <span class="section-kicker">Switch Profile</span>
        <h2 id="sheetTitle" class="card-title">Who is logging?</h2>
      </div>
      <button type="button" class="sheet-close-btn" data-close-sheet="true" aria-label="Close">×</button>
    </div>
    <div class="card card-sage" style="padding:12px;gap:8px;">
      <label for="activeMemberLangSelect" class="section-kicker">Active Member Language (10 Indian Languages + English)</label>
      <select id="activeMemberLangSelect" class="field-select" style="min-height:44px;">
        ${langOptions}
      </select>
    </div>
    ${state.circles
      .map((c) => {
        const list = state.members.filter((m) => m.circle_id === c.id);
        return `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <span class="section-kicker">${c.persona_type === "trainer" ? "🏋️" : "🏠"} ${escapeHtml(c.name)}</span>
            ${list
              .map(
                (m) => `
                  <button type="button" class="switcher-row ${m.id === state.member.id ? "is-active" : ""}" data-pick-member="${m.id}">
                    <span class="member-chip-emoji" style="width:42px;height:42px;font-size:22px;background:${escapeHtml(m.avatar_bg || "#E8F1DC")};">${escapeHtml(m.avatar_emoji || "🙂")}</span>
                    <div style="flex:1;min-width:0;">
                      <div style="font-family:var(--font-display);font-weight:600;color:var(--leaf-ink);font-size:15px;">${escapeHtml(m.name)}</div>
                      <div style="font-size:12px;color:var(--ink-muted);font-weight:700;">${escapeHtml(m.lang_name)} · 🔥 ${m.streak_days}d · ⭐ ${m.xp} XP</div>
                    </div>
                    ${m.id === state.member.id ? `<span class="trail-status-badge">Active</span>` : ""}
                  </button>`
              )
              .join("")}
          </div>`;
      })
      .join("")}
  `;
  document.getElementById("activeMemberLangSelect")?.addEventListener("change", async (e) => {
    const code = e.target.value;
    try {
      await api.updateMemberLanguage(state.member.id, code);
      await refreshMember(state.member.id);
      const label = state.languages?.[code]?.name || code;
      showToast(`Language updated to ${label}`, "gold");
      closeSheet();
    } catch (err) {
      showToast(err.message, "error");
    }
  });
  content.querySelectorAll("[data-pick-member]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      closeSheet();
      await switchMember(Number(btn.dataset.pickMember));
    });
  });
}

function openMealDetailSheet(mealId) {
  const meal = (state.member.today_meals || []).find((m) => m.id === mealId);
  if (!meal) return;
  openSheet();
  const content = document.getElementById("sheetContent");
  const totals = meal.totals || {};
  const cheers = meal.cheers || [];
  content.innerHTML = `
    <div class="sheet-head">
      <div>
        <span class="section-kicker">${escapeHtml(meal.meal_type || "Meal")} · Checked Off</span>
        <h2 id="sheetTitle" class="card-title">${escapeHtml(meal.meal_name)}</h2>
      </div>
      <button type="button" class="sheet-close-btn" data-close-sheet="true" aria-label="Close">×</button>
    </div>
    <div class="precision-card">
      <div class="precision-top">
        ${renderConfidenceRingSVG(meal.confidence_pct || 75, 76)}
        <div>
          <div style="font-family:var(--font-display);font-size:20px;font-weight:700;color:var(--leaf-ink);">${Math.round(totals.calories || 0)} kcal</div>
          <p class="card-subtitle">${Math.round(totals.carbs_g || 0)}g carbs · ${Math.round(totals.fat_g || 0)}g fat · ${Math.round(totals.fiber_g || 0)}g fiber</p>
        </div>
      </div>
      ${meal.photo_thumb_b64 ? `<img src="data:image/jpeg;base64,${meal.photo_thumb_b64}" alt="Meal thumbnail" style="width:100%;max-height:150px;object-fit:cover;border-radius:16px;" />` : ""}
      ${renderMiniVisualBadges(totals)}
      <div class="dish-list">
        ${(meal.items || [])
          .map(
            (i) => `<div class="dish-row"><span>${escapeHtml(i.name)} <span class="dish-qty">(${escapeHtml(i.quantity || "")})</span></span><span>${Math.round(i.calories || 0)} kcal</span></div>`
          )
          .join("")}
      </div>
      ${
        cheers.length
          ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">${cheers.map((c) => `<span class="trail-status-badge">${escapeHtml(c.emoji)} ${escapeHtml(c.by)}</span>`).join("")}</div>`
          : ""
      }
    </div>
    <button type="button" class="btn btn-primary btn-block" data-close-sheet="true">Done</button>
  `;
}

async function openNudgePlayerSheet(nudgeId) {
  const nudge = (state.member.nudges || []).find((n) => n.id === nudgeId);
  if (!nudge) return;
  let showOriginal = false;
  let playing = false;
  const alreadyClaimed = state.claimedNudgeIds.has(nudge.id);

  openSheet({
    onClose: () => {
      stopAllAudio();
    },
  });

  if (!alreadyClaimed) {
    state.claimedNudgeIds.add(nudge.id);
    try {
      await api.grantReward(state.member.id, "nudge_listened", 5);
      celebrateXP(5, "Family cheer!");
      await refreshMember(state.member.id);
    } catch {}
  }

  const renderNudge = () => {
    const content = document.getElementById("sheetContent");
    if (!content) return;
    content.innerHTML = `
      <div class="sheet-head">
        <div>
          <span class="section-kicker">Voice Care Nudge</span>
          <h2 id="sheetTitle" class="card-title">From ${escapeHtml(nudge.sender_name || "Guardian")}</h2>
        </div>
        <button type="button" class="sheet-close-btn" data-close-sheet="true" aria-label="Close">×</button>
      </div>
      <div class="card card-gold" style="text-align:center;align-items:center;">
        <div style="font-size:44px;" aria-hidden="true">💛</div>
        <span class="lid-pill">${showOriginal ? `Original (${escapeHtml(nudge.source_lang)})` : `Translated (${escapeHtml(nudge.target_lang)})`}</span>
        <p style="font-size:17px;font-weight:700;color:var(--leaf-ink);line-height:1.45;">
          “${escapeHtml(showOriginal ? nudge.original_text : nudge.translated_text || nudge.original_text)}”
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:100%;">
          <button type="button" class="btn btn-primary" id="nudgeSheetPlayBtn" style="flex:1;">
            ${playing ? "⏹ Stop Voice" : "🔊 Play Voice Card"}
          </button>
          <button type="button" class="btn btn-secondary" id="nudgeToggleLangBtn">
            ${showOriginal ? "Show Translated" : "Show Original"}
          </button>
        </div>
        <span class="trail-status-badge is-gold">${alreadyClaimed ? "Already collected +5 XP" : "+5 XP Collected!"}</span>
      </div>
    `;
    document.getElementById("nudgeToggleLangBtn")?.addEventListener("click", () => {
      showOriginal = !showOriginal;
      renderNudge();
    });
    document.getElementById("nudgeSheetPlayBtn")?.addEventListener("click", async () => {
      if (playing) {
        stopAllAudio();
        playing = false;
        renderNudge();
        return;
      }
      playing = true;
      renderNudge();
      try {
        let b64 = nudge.audio_b64;
        if (!b64) {
          const tts = await api.speakText(nudge.translated_text || nudge.original_text, nudge.target_lang || state.member.lang_code || "en-IN", 0.98);
          b64 = tts.audio_b64;
        }
        playBase64Wav(b64, {
          onEnd: () => {
            playing = false;
            renderNudge();
          },
        });
      } catch (err) {
        playing = false;
        renderNudge();
        showToast(err.message, "error");
      }
    });
  };
  renderNudge();
}

function openPrismAlertSheet() {
  const alert = (state.member.alerts || []).find((a) => a.status === "active");
  if (!alert) return;
  openSheet();
  const content = document.getElementById("sheetContent");
  content.innerHTML = `
    <div class="sheet-head">
      <div>
        <span class="section-kicker" style="color:var(--terra-ink);">Gentle Nutrition Note</span>
        <h2 id="sheetTitle" class="card-title">${escapeHtml(alert.risk_label || "Check-In")}</h2>
      </div>
      <button type="button" class="sheet-close-btn" data-close-sheet="true" aria-label="Close">×</button>
    </div>
    <div class="card card-terra">
      <p style="font-size:15px;font-weight:700;color:var(--terra-ink);">${escapeHtml(alert.summary)}</p>
      <p style="font-size:14px;font-weight:600;color:var(--ink-body);">💡 ${escapeHtml(alert.recommended_action || "")}</p>
    </div>
    <div class="disclaimer-box">
      <span aria-hidden="true">🛡️</span>
      <span>${escapeHtml(state.member.medical_disclaimer || "")}</span>
    </div>
    <button type="button" class="btn btn-primary btn-block" id="gotoInsightsFromAlert">View Food-First Suggestions</button>
  `;
  document.getElementById("gotoInsightsFromAlert")?.addEventListener("click", () => {
    closeSheet();
    switchTab("insights");
  });
}

async function openTelemetrySheet() {
  openSheet();
  const content = document.getElementById("sheetContent");
  content.innerHTML = `
    <div class="sheet-head">
      <div>
        <span class="section-kicker">Judge Telemetry</span>
        <h2 id="sheetTitle" class="card-title">Powered by Sarvam AI</h2>
      </div>
      <button type="button" class="sheet-close-btn" data-close-sheet="true" aria-label="Close">×</button>
    </div>
    <p class="card-subtitle">Loading live API stats…</p>
  `;
  try {
    const data = await api.telemetry();
    const products = data.integrated_products || [];
    const summaryMap = {};
    for (const s of data.summary || []) {
      summaryMap[s.product] = s;
    }
    content.innerHTML = `
      <div class="sheet-head">
        <div>
          <span class="section-kicker">Judge Telemetry</span>
          <h2 id="sheetTitle" class="card-title">6 Live Sarvam AI Integrations</h2>
        </div>
        <button type="button" class="sheet-close-btn" data-close-sheet="true" aria-label="Close">×</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${products
          .map((p) => {
            const st = summaryMap[p.name];
            return `
              <div class="telemetry-row">
                <div>
                  <strong style="color:var(--leaf-ink);">${escapeHtml(p.name)}</strong>
                  <div style="font-size:11.5px;color:var(--ink-muted);">${escapeHtml(p.model)} · ${escapeHtml(p.role)}</div>
                </div>
                <span class="trail-status-badge">${st ? `${st.calls} calls · ${st.avg_latency_ms}ms` : "Ready"}</span>
              </div>`;
          })
          .join("")}
      </div>
      <button type="button" class="btn btn-secondary btn-block" data-close-sheet="true">Close</button>
    `;
  } catch (err) {
    content.innerHTML += `<p class="card-subtitle" style="color:var(--terra-ink);">${escapeHtml(err.message)}</p>`;
  }
}

function openAddMemberSheet(circleId) {
  openSheet();
  const content = document.getElementById("sheetContent");
  const langOptions = Object.entries(state.languages || { "en-IN": { name: "English" }, "hi-IN": { name: "Hindi" }, "ta-IN": { name: "Tamil" } })
    .map(([code, meta]) => `<option value="${escapeHtml(code)}">${escapeHtml(meta.name)} (${escapeHtml(meta.native || code)})</option>`)
    .join("");

  content.innerHTML = `
    <div class="sheet-head">
      <div>
        <span class="section-kicker">Grow Your Circle</span>
        <h2 id="sheetTitle" class="card-title">Add a Member</h2>
      </div>
      <button type="button" class="sheet-close-btn" data-close-sheet="true" aria-label="Close">×</button>
    </div>
    <form id="addMemberForm" style="display:flex;flex-direction:column;gap:11px;">
      <label class="card-subtitle" for="nmName">Name</label>
      <input id="nmName" class="field-input" required placeholder="e.g. Dadi (Meena)" />
      <div class="bento-grid-2">
        <div>
          <label class="card-subtitle" for="nmAge">Age</label>
          <input id="nmAge" class="field-input" type="number" min="3" max="110" value="58" />
        </div>
        <div>
          <label class="card-subtitle" for="nmLang">Language</label>
          <select id="nmLang" class="field-select">${langOptions}</select>
        </div>
      </div>
      <label class="card-subtitle" for="nmGoal">Simple Goal</label>
      <input id="nmGoal" class="field-input" value="Balanced everyday Indian meals" />
      <button type="submit" class="btn btn-primary btn-block">Add to Circle</button>
    </form>
  `;
  document.getElementById("addMemberForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("nmName").value.trim();
    if (!name) return;
    try {
      const created = await api.createMember({
        circle_id: circleId,
        name,
        age: Number(document.getElementById("nmAge").value) || 35,
        lang_code: document.getElementById("nmLang").value,
        goal: document.getElementById("nmGoal").value.trim() || "Balanced nutrition",
        avatar_emoji: "🌿",
      });
      closeSheet();
      await refreshMember(created.id);
      showToast(`${created.name} joined your circle!`, "gold");
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

/* ─── View Event Binders ───────────────────────────────────────────────────── */

function bindTodayEvents(root) {
  root.querySelectorAll("[data-action]").forEach((el) => {
    el.addEventListener("click", async () => {
      const act = el.dataset.action;
      if (act === "open-member-switcher") openMemberSwitcherSheet();
      else if (act === "open-coin-ladder") switchTab("insights");
      else if (act === "open-circle-member") {
        state.circleMode = "member";
        switchTab("circle");
      } else if (act === "open-circle-overseer") {
        state.circleMode = "overseer";
        state.overseerCircleId = state.member.circle_id;
        switchTab("circle");
      } else if (act === "open-nudge") {
        await openNudgePlayerSheet(Number(el.dataset.nudgeId));
      } else if (act === "switch-member") {
        await switchMember(Number(el.dataset.memberId));
      } else if (act === "open-prism-alert") {
        openPrismAlertSheet();
      } else if (act === "open-telemetry") {
        await openTelemetrySheet();
      } else if (act === "resume-draft") {
        openCaptureSheet(captureCtx(), { resumeDraft: true });
      } else if (act === "open-capture") {
        openCaptureSheet(captureCtx());
      } else if (act === "speak-mascot") {
        if (state.playingId === "mascot") {
          stopAllAudio();
          state.playingId = null;
          renderScreen();
          return;
        }
        try {
          state.playingId = "mascot";
          renderScreen();
          const tts = await api.speakText(el.dataset.text, state.member.lang_code || "en-IN", 1.0);
          playBase64Wav(tts.audio_b64, {
            onEnd: () => {
              state.playingId = null;
              renderScreen();
            },
          });
        } catch (err) {
          state.playingId = null;
          renderScreen();
          showToast(err.message, "error");
        }
      }
    });
  });

  root.querySelectorAll("[data-trail-action]").forEach((el) => {
    el.addEventListener("click", async () => {
      const act = el.dataset.trailAction;
      if (act === "log-meal") {
        openCaptureSheet(captureCtx(), { initialMealType: el.dataset.mealType || null });
      } else if (act === "view-meal") {
        openMealDetailSheet(Number(el.dataset.mealId));
      } else if (act === "add-water") {
        await handleAddWater();
      } else if (act === "claim-chest") {
        const chestKey = `${state.member.id}:${new Date().toISOString().slice(0, 10)}`;
        if (state.claimedChestKey === chestKey) return;
        if ((state.member.meals_count_today || 0) < 2) {
          showToast("Log any 2 meals today to unlock your Daily Care Chest!");
          return;
        }
        try {
          state.claimedChestKey = chestKey;
          await api.grantReward(state.member.id, "daily_care_chest", 25);
          celebrateXP(25, "Care Chest!");
          await refreshMember(state.member.id);
          showToast("Daily Care Chest opened! +25 XP", "gold");
        } catch (err) {
          state.claimedChestKey = null;
          showToast(err.message, "error");
        }
      }
    });
  });
}

async function handleAddWater() {
  try {
    const res = await api.addHydration(state.member.id, 250);
    celebrateXP(5, "+250 ml");
    await refreshMember(state.member.id);
    if (res.unlocked_badges?.length) {
      showToast(`Unlocked ${res.unlocked_badges[0]} badge!`, "gold");
    } else {
      showToast("Logged 1 cool glass of water (+5 XP)");
    }
  } catch (err) {
    showToast(err.message, "error");
  }
}

function bindInsightsEvents(root) {
  root.querySelector('[data-action="open-member-switcher"]')?.addEventListener("click", openMemberSwitcherSheet);

  const slider = document.getElementById("coinFlipSlider");
  if (slider) {
    slider.addEventListener("input", () => {
      const days = Number(slider.value);
      state.coinSliderDays = days;
      const info = getRarityComparisonForDays(days);
      const oddsEl = document.getElementById("coinOddsLabel");
      const daysEl = document.getElementById("coinDaysLabel");
      const coinsEl = document.getElementById("coinVisualRow");
      if (oddsEl) oddsEl.textContent = info.odds;
      if (daysEl) daysEl.innerHTML = `<strong>${days} consecutive day${days === 1 ? "" : "s"}</strong> — ${escapeHtml(info.copy)}`;
      if (coinsEl) coinsEl.innerHTML = renderCoinFlipCoinsSVG(days);
    });
  }

  root.querySelectorAll("[data-protein-swap]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.proteinSwap = btn.dataset.proteinSwap;
      renderScreen();
    });
  });

  root.querySelector('[data-action="add-water"]')?.addEventListener("click", handleAddWater);

  root.querySelector('[data-action="refresh-analogy"]')?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = "Crafting fresh analogy…";
    try {
      await api.refreshAnalogies(state.member.id);
      await refreshMember(state.member.id);
      showToast("Fresh personal analogy ready!");
    } catch (err) {
      btn.disabled = false;
      btn.textContent = "✨ Fresh Personal Analogy";
      showToast(err.message, "error");
    }
  });

  root.querySelector('[data-action="refresh-supplements"]')?.addEventListener("click", async () => {
    if (state.loadingSupplements) return;
    state.loadingSupplements = true;
    renderScreen();
    try {
      await api.analyzeSupplements(state.member.id);
      await refreshMember(state.member.id);
      showToast("Updated 7-day food-first guidance");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      state.loadingSupplements = false;
      renderScreen();
    }
  });
}

function bindCircleEvents(root) {
  const input = document.getElementById("nudgeDraftInput");
  if (input) {
    input.addEventListener("input", () => {
      state.nudgeComposer.text = input.value;
    });
  }
  const targetSel = document.getElementById("nudgeTargetLang");
  if (targetSel) {
    targetSel.addEventListener("change", () => {
      state.nudgeComposer.targetLang = targetSel.value;
      state.nudgeComposer.translated = "";
      renderScreen();
    });
  }

  root.querySelectorAll("[data-circle-action]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const act = btn.dataset.circleAction;
      const circleId = state.overseerCircleId || state.member.circle_id;

      if (act === "set-mode") {
        stopAllAudio();
        state.playingId = null;
        state.nudgeRecording = false;
        state.circleMode = btn.dataset.mode;
        renderScreen();
      } else if (act === "switch-circle") {
        const cid = Number(btn.dataset.circleId);
        state.overseerCircleId = cid;
        const first = state.members.find((m) => m.circle_id === cid);
        if (first) await switchMember(first.id);
        else renderScreen();
      } else if (act === "focus-member") {
        await switchMember(Number(btn.dataset.memberId));
      } else if (act === "open-add-member") {
        openAddMemberSheet(circleId);
      } else if (act === "progress-challenge") {
        try {
          const res = await api.progressChallenge(Number(btn.dataset.challengeId));
          celebrateXP(res.xp_awarded || 10, res.status === "completed" ? "Quest Done!" : "Step logged!");
          await refreshMember(state.member.id);
          showToast(res.status === "completed" ? `Quest complete! +${res.xp_awarded} XP` : `+${res.xp_awarded} XP progress!`, "gold");
        } catch (err) {
          showToast(err.message, "error");
        }
      } else if (act === "play-nudge") {
        const nid = Number(btn.dataset.nudgeId);
        const key = `nudge-${nid}`;
        if (state.playingId === key) {
          stopAllAudio();
          state.playingId = null;
          renderScreen();
          return;
        }
        const nudge = (state.member.nudges || []).find((n) => n.id === nid);
        if (!nudge) return;
        state.playingId = key;
        renderScreen();
        try {
          let b64 = nudge.audio_b64;
          if (!b64) {
            const tts = await api.speakText(nudge.translated_text || nudge.original_text, nudge.target_lang || state.member.lang_code || "en-IN", 0.98);
            b64 = tts.audio_b64;
          }
          playBase64Wav(b64, {
            onEnd: () => {
              state.playingId = null;
              renderScreen();
            },
          });
        } catch (err) {
          state.playingId = null;
          renderScreen();
          showToast(err.message, "error");
        }
      } else if (act === "recheck-prism") {
        if (state.checkingPrism) return;
        state.checkingPrism = true;
        renderScreen();
        try {
          await api.checkPrism(state.member.id);
          await refreshMember(state.member.id);
          showToast("Live Sarvam Prism check updated");
        } catch (err) {
          showToast(err.message, "error");
        } finally {
          state.checkingPrism = false;
          renderScreen();
        }
      } else if (act === "alert-status") {
        try {
          await api.updateAlertStatus(Number(btn.dataset.alertId), btn.dataset.status);
          await refreshMember(state.member.id);
          showToast(`Alert marked ${btn.dataset.status}`);
        } catch (err) {
          showToast(err.message, "error");
        }
      } else if (act === "generate-brief") {
        if (state.loadingBrief) return;
        state.loadingBrief = true;
        renderScreen();
        try {
          const res = await api.generateCircleBrief(circleId);
          state.circleBriefs[circleId] = res.brief;
          showToast("AI Care Brief ready");
        } catch (err) {
          showToast(err.message, "error");
        } finally {
          state.loadingBrief = false;
          renderScreen();
        }
      } else if (act === "nudge-record") {
        if (isRecording()) {
          state.nudgeRecording = false;
          renderScreen();
          try {
            const wav = await stopRecording();
            const stt = await api.transcribeAudio(wav, "unknown", "transcribe");
            state.nudgeComposer.text = (stt.transcript || "").trim();
            state.nudgeComposer.translated = "";
            renderScreen();
            if (state.nudgeComposer.text) showToast("Voice transcribed!");
          } catch (err) {
            showToast(err.message, "error");
          }
        } else {
          try {
            await startRecording();
            state.nudgeRecording = true;
            renderScreen();
          } catch (err) {
            state.nudgeRecording = false;
            showToast(err.message, "error");
          }
        }
      } else if (act === "nudge-preview-translate") {
        const text = (state.nudgeComposer.text || "").trim();
        if (!text) {
          showToast("Write or record a warm note first.");
          return;
        }
        const chosenTarget = state.nudgeComposer.targetLang || state.member.lang_code || "hi-IN";
        state.nudgeComposer.translating = true;
        renderScreen();
        try {
          const res = await api.translate(text, "en-IN", chosenTarget);
          state.nudgeComposer.translated = res.translated_text || text;
        } catch (err) {
          showToast(err.message, "error");
        } finally {
          state.nudgeComposer.translating = false;
          renderScreen();
        }
      } else if (act === "nudge-preview-audio") {
        if (state.playingId === "nudge-preview") {
          stopAllAudio();
          state.playingId = null;
          renderScreen();
          return;
        }
        const txt = state.nudgeComposer.translated || state.nudgeComposer.text;
        if (!txt) return;
        const chosenTarget = state.nudgeComposer.targetLang || state.member.lang_code || "en-IN";
        state.playingId = "nudge-preview";
        renderScreen();
        try {
          const tts = await api.speakText(txt, chosenTarget, 0.98);
          playBase64Wav(tts.audio_b64, {
            onEnd: () => {
              state.playingId = null;
              renderScreen();
            },
          });
        } catch (err) {
          state.playingId = null;
          renderScreen();
          showToast(err.message, "error");
        }
      } else if (act === "send-nudge") {
        const text = (state.nudgeComposer.text || "").trim();
        if (!text) {
          showToast("Write or record a warm note first.");
          return;
        }
        const circle = state.circles.find((c) => c.id === circleId);
        const chosenTarget = state.nudgeComposer.targetLang || state.member.lang_code || "hi-IN";
        state.nudgeComposer.sending = true;
        renderScreen();
        try {
          await api.sendNudge(circleId, {
            member_id: state.member.id,
            sender_name: circle?.overseer_name || "Guardian",
            text,
            source_lang: "en-IN",
            target_lang: chosenTarget,
            tone: "warm",
            synthesize_voice: true,
          });
          state.nudgeComposer = { text: "", translated: "", targetLang: null, translating: false, sending: false };
          await refreshMember(state.member.id);
          celebrateXP(5, "Nudge sent!");
          showToast(`Voice care nudge sent to ${state.member.name}!`, "gold");
        } catch (err) {
          state.nudgeComposer.sending = false;
          renderScreen();
          showToast(err.message, "error");
        }
      } else if (act === "cheer-meal") {
        const circle = state.circles.find((c) => c.id === circleId);
        try {
          await api.cheerMeal(state.member.id, Number(btn.dataset.mealId), btn.dataset.emoji || "💚", circle?.overseer_name || "Guardian");
          celebrateXP(5, "Cheered!");
          await refreshMember(state.member.id);
          showToast("Meal cheer sent (+5 XP)!", "gold");
        } catch (err) {
          showToast(err.message, "error");
        }
      } else if (act === "assign-preset") {
        const preset = CHALLENGE_PRESETS[Number(btn.dataset.idx)];
        if (!preset) return;
        try {
          await api.createChallenge(circleId, {
            member_id: state.member.id,
            ...preset,
          });
          await refreshMember(state.member.id);
          showToast(`Assigned "${preset.title}"!`, "gold");
        } catch (err) {
          showToast(err.message, "error");
        }
      }
    });
  });
}

function captureCtx() {
  return { state, openSheet, closeSheet, showToast, refreshMember };
}

/* ─── Global Listeners & Boot ──────────────────────────────────────────────── */

function wireGlobalControls() {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.getElementById("captureFab")?.addEventListener("click", () => {
    openCaptureSheet(captureCtx());
  });

  document.getElementById("sheetOverlay")?.addEventListener("click", (e) => {
    if (e.target.closest('[data-close-sheet="true"]')) {
      closeSheet();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const overlay = document.getElementById("sheetOverlay");
      if (overlay && !overlay.hidden) closeSheet();
    }
  });
}

async function boot() {
  wireGlobalControls();
  try {
    const bootData = await api.bootstrap();
    state.circles = bootData.circles || [];
    state.members = bootData.members || [];
    state.activeAlerts = bootData.active_alerts || [];
    state.languages = bootData.languages || {};
    if (typeof bootData.sarvam_key_configured === "boolean") state.sarvamKeyConfigured = bootData.sarvam_key_configured;
    state.telemetrySummary = bootData.telemetry_summary || null;

    if (!state.members.length) {
      throw new Error("No members found in database.");
    }
    const initialMember = state.members[0];
    state.overseerCircleId = initialMember.circle_id;
    state.member = await api.getMember(initialMember.id);
    updateNavUI();
    renderScreen();
  } catch (err) {
    const root = document.getElementById("screenRoot");
    if (root) {
      root.innerHTML = `
        <div class="page-body" style="padding-top:48px;">
          <div class="card card-terra" style="text-align:center;">
            <div style="font-size:36px;">🌿</div>
            <h2 class="card-title">Could not load AaharSaathi</h2>
            <p class="card-subtitle">${escapeHtml(err.message)}</p>
            <button type="button" class="btn btn-primary btn-block" onclick="location.reload()">Try Again</button>
          </div>
        </div>`;
    }
  }
}

boot();
