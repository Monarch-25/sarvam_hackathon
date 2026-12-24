/**
 * AaharSaathi Frontend Application Controller
 * Dual-persona overseer dashboards (Family Guardian & Fitness Trainer) + Member Check-In Studio.
 */

const state = {
  mode: "guardian", // 'guardian' | 'trainer' | 'member'
  bootstrap: null,
  selectedCircleId: null,
  selectedMemberId: null,
  memberDetail: null,
  activeTab: "overview", // 'overview' | 'analogies' | 'prism' | 'engage'
  sliderDays: 7,
  briefCache: {}, // circleId -> text
  busy: false,
  recording: false,
};

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toast(msg, type = "info") {
  const c = document.getElementById("toastContainer");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

async function api(url, opts = {}) {
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `Request failed (${res.status})`);
  }
  return data;
}

function langBadge(code) {
  const map = {
    "en-IN": "EN",
    "hi-IN": "हिन्दी",
    "ta-IN": "தமிழ்",
    "te-IN": "తెలుగు",
    "kn-IN": "ಕನ್ನಡ",
    "ml-IN": "മലയാളം",
    "mr-IN": "मराठी",
    "bn-IN": "বাংলা",
    "gu-IN": "ગુજરાતી",
    "pa-IN": "ਪੰਜਾਬੀ",
    "od-IN": "ଓଡ଼ିଆ",
  };
  return map[code] || code;
}

function riskChip(prism) {
  if (!prism) return `<span class="pill">No scan</span>`;
  const rc = prism.risk_category || "balanced";
  const pct = Math.round((prism.immediate_concern || 0) * 100);
  if (rc === "balanced" && pct < 45) return `<span class="pill pill-ok">✓ Balanced (${pct}%)</span>`;
  if (pct >= 55 || prism.urgency_score >= 2.2) return `<span class="pill pill-danger">⚠ ${esc(rc.replace(/_/g, " "))} (${pct}%)</span>`;
  return `<span class="pill pill-amber">${esc(rc.replace(/_/g, " "))} (${pct}%)</span>`;
}

// ─── Bootstrap & Navigation ────────────────────────────────────────────────

async function loadBootstrap(preserveSelection = true) {
  const data = await api("/api/bootstrap");
  state.bootstrap = data;

  const pill = document.getElementById("telemetryPillText");
  const ts = data.telemetry_summary || {};
  pill.textContent = `⚡ ${Math.max(ts.products_used || 0, 6)} Sarvam APIs · ${ts.total_calls || 0} calls`;

  // Populate language dropdown inside Add Member modal
  const mLang = document.getElementById("mLang");
  if (mLang && mLang.options.length === 0) {
    Object.entries(data.languages || {}).forEach(([code, meta]) => {
      const opt = document.createElement("option");
      opt.value = code;
      opt.textContent = `${meta.name} (${meta.native})`;
      mLang.appendChild(opt);
    });
  }

  if (!preserveSelection || !state.selectedCircleId) {
    const c = data.circles.find((x) => x.persona_type === (state.mode === "trainer" ? "trainer" : "guardian")) || data.circles[0];
    state.selectedCircleId = c ? c.id : null;
  }

  const circleMembers = data.members.filter((m) => m.circle_id === state.selectedCircleId);
  if (!preserveSelection || !state.selectedMemberId || !data.members.some((m) => m.id === state.selectedMemberId)) {
    state.selectedMemberId = circleMembers[0]?.id || data.members[0]?.id || null;
  }

  if (state.selectedMemberId) {
    await loadMemberDetail(state.selectedMemberId, false);
  }
  render();
}

async function loadMemberDetail(memberId, shouldRender = true) {
  state.selectedMemberId = memberId;
  state.memberDetail = await api(`/api/members/${memberId}`);
  state.sliderDays = state.memberDetail.streak_days || 7;
  if (shouldRender) render();
}

function switchMode(mode) {
  state.mode = mode;
  document.querySelectorAll(".persona-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === mode);
  });

  if (mode === "guardian" || mode === "trainer") {
    const circle = state.bootstrap.circles.find((c) => c.persona_type === mode);
    if (circle) {
      state.selectedCircleId = circle.id;
      const firstMember = state.bootstrap.members.find((m) => m.circle_id === circle.id);
      if (firstMember) {
        loadMemberDetail(firstMember.id, true);
        return;
      }
    }
  }
  render();
}

function render() {
  const overseer = document.getElementById("overseerView");
  const memberV = document.getElementById("memberView");
  if (!state.bootstrap) return;

  if (state.mode === "member") {
    overseer.classList.add("hidden");
    memberV.classList.remove("hidden");
    renderMemberStudio(memberV);
  } else {
    memberV.classList.add("hidden");
    overseer.classList.remove("hidden");
    renderOverseerView(overseer);
  }
}

// ─── Overseer Command Center (Guardian & Trainer) ──────────────────────────

function renderOverseerView(root) {
  const circle = state.bootstrap.circles.find((c) => c.id === state.selectedCircleId) || state.bootstrap.circles[0];
  if (!circle) return;
  const members = state.bootstrap.members.filter((m) => m.circle_id === circle.id);
  const alerts = state.bootstrap.active_alerts.filter((a) => a.circle_id === circle.id);
  const avgStreak = members.length ? Math.round(members.reduce((s, m) => s + m.streak_days, 0) / members.length) : 0;
  const totalXP = members.reduce((s, m) => s + m.xp, 0);
  const avgPrecision = members.length ? Math.round(members.reduce((s, m) => s + m.precision_avg, 0) / members.length) : 0;
  const brief = state.briefCache[circle.id];

  const alertsHTML = alerts.length
    ? `<div class="alerts-stack">
        ${alerts
          .map(
            (a) => `
          <div class="alert-banner">
            <div class="alert-body">
              <div class="alert-badge-row">
                <span class="pill pill-danger">🚨 PRISM ${esc(a.severity.toUpperCase())} ALERT</span>
                <span class="pill">${esc(a.risk_label)}</span>
                <span class="pill">Concern: ${Math.round(a.concern_prob * 100)}%</span>
                <span class="pill">Urgency: ${Number(a.urgency_score).toFixed(2)}/4</span>
                <span class="pill pill-blue">${esc(langBadge(a.member_lang))}</span>
              </div>
              <h4>${esc(a.member_avatar)} ${esc(a.summary)}</h4>
              <p class="muted" style="margin-top:4px;color:#7C2D12;"><strong>Recommended action:</strong> ${esc(a.recommended_action)}</p>
            </div>
            <div class="alert-actions">
              <button class="btn btn-sm btn-warm" onclick="openMemberTab(${a.member_id}, 'engage')">🎙️ Send Voice Nudge</button>
              <button class="btn btn-sm" onclick="openMemberTab(${a.member_id}, 'prism')">💊 Supplements</button>
              <button class="btn btn-sm" onclick="setAlertStatus(${a.id}, 'resolved')">✓ Resolve</button>
            </div>
          </div>`
          )
          .join("")}
      </div>`
    : `<div class="card" style="background:#F0FDFA;border-color:#99F6E4;margin-bottom:18px;padding:14px 18px;">
        <strong>✓ All clear across ${esc(circle.name)}</strong> — No active immediate-concern alerts from Sarvam Prism right now.
      </div>`;

  const rosterHTML = members
    .map((m) => {
      const calPct = Math.min(100, Math.round((m.today_totals.calories / Math.max(m.targets.calories, 1)) * 100));
      const protPct = Math.min(100, Math.round((m.today_totals.protein_g / Math.max(m.targets.protein_g, 1)) * 100));
      const sugPct = Math.min(100, Math.round((m.today_totals.sugar_g / Math.max(m.targets.sugar_g, 1)) * 100));
      const sugOver = m.today_totals.sugar_g > m.targets.sugar_g;
      const isSelected = m.id === state.selectedMemberId;

      return `
      <div class="member-card ${isSelected ? "selected" : ""}" onclick="selectMember(${m.id})">
        <div class="member-head">
          <div class="avatar" style="background:${esc(m.avatar_bg)}">${esc(m.avatar_emoji)}</div>
          <div class="member-title">
            <h3>${esc(m.name)}</h3>
            <p>${esc(m.role_label)} · ${esc(m.diet_type)}</p>
          </div>
          <span class="pill pill-blue">${esc(langBadge(m.lang_code))}</span>
        </div>

        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${riskChip(m.last_prism)}
          <span class="pill pill-amber">🔥 ${m.streak_days}d (${esc(m.rarity?.odds_label || "")})</span>
          <span class="pill">🎯 ~${m.precision_avg}% exact</span>
        </div>

        <div class="mini-bars">
          <div class="mini-bar-row">
            <span>Calories</span>
            <div class="mini-track"><div class="mini-fill" style="width:${calPct}%;background:#0F766E"></div></div>
            <span style="text-align:right;font-weight:700">${Math.round(m.today_totals.calories)}/${m.targets.calories}</span>
          </div>
          <div class="mini-bar-row">
            <span>Protein</span>
            <div class="mini-track"><div class="mini-fill" style="width:${protPct}%;background:#2563EB"></div></div>
            <span style="text-align:right;font-weight:700">${Math.round(m.today_totals.protein_g)}/${m.targets.protein_g}g</span>
          </div>
          <div class="mini-bar-row">
            <span>Sugar</span>
            <div class="mini-track"><div class="mini-fill" style="width:${sugPct}%;background:${sugOver ? "#DC2626" : "#E07A5F"}"></div></div>
            <span style="text-align:right;font-weight:700;color:${sugOver ? "#DC2626" : "inherit"}">${Math.round(m.today_totals.sugar_g)}/${m.targets.sugar_g}g</span>
          </div>
        </div>

        <div class="member-foot">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:65%;">Last: ${esc(m.last_meal_name)}</span>
          <button class="btn btn-sm" onclick="event.stopPropagation(); jumpToMemberStudio(${m.id})">🎙️ Check-In</button>
        </div>
      </div>`;
    })
    .join("");

  const leaderboardHTML = [...members]
    .sort((a, b) => b.xp - a.xp)
    .map(
      (m, idx) => `
      <div class="leaderboard-row">
        <div class="lb-left">
          <div class="rank-num">${idx + 1}</div>
          <span style="font-size:20px">${esc(m.avatar_emoji)}</span>
          <div>
            <strong>${esc(m.name)}</strong>
            <div class="muted" style="font-size:11px;">Lvl ${m.level} · ${(m.badges || []).slice(0, 3).map((b) => esc(b)).join(" · ") || "Getting started"}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span class="pill pill-amber">🔥 ${m.streak_days}d</span>
          <span class="pill pill-ok">⭐ ${m.xp} XP</span>
        </div>
      </div>`
    )
    .join("");

  root.innerHTML = `
    <div class="hero-strip">
      <div>
        <h1>${circle.persona_type === "guardian" ? "👨‍👩‍👦" : "🏋️"} ${esc(circle.name)}</h1>
        <p class="hero-meta">Overseen by <strong>${esc(circle.overseer_name)}</strong> (${esc(circle.overseer_role)}) · ${esc(circle.tagline)}</p>
      </div>
      <div class="hero-stats">
        <div class="stat-chip"><strong>${alerts.length}</strong><span>Active Alerts</span></div>
        <div class="stat-chip"><strong>${avgStreak}d</strong><span>Avg Streak</span></div>
        <div class="stat-chip"><strong>~${avgPrecision}%</strong><span>Precision</span></div>
        <div class="stat-chip"><strong>${totalXP.toLocaleString()}</strong><span>Circle XP</span></div>
      </div>
    </div>

    ${alertsHTML}

    <div class="brief-box">
      <div class="section-header" style="margin-bottom:0;">
        <div>
          <strong>✨ Daily AI Care Brief</strong>
          <span class="muted"> · Synthesized by Sarvam 105B</span>
        </div>
        <button class="btn btn-sm btn-primary" id="btnGenBrief" onclick="generateBrief(${circle.id})">
          ${brief ? "↻ Refresh Brief" : "Generate Today's Care Brief"}
        </button>
      </div>
      ${brief ? `<div class="brief-text">${esc(brief)}</div>` : `<p class="muted" style="margin-top:6px;">Click to get a concise summary of everyone's macros, active Prism alerts, and your #1 priority action today.</p>`}
    </div>

    <div class="roster-grid">${rosterHTML}</div>

    <div class="card" style="margin-bottom:20px;">
      <div class="section-header">
        <h3>🏆 Circle Leaderboard & Gamification</h3>
        <span class="muted">XP from exact ingredients (+45), ballpark logs (+30), photos (+10), voice (+5), & cheers (+5)</span>
      </div>
      ${leaderboardHTML}
    </div>

    <div class="card deep-dive" id="deepDiveCard">${renderDeepDiveHTML()}</div>
  `;

  bindAnalogySlider();
}

function renderDeepDiveHTML() {
  const m = state.memberDetail;
  if (!m) return `<p class="muted">Select a member card above to view trends, analogies, Prism risk triage, supplements, and voice nudges.</p>`;

  const tabContent =
    state.activeTab === "overview"
      ? renderTabOverview(m)
      : state.activeTab === "analogies"
        ? renderTabAnalogies(m)
        : state.activeTab === "prism"
          ? renderTabPrism(m)
          : renderTabEngage(m);

  return `
    <div class="section-header">
      <div style="display:flex;align-items:center;gap:12px;">
        <div class="avatar" style="background:${esc(m.avatar_bg)};width:54px;height:54px;font-size:28px;">${esc(m.avatar_emoji)}</div>
        <div>
          <h2>${esc(m.name)} <span class="pill pill-blue">${esc(m.lang_name)}</span></h2>
          <p class="muted">${esc(m.conditions || "No medical flags")} · Goal: ${esc(m.goal)}</p>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <span class="pill pill-ok">Lvl ${m.level} · ${m.xp} XP</span>
        <span class="pill pill-amber">🔥 ${m.streak_days}-day streak</span>
        <button class="btn btn-sm btn-primary" onclick="jumpToMemberStudio(${m.id})">🎙️ Open Member Studio</button>
      </div>
    </div>

    <div class="tabs">
      <button class="tab-btn ${state.activeTab === "overview" ? "active" : ""}" onclick="setTab('overview')">📊 Overview & 7-Day Trends</button>
      <button class="tab-btn ${state.activeTab === "analogies" ? "active" : ""}" onclick="setTab('analogies')">🎯 Visual Analogies Studio</button>
      <button class="tab-btn ${state.activeTab === "prism" ? "active" : ""}" onclick="setTab('prism')">🚨 Prism Risk & Supplements</button>
      <button class="tab-btn ${state.activeTab === "engage" ? "active" : ""}" onclick="setTab('engage')">💌 Voice Nudges & Challenges</button>
    </div>

    ${tabContent}
  `;
}

function renderTabOverview(m) {
  const mealsHTML = m.today_meals.length
    ? m.today_meals
        .map(
          (meal) => `
        <div class="meal-row">
          <div style="display:flex;gap:12px;align-items:flex-start;flex:1;min-width:220px;">
            ${meal.photo_thumb_b64 ? `<img class="meal-thumb" src="data:image/jpeg;base64,${meal.photo_thumb_b64}" alt="Meal photo" />` : `<div class="avatar" style="background:var(--surface-soft);width:44px;height:44px;font-size:20px;">${meal.source === "voice" ? "🎙️" : meal.source === "photo" ? "📸" : "🍽️"}</div>`}
            <div>
              <strong>${esc(meal.meal_name)}</strong>
              <span class="pill ${meal.precision_mode === "exact" ? "pill-ok" : "pill-amber"}" style="margin-left:6px;">
                ${meal.precision_mode === "exact" ? "✓ Exact" : "≈ Ballpark"} ${meal.confidence_pct}%
              </span>
              <div class="muted" style="font-size:12px;margin-top:2px;">
                ${Math.round(meal.totals.calories)} kcal · <strong>${meal.totals.protein_g}g P</strong> · ${meal.totals.carbs_g}g C · ${meal.totals.fat_g}g F · ${meal.totals.sugar_g}g sugar
              </div>
            </div>
          </div>
          <div class="cheer-row">
            ${(meal.cheers || []).map((c) => `<span class="pill">${esc(c.emoji)} ${esc(c.by.split(" ")[0])}</span>`).join("")}
            <button class="cheer-btn" title="Cheer +5 XP" onclick="sendCheer(${m.id}, ${meal.id}, '🔥')">🔥</button>
            <button class="cheer-btn" title="Cheer +5 XP" onclick="sendCheer(${m.id}, ${meal.id}, '💚')">💚</button>
            <button class="cheer-btn" title="Cheer +5 XP" onclick="sendCheer(${m.id}, ${meal.id}, '💧')">💧</button>
            <button class="cheer-btn" title="Cheer +5 XP" onclick="sendCheer(${m.id}, ${meal.id}, '🥗')">🥗</button>
          </div>
        </div>`
        )
        .join("")
    : `<p class="muted">No meals logged today yet. Open Member Check-In Studio to log via voice, text, or photo!</p>`;

  const badgesHTML = (m.badges || [])
    .map((b) => `<span class="pill pill-ok">🏅 ${esc(b)}</span>`)
    .join(" ");

  return `
    ${window.AaharViz.renderMacroRings(m)}
    ${window.AaharViz.render7DayChart(m.history_7d, m.targets)}
    <div style="margin-bottom:14px;"><strong>Earned Badges:</strong> ${badgesHTML || `<span class="muted">Log your first meal to unlock badges!</span>`}</div>
    <h3 style="margin-bottom:10px;">Today's Meals (${m.today_meals.length})</h3>
    <div class="meal-list">${mealsHTML}</div>
  `;
}

function renderTabAnalogies(m) {
  const a = m.analogies || {};
  return `
    <div id="rarityVizWrap">${window.AaharViz.renderRarityLadderSVG(m.streak_days, state.sliderDays)}</div>
    <div class="slider-row">
      <label for="raritySlider" style="font-size:13px;font-weight:700;">🎚️ Interactive "What-If" Streak Slider:</label>
      <input type="range" id="raritySlider" min="1" max="60" value="${state.sliderDays}" />
      <strong id="sliderValLabel">${state.sliderDays} days</strong>
    </div>
    ${window.AaharViz.renderTangibleUnitsSVG(a)}
    ${window.AaharViz.renderEffortAndProjection(a)}
    <div class="ai-quote-box">
      <div style="flex:1;min-width:240px;">
        <div class="muted" style="font-size:11px;font-weight:700;margin-bottom:4px;">✨ SARVAM 105B HUMAN-SCALE ANALOGY</div>
        <p style="font-size:14px;font-weight:600;" id="aiAnalogyText">"${esc(a.ai_quote || "")}"</p>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-sm" onclick="speakText(${JSON.stringify(a.ai_quote || "").replace(/"/g, "&quot;")}, '${esc(m.lang_code)}')">🔊 Speak</button>
        <button class="btn btn-sm btn-primary" onclick="refreshAnalogy(${m.id})">↻ Generate Fresh Analogy</button>
      </div>
    </div>
  `;
}

function renderTabPrism(m) {
  const supps = m.last_supplements || [];
  const suppHTML = supps.length
    ? `<div class="supp-grid">
        ${supps
          .map(
            (s) => `
          <div class="supp-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong>💊 ${esc(s.name)}</strong>
              <span class="pill ${s.priority === "high" ? "pill-danger" : "pill-amber"}">${esc(s.priority || "medium")}</span>
            </div>
            <p style="font-size:13px;">${esc(s.why_needed)}</p>
            <p style="font-size:12px;color:#0F766E;"><strong>🥗 Indian Food-First:</strong> ${esc(s.food_first_indian_option)}</p>
            <p style="font-size:12px;" class="muted"><strong>⏰ Timing:</strong> ${esc(s.timing_tip)}</p>
            <p style="font-size:11px;color:#B45309;"><strong>⚠ Note:</strong> ${esc(s.caution_note)}</p>
          </div>`
          )
          .join("")}
      </div>`
    : `<p class="muted">Click <strong>"Analyze 7-Day Supplements"</strong> to generate tailored Indian food-first + supplement guidance for ${esc(m.name)}.</p>`;

  return `
    <div class="section-header">
      <div>
        <h3>Calibrated Risk Triage (Sarvam Prism <code>/v2/systemone</code>)</h3>
        <p class="muted">Structured probability output — zero keyword hacks.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-sm btn-warm" onclick="runPrismNow(${m.id})">↻ Run Live Prism Check</button>
        <button class="btn btn-sm btn-primary" onclick="analyzeSupplementsNow(${m.id})">💊 Analyze 7-Day Supplements</button>
      </div>
    </div>
    ${window.AaharViz.renderPrismRiskBars(m.last_prism)}
    <h3 style="margin:18px 0 10px;">Food-First & Supplement Recommendations</h3>
    ${suppHTML}
    <div class="disclaimer">ℹ️ ${esc(m.medical_disclaimer)}</div>
  `;
}

function renderTabEngage(m) {
  const circle = state.bootstrap.circles.find((c) => c.id === m.circle_id);
  const nudgesHTML = (m.nudges || []).length
    ? m.nudges
        .map(
          (n) => `
        <div class="nudge-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
            <strong>${esc(n.sender_name)} → ${esc(langBadge(n.target_lang))}</strong>
            <span class="pill">${esc(n.tone)}</span>
          </div>
          <p style="font-size:13px;" class="muted">${esc(n.original_text)}</p>
          <p style="font-size:14px;font-weight:700;margin-top:4px;color:#0F766E;">${esc(n.translated_text)}</p>
          <div style="margin-top:8px;">
            ${n.audio_b64
              ? `<button class="btn btn-sm" onclick="playSavedAudio(${n.id}, 'nudge')">🔊 Play Bulbul Voice Note</button>`
              : `<button class="btn btn-sm" onclick="speakText(${JSON.stringify(n.translated_text).replace(/"/g, "&quot;")}, '${esc(n.target_lang)}')">🔊 Synthesize & Play (${esc(langBadge(n.target_lang))})</button>`}
          </div>
        </div>`
        )
        .join("")
    : `<p class="muted">No care nudges sent yet. Send a warm multilingual voice note!</p>`;

  const chalHTML = (m.challenges || []).length
    ? m.challenges
        .map((c) => {
          const pct = Math.round((c.current_count / Math.max(c.target_count, 1)) * 100);
          return `
          <div class="challenge-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${esc(c.title)}</strong>
              <span class="pill ${c.status === "completed" ? "pill-ok" : "pill-amber"}">+${c.xp_reward} XP</span>
            </div>
            <p class="muted" style="font-size:12px;margin:4px 0;">${esc(c.description)}</p>
            <div class="mini-bar-row" style="grid-template-columns:1fr 76px;">
              <div class="mini-track"><div class="mini-fill" style="width:${pct}%;background:#0F766E"></div></div>
              <span style="text-align:right;font-weight:700">${c.current_count}/${c.target_count}</span>
            </div>
          </div>`;
        })
        .join("")
    : `<p class="muted">No active challenges assigned.</p>`;

  return `
    <div class="two-col">
      <div>
        <h3 style="margin-bottom:8px;">🎙️ Multilingual Voice Care Nudge</h3>
        <p class="muted" style="margin-bottom:10px;">Type in English — <strong>Mayura Translate</strong> converts it to <strong>${esc(m.lang_name)}</strong> and <strong>Bulbul TTS</strong> generates a warm voice message.</p>
        <div class="form-group">
          <label for="nudgeText">Message to ${esc(m.name)}</label>
          <textarea id="nudgeText" class="form-control" rows="3" placeholder="e.g., Great job keeping your streak alive! Please take a gentle 15-minute walk after dinner and drink a glass of water."></textarea>
        </div>
        <div class="two-col" style="margin-bottom:10px;">
          <div class="form-group" style="margin-bottom:0;">
            <label for="nudgeTone">Tone</label>
            <select id="nudgeTone" class="form-control">
              <option value="warm">Warm & Caring</option>
              <option value="motivating">Coach Motivating</option>
              <option value="gentle-alert">Gentle Health Alert</option>
            </select>
          </div>
          <label style="display:flex;align-items:center;gap:8px;margin-top:24px;font-size:13px;font-weight:600;">
            <input type="checkbox" id="nudgeVoice" checked /> Synthesize Bulbul voice audio
          </label>
        </div>
        <button class="btn btn-primary" onclick="sendVoiceNudge(${m.circle_id}, ${m.id}, '${esc(circle?.overseer_name || "Guardian")}')">
          🌐 Translate & Send Voice Nudge
        </button>

        <h4 style="margin:18px 0 8px;">Recent Care Nudges</h4>
        ${nudgesHTML}
      </div>

      <div>
        <h3 style="margin-bottom:8px;">🎯 Assign Gamified Micro-Challenge</h3>
        <p class="muted" style="margin-bottom:10px;">Give ${esc(m.name)} an encouraging, bite-sized target with XP rewards.</p>
        <div class="form-group">
          <label for="chalTitle">Challenge Title</label>
          <input id="chalTitle" class="form-control" placeholder="e.g., No sweet chai after 5 PM" />
        </div>
        <div class="form-group">
          <label for="chalDesc">Quick Tip</label>
          <input id="chalDesc" class="form-control" placeholder="Try warm jeera water or cinnamon tea instead." />
        </div>
        <div class="two-col">
          <div class="form-group">
            <label for="chalTarget">Target Days/Times</label>
            <input id="chalTarget" type="number" class="form-control" value="3" min="1" max="30" />
          </div>
          <div class="form-group">
            <label for="chalXP">XP Reward</label>
            <input id="chalXP" type="number" class="form-control" value="100" min="20" max="500" />
          </div>
        </div>
        <button class="btn btn-warm" onclick="createChallenge(${m.circle_id}, ${m.id})">+ Assign Micro-Challenge</button>

        <h4 style="margin:18px 0 8px;">Active & Completed Challenges</h4>
        ${chalHTML}
      </div>
    </div>
  `;
}

// ─── Member Check-In Studio ────────────────────────────────────────────────

function renderMemberStudio(root) {
  const m = state.memberDetail;
  if (!m) return;
  const allMembers = state.bootstrap.members;
  const t = m.today_totals;
  const tgt = m.targets;
  const waterPct = Math.min(100, Math.round((m.water_ml / Math.max(tgt.water_ml, 1)) * 100));

  const selectorOpts = allMembers
    .map((x) => `<option value="${x.id}" ${x.id === m.id ? "selected" : ""}>${esc(x.avatar_emoji)} ${esc(x.name)} (${esc(langBadge(x.lang_code))})</option>`)
    .join("");

  const chatHTML = (m.chat_messages || [])
    .map(
      (c) => `
      <div class="chat-msg ${esc(c.role)}">
        ${c.meta && c.meta.photo_thumb_b64 ? `<img src="data:image/jpeg;base64,${c.meta.photo_thumb_b64}" class="meal-thumb" style="display:block;margin-bottom:6px;" alt="Meal photo" />` : ""}
        <div>${esc(c.content)}</div>
        <div class="chat-meta">
          <span>${esc(langBadge(c.lang_code))}</span>
          ${c.role === "assistant" ? `<button class="btn btn-sm" style="padding:2px 8px;font-size:11px;" onclick="speakText(${JSON.stringify(c.content).replace(/"/g, "&quot;")}, '${esc(m.lang_code)}')">🔊 Listen</button>` : ""}
          ${c.meta && c.meta.xp_gained ? `<span class="pill pill-ok">+${c.meta.xp_gained} XP logged</span>` : ""}
        </div>
      </div>`
    )
    .join("");

  const draft = m.pending_draft;
  const draftHTML = draft
    ? `
    <div class="draft-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <strong>🍽️ Draft Estimate: ${esc(draft.meal_name)}</strong>
        <span class="pill ${draft.precision_mode === "exact" ? "pill-ok" : "pill-amber"}">
          ${draft.precision_mode === "exact" ? "✓ Exact" : "≈ Ballpark"} ~${draft.confidence_pct}% confidence
        </span>
      </div>
      <div class="draft-items">
        ${(draft.items || [])
          .map(
            (it) => `<div class="draft-item-row"><span>${esc(it.name)} <em class="muted">(${esc(it.quantity)})</em></span><strong>${Math.round(it.calories)} kcal · ${it.protein_g}g P</strong></div>`
          )
          .join("")}
      </div>
      <div style="font-size:13px;font-weight:700;margin-bottom:8px;">
        Total: ${Math.round(draft.totals.calories)} kcal · ${draft.totals.protein_g}g P · ${draft.totals.carbs_g}g C · ${draft.totals.fat_g}g F · ${draft.totals.sugar_g}g sugar
      </div>
      ${draft.follow_up_question ? `<p style="font-size:12px;color:#0F766E;margin-bottom:10px;">💡 <strong>Optional for ~93% precision (+45 XP):</strong> ${esc(draft.follow_up_question)} — just reply below!</p>` : ""}
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-sm btn-primary" onclick="confirmPendingDraft(${m.id})">✓ Log ${draft.precision_mode === "exact" ? "Exact (+45 XP)" : "Ballpark Now (+30 XP)"}</button>
        <span class="muted" style="align-self:center;font-size:12px;">Or reply with exact oil/ghee/weights above!</span>
      </div>
    </div>`
    : "";

  const nudgesHTML = (m.nudges || []).length
    ? m.nudges
        .slice(0, 4)
        .map(
          (n) => `
        <div class="nudge-card">
          <strong style="font-size:12px;">From ${esc(n.sender_name)} (${esc(langBadge(n.target_lang))})</strong>
          <p style="font-size:14px;font-weight:700;margin:4px 0;color:#0F766E;">${esc(n.translated_text)}</p>
          ${n.audio_b64
            ? `<button class="btn btn-sm" onclick="playSavedAudio(${n.id}, 'nudge')">🔊 Play Voice Note</button>`
            : `<button class="btn btn-sm" onclick="speakText(${JSON.stringify(n.translated_text).replace(/"/g, "&quot;")}, '${esc(n.target_lang)}')">🔊 Listen in ${esc(langBadge(n.target_lang))}</button>`}
        </div>`
        )
        .join("")
    : `<p class="muted">No voice care nudges yet.</p>`;

  const chalHTML = (m.challenges || []).length
    ? m.challenges
        .map((c) => {
          const pct = Math.round((c.current_count / Math.max(c.target_count, 1)) * 100);
          return `
          <div class="challenge-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:13px;">${esc(c.title)}</strong>
              <span class="pill ${c.status === "completed" ? "pill-ok" : "pill-amber"}">+${c.xp_reward} XP</span>
            </div>
            <div class="mini-bar-row" style="grid-template-columns:1fr 56px;margin:8px 0;">
              <div class="mini-track"><div class="mini-fill" style="width:${pct}%;background:#0F766E"></div></div>
              <span style="text-align:right;font-weight:700">${c.current_count}/${c.target_count}</span>
            </div>
            ${c.status === "active"
              ? `<button class="btn btn-sm btn-primary" onclick="progressChallenge(${c.id})">+1 Progress</button>`
              : `<span class="pill pill-ok">🎉 Completed!</span>`}
          </div>`;
        })
        .join("")
    : `<p class="muted">No active challenges.</p>`;

  root.innerHTML = `
    <div class="hero-strip">
      <div>
        <h1>🎙️ Member Check-In Studio</h1>
        <p class="hero-meta">Log Indian meals by <strong>voice (Saaras v4)</strong>, <strong>text/Hinglish</strong>, or <strong>photo (Gemma 4 Vision)</strong>.</p>
      </div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <label for="studioMemberSel" class="muted" style="font-weight:700;">Active member:</label>
        <select id="studioMemberSel" class="form-control" style="width:auto;min-width:220px;" onchange="loadMemberDetail(Number(this.value), true)">
          ${selectorOpts}
        </select>
        <button class="btn btn-sm" onclick="quickWater(${m.id})">💧 +250ml Water</button>
      </div>
    </div>

    <div class="studio-layout">
      <div class="card">
        <div class="section-header" style="margin-bottom:8px;">
          <div>
            <strong>${esc(m.avatar_emoji)} AaharSaathi Agent for ${esc(m.name)}</strong>
            <span class="pill pill-blue" style="margin-left:6px;">${esc(m.lang_name)}</span>
          </div>
          <span class="pill pill-amber">🔥 ${m.streak_days}d · Lvl ${m.level} (${m.xp} XP)</span>
        </div>

        <div class="chips-row">
          <button class="demo-chip" onclick="sendDemoChat('Maine subah 2 paneer paratha, dahi aur sweet chai piya')">🇮🇳 Hinglish: 2 paneer paratha + chai</button>
          <button class="demo-chip" onclick="sendDemoChat('3 gulab jamun and 1 large sweet lassi')">🚨 Test Prism Alert: 3 gulab jamun</button>
          <button class="demo-chip" onclick="sendDemoChat('180g grilled chicken breast, 150g boiled rice, 100g broccoli with 1 tsp olive oil')">🎯 Exact: 180g chicken + rice</button>
        </div>

        <div class="chat-box" id="studioChatBox">${chatHTML}</div>

        ${draftHTML}

        <div class="composer">
          <button class="mic-btn ${state.recording ? "recording" : ""}" id="btnMic" title="Click to record voice (Saaras v4)" onclick="toggleMic()">
            ${state.recording ? "⏹" : "🎤"}
          </button>
          <input id="chatInput" class="form-control" placeholder="Speak or type what you had (Hinglish, Tamil, Hindi, English…)" onkeydown="if(event.key==='Enter'){sendChatFromInput();}" />
          <label class="btn" title="Upload meal photo (Token Factory Gemma 4 Vision)" style="cursor:pointer;">
            📸 Photo
            <input type="file" id="photoInput" accept="image/*" class="hidden" onchange="handlePhotoUpload(this)" />
          </label>
          <button class="btn btn-primary" onclick="sendChatFromInput()" id="btnSendChat">Send</button>
        </div>
        <p class="muted" style="font-size:11px;margin-top:8px;" id="micHint">
          ${state.recording ? "🔴 Recording… Click stop to transcribe via Sarvam Saaras v4!" : "Optional: Add exact oil/ghee or gram weights anytime for ~93% precision & bonus XP."}
        </p>
      </div>

      <div style="display:grid;gap:16px;">
        <div class="card">
          <h3 style="margin-bottom:10px;">Today's Progress</h3>
          <div class="mini-bars">
            <div class="mini-bar-row">
              <span>Calories</span>
              <div class="mini-track"><div class="mini-fill" style="width:${Math.min(100, Math.round((t.calories / tgt.calories) * 100))}%;background:#0F766E"></div></div>
              <span style="text-align:right;font-weight:700">${Math.round(t.calories)}/${tgt.calories}</span>
            </div>
            <div class="mini-bar-row">
              <span>Protein</span>
              <div class="mini-track"><div class="mini-fill" style="width:${Math.min(100, Math.round((t.protein_g / tgt.protein_g) * 100))}%;background:#2563EB"></div></div>
              <span style="text-align:right;font-weight:700">${Math.round(t.protein_g)}/${tgt.protein_g}g</span>
            </div>
            <div class="mini-bar-row">
              <span>Sugar</span>
              <div class="mini-track"><div class="mini-fill" style="width:${Math.min(100, Math.round((t.sugar_g / tgt.sugar_g) * 100))}%;background:${t.sugar_g > tgt.sugar_g ? "#DC2626" : "#E07A5F"}"></div></div>
              <span style="text-align:right;font-weight:700">${Math.round(t.sugar_g)}/${tgt.sugar_g}g</span>
            </div>
            <div class="mini-bar-row">
              <span>Water</span>
              <div class="mini-track"><div class="mini-fill" style="width:${waterPct}%;background:#2563EB"></div></div>
              <span style="text-align:right;font-weight:700">${m.water_ml}/${tgt.water_ml}ml</span>
            </div>
          </div>
          <div style="margin-top:10px;">${riskChip(m.last_prism)}</div>
          <p class="muted" style="font-size:12px;margin-top:8px;">🪙 <strong>${esc(m.analogies?.rarity_analogy?.odds_label || "")}</strong> — ${esc(m.analogies?.rarity_analogy?.tier || "")}</p>
        </div>

        <div class="card">
          <h3 style="margin-bottom:10px;">💌 Care Nudges from Overseer</h3>
          ${nudgesHTML}
        </div>

        <div class="card">
          <h3 style="margin-bottom:10px;">🎯 Active Micro-Challenges</h3>
          ${chalHTML}
        </div>
      </div>
    </div>
  `;

  const chatBox = document.getElementById("studioChatBox");
  if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
}

// ─── Actions ───────────────────────────────────────────────────────────────

function bindAnalogySlider() {
  const slider = document.getElementById("raritySlider");
  const wrap = document.getElementById("rarityVizWrap");
  const lbl = document.getElementById("sliderValLabel");
  if (!slider || !wrap) return;
  slider.oninput = () => {
    state.sliderDays = Number(slider.value);
    if (lbl) lbl.textContent = `${state.sliderDays} days`;
    wrap.innerHTML = window.AaharViz.renderRarityLadderSVG(state.memberDetail?.streak_days || 0, state.sliderDays);
  };
}

async function selectMember(memberId) {
  await loadMemberDetail(memberId, true);
  const el = document.getElementById("deepDiveCard");
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function setTab(tab) {
  state.activeTab = tab;
  const el = document.getElementById("deepDiveCard");
  if (el) {
    el.innerHTML = renderDeepDiveHTML();
    bindAnalogySlider();
  }
}

async function openMemberTab(memberId, tab) {
  state.activeTab = tab;
  await loadMemberDetail(memberId, true);
  const el = document.getElementById("deepDiveCard");
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function jumpToMemberStudio(memberId) {
  state.mode = "member";
  document.querySelectorAll(".persona-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === "member");
  });
  await loadMemberDetail(memberId, true);
}

async function generateBrief(circleId) {
  const btn = document.getElementById("btnGenBrief");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span> Thinking…`;
  }
  try {
    const res = await api(`/api/circles/${circleId}/brief`, { method: "POST" });
    state.briefCache[circleId] = res.brief;
    toast("AI Care Brief ready (Sarvam 105B)!", "success");
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
  }
}

async function setAlertStatus(alertId, status) {
  try {
    await api(`/api/alerts/${alertId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    toast(`Alert marked ${status}.`, "success");
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
  }
}

async function sendCheer(memberId, mealId, emoji) {
  const circle = state.bootstrap.circles.find((c) => c.id === state.selectedCircleId);
  try {
    await api(`/api/members/${memberId}/meals/${mealId}/cheer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji, by: circle?.overseer_name || "Guardian" }),
    });
    toast(`Sent ${emoji} cheer! +5 XP awarded.`, "success");
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
  }
}

async function refreshAnalogy(memberId) {
  toast("Crafting fresh analogy with Sarvam 105B…");
  try {
    const res = await api(`/api/members/${memberId}/analogies/refresh`, { method: "POST" });
    if (state.memberDetail) state.memberDetail.analogies = res.analogies;
    toast("Fresh human-scale analogy generated!", "success");
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
  }
}

async function runPrismNow(memberId) {
  toast("Running calibrated Sarvam Prism safety check…");
  try {
    const res = await api(`/api/members/${memberId}/prism/check`, { method: "POST" });
    toast(
      res.alert_created
        ? `🚨 Prism raised alert: ${res.alert_created.risk_category}`
        : `✓ Prism check done (${Math.round(res.immediate_concern * 100)}% concern)`,
      res.alert_created ? "warn" : "success"
    );
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
  }
}

async function analyzeSupplementsNow(memberId) {
  toast("Analyzing 7-day nutrition gaps with Sarvam 105B…");
  try {
    await api(`/api/members/${memberId}/supplements/analyze`, { method: "POST" });
    toast("Updated food-first & supplement recommendations!", "success");
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
  }
}

async function sendVoiceNudge(circleId, memberId, senderName) {
  const txt = document.getElementById("nudgeText")?.value?.trim();
  const tone = document.getElementById("nudgeTone")?.value || "warm";
  const synthesize_voice = !!document.getElementById("nudgeVoice")?.checked;
  if (!txt) return toast("Please type a caring message first.", "warn");
  toast("Translating via Mayura & synthesizing voice via Bulbul…");
  try {
    const res = await api(`/api/circles/${circleId}/nudges`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ member_id: memberId, sender_name: senderName, text: txt, source_lang: "en-IN", tone, synthesize_voice }),
    });
    toast(`Voice nudge sent in ${langBadge(res.target_lang)}!`, "success");
    if (res.audio_b64) {
      window.AaharAudio.playBase64Wav(res.audio_b64);
    }
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
  }
}

async function createChallenge(circleId, memberId) {
  const title = document.getElementById("chalTitle")?.value?.trim();
  const description = document.getElementById("chalDesc")?.value?.trim() || "";
  const target_count = Number(document.getElementById("chalTarget")?.value || 3);
  const xp_reward = Number(document.getElementById("chalXP")?.value || 100);
  if (!title) return toast("Enter a challenge title.", "warn");
  try {
    await api(`/api/circles/${circleId}/challenges`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ member_id: memberId, title, description, target_count, xp_reward }),
    });
    toast(`Challenge "${title}" assigned!`, "success");
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
  }
}

async function progressChallenge(challengeId) {
  try {
    const res = await api(`/api/challenges/${challengeId}/progress`, { method: "POST" });
    toast(
      res.status === "completed"
        ? `🎉 Challenge completed! +${res.xp_awarded} XP!`
        : `Nice progress! +${res.xp_awarded} XP`,
      "success"
    );
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
  }
}

async function quickWater(memberId) {
  try {
    const res = await api(`/api/members/${memberId}/hydration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount_ml: 250 }),
    });
    toast(
      res.unlocked_badges?.length
        ? `💧 +250ml logged! Unlocked ${res.unlocked_badges.join(", ")}!`
        : `💧 +250ml logged (${res.water_ml}ml today)`,
      "success"
    );
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
  }
}

async function sendChat(text, source = "text", lang = "auto") {
  if (!text.trim() || !state.selectedMemberId) return;
  const btn = document.getElementById("btnSendChat");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span>`;
  }
  try {
    const res = await api(`/api/members/${state.selectedMemberId}/agent/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, language_code: lang, source }),
    });
    if (res.logged_result) {
      const g = res.logged_result.gamification;
      const alertInfo = res.logged_result.prism?.alert_created;
      toast(
        alertInfo
          ? `Logged (+${g.xp_gained} XP) — 🚨 Prism alerted overseer: ${alertInfo.risk_category}`
          : `Logged! +${g.xp_gained} XP · Streak ${g.streak_days}d`,
        alertInfo ? "warn" : "success"
      );
    } else if (res.draft_meal) {
      toast("Draft estimate ready! Log ballpark or refine exact ingredients.", "success");
    }
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Send";
    }
  }
}

function sendDemoChat(txt) {
  sendChat(txt, "text", "auto");
}

function sendChatFromInput() {
  const inp = document.getElementById("chatInput");
  if (!inp) return;
  const val = inp.value.trim();
  if (!val) return;
  inp.value = "";
  sendChat(val, "text", "auto");
}

async function confirmPendingDraft(memberId) {
  toast("Logging meal & running Sarvam Prism check…");
  try {
    const res = await api(`/api/members/${memberId}/meals/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const g = res.gamification;
    const al = res.prism?.alert_created;
    toast(
      al
        ? `Meal logged (+${g.xp_gained} XP) · 🚨 Prism alert raised for ${al.risk_category}!`
        : `Meal logged! +${g.xp_gained} XP · Streak ${g.streak_days}d`,
      al ? "warn" : "success"
    );
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
  }
}

async function handlePhotoUpload(input) {
  const file = input.files?.[0];
  if (!file || !state.selectedMemberId) return;
  toast("Analyzing meal photo with Token Factory Vision (Gemma 4)…");
  const fd = new FormData();
  fd.append("file", file);
  fd.append("caption", document.getElementById("chatInput")?.value || "");
  try {
    await api(`/api/members/${state.selectedMemberId}/agent/photo`, { method: "POST", body: fd });
    toast("Photo analyzed! Review ballpark draft or add exact ingredients.", "success");
    await loadBootstrap(true);
  } catch (e) {
    toast(e.message, "warn");
  } finally {
    input.value = "";
  }
}

async function toggleMic() {
  const micBtn = document.getElementById("btnMic");
  const hint = document.getElementById("micHint");
  if (!state.recording) {
    try {
      await window.AaharAudio.startRecording();
      state.recording = true;
      if (micBtn) {
        micBtn.classList.add("recording");
        micBtn.textContent = "⏹";
      }
      if (hint) hint.textContent = "🔴 Listening… Speak naturally in Hindi, Tamil, Kannada, Hinglish, or English. Click stop when done.";
    } catch (e) {
      toast(e.message, "warn");
    }
  } else {
    state.recording = false;
    if (micBtn) {
      micBtn.classList.remove("recording");
      micBtn.textContent = "🎤";
    }
    if (hint) hint.textContent = "Transcribing via Sarvam Saaras v4…";
    try {
      const wavBlob = await window.AaharAudio.stopRecording();
      if (!wavBlob) return;
      const fd = new FormData();
      fd.append("file", wavBlob, "meal.wav");
      fd.append("language_code", "unknown");
      fd.append("mode", "transcribe");
      const stt = await api("/api/voice/transcribe", { method: "POST", body: fd });
      if (!stt.transcript) return toast("Could not hear speech clearly — try again.", "warn");
      toast(`Heard (${langBadge(stt.language_code)}): "${stt.transcript}"`, "success");
      await sendChat(stt.transcript, "voice", stt.language_code);
    } catch (e) {
      toast(e.message, "warn");
      if (hint) hint.textContent = "Try speaking again or type your meal below.";
    }
  }
}

async function speakText(text, langCode) {
  try {
    toast(`Synthesizing voice (${langBadge(langCode)}) via Bulbul…`);
    const res = await api("/api/voice/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language_code: langCode || "en-IN" }),
    });
    window.AaharAudio.playBase64Wav(res.audio_b64);
  } catch (e) {
    toast(e.message, "warn");
  }
}

function playSavedAudio(nudgeId) {
  const n = (state.memberDetail?.nudges || []).find((x) => x.id === nudgeId);
  if (n && n.audio_b64) {
    window.AaharAudio.playBase64Wav(n.audio_b64);
  }
}

// ─── Telemetry Drawer & Add Member Modal ───────────────────────────────────

async function openTelemetry() {
  const ov = document.getElementById("telemetryOverlay");
  const cont = document.getElementById("telemetryContent");
  ov.classList.add("open");
  cont.innerHTML = `<p class="muted">Loading live Sarvam API telemetry…</p>`;
  try {
    const data = await api("/api/telemetry");
    const prodCards = (data.integrated_products || [])
      .map((p) => {
        const stat = (data.summary || []).find((s) => s.product === p.name);
        return `
        <div class="telemetry-row">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${esc(p.name)}</strong>
            <span class="pill ${stat ? "pill-ok" : "pill-amber"}">${stat ? `${stat.calls} calls · avg ${stat.avg_latency_ms}ms` : "Ready"}</span>
          </div>
          <div class="muted" style="font-size:11px;"><code>${esc(p.model)}</code> — ${esc(p.role)}</div>
        </div>`;
      })
      .join("");

    const logs = (data.logs || [])
      .slice(0, 20)
      .map(
        (l) => `
      <div class="telemetry-row">
        <div style="display:flex;justify-content:space-between;">
          <strong>${esc(l.product)} · <code>${esc(l.model)}</code></strong>
          <span class="pill ${l.status_code === 200 ? "pill-ok" : "pill-danger"}">HTTP ${l.status_code} · ${l.latency_ms}ms</span>
        </div>
        <div class="muted" style="font-size:11px;">${esc(l.endpoint)} — ${esc(l.summary)}</div>
      </div>`
      )
      .join("");

    cont.innerHTML = `
      <h3 style="margin-bottom:8px;">6 Integrated Sarvam Products</h3>
      ${prodCards}
      <h3 style="margin:18px 0 8px;">Recent Live API Calls</h3>
      ${logs || `<p class="muted">Interact with voice, photo, chat, Prism, or nudges to see calls appear live!</p>`}
    `;
  } catch (e) {
    cont.innerHTML = `<p class="text-danger">${esc(e.message)}</p>`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".persona-btn").forEach((b) => {
    b.addEventListener("click", () => switchMode(b.dataset.mode));
  });

  document.getElementById("btnOpenTelemetry").addEventListener("click", openTelemetry);
  document.getElementById("btnCloseTelemetry").addEventListener("click", () => {
    document.getElementById("telemetryOverlay").classList.remove("open");
  });
  document.getElementById("telemetryOverlay").addEventListener("click", (e) => {
    if (e.target.id === "telemetryOverlay") e.target.classList.remove("open");
  });

  const modal = document.getElementById("addMemberOverlay");
  document.getElementById("btnOpenAddMember").addEventListener("click", () => modal.classList.add("open"));
  document.getElementById("btnCloseAddMember").addEventListener("click", () => modal.classList.remove("open"));
  document.getElementById("btnCancelAddMember").addEventListener("click", () => modal.classList.remove("open"));
  document.getElementById("addMemberForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const cal = Number(document.getElementById("mCalories").value || 1950);
    const prot = Number(document.getElementById("mProtein").value || 85);
    const payload = {
      circle_id: state.selectedCircleId || state.bootstrap.circles[0].id,
      name: document.getElementById("mName").value.trim(),
      role_label: document.getElementById("mRole").value.trim() || "Member",
      age: Number(document.getElementById("mAge").value || 32),
      lang_code: document.getElementById("mLang").value || "en-IN",
      diet_type: document.getElementById("mDiet").value,
      avatar_emoji: document.getElementById("mEmoji").value.trim() || "🙂",
      conditions: document.getElementById("mConditions").value.trim(),
      goal: document.getElementById("mGoal").value.trim() || "Balanced daily nutrition",
      calories: cal,
      protein_g: prot,
      carbs_g: Math.round((cal * 0.48) / 4),
      fat_g: Math.round((cal * 0.28) / 9),
      fiber_g: 28,
      sugar_g: 35,
      water_ml: 2500,
    };
    try {
      const created = await api("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      modal.classList.remove("open");
      e.target.reset();
      toast(`Added ${created.name} to the circle!`, "success");
      state.selectedMemberId = created.id;
      await loadBootstrap(true);
    } catch (err) {
      toast(err.message, "warn");
    }
  });

  loadBootstrap(false).catch((e) => toast(`Failed to load: ${e.message}`, "warn"));
});
