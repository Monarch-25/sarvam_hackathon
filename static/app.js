/**
 * AaharSaathi v2 — "Kitchen Notebook" UI controller
 * Principles: one question per screen · plain language · inline analogies ·
 * 3-state color semantics · ink primary actions · progressive disclosure.
 */

const V = window.AaharViz;
const A = window.AaharAudio;
const esc = V.esc;

const state = {
  mode: "guardian", // 'guardian' | 'trainer' | 'member'
  bootstrap: null,
  circleId: null,
  drawerMemberId: null,
  drawerDetail: null,
  memberId: null,
  memberDetail: null,
  sliderDays: 7,
  openComposerMemberId: null,
  composerDrafts: {}, // memberId -> string
  sentInline: {}, // memberId -> { translated_text, audio_b64, target_lang }
  briefs: {}, // circleId -> string
  showBrief: {}, // circleId -> bool
  thinking: false,
  recording: false,
  recentWin: null, // { xp, streak, alert, mealName }
  speakRegistry: new Map(), // key -> { text, lang, audio_b64 }
};

function registerSpeech(key, text, lang, audio_b64 = null) {
  state.speakRegistry.set(key, { text, lang, audio_b64 });
  return key;
}

function toast(msg, bad = false) {
  const host = document.getElementById("toasts");
  const el = document.createElement("div");
  el.className = `toast${bad ? " bad" : ""}`;
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

async function api(url, opts = {}) {
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || `Request failed (${res.status})`);
  return data;
}

function timeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function listNames(names) {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function dedupeAlertsByMember(alerts) {
  const seen = new Set();
  const out = [];
  for (const a of alerts) {
    if (seen.has(a.member_id)) continue;
    seen.add(a.member_id);
    out.push(a);
  }
  return out;
}

function currentCircle() {
  if (!state.bootstrap) return null;
  return state.bootstrap.circles.find((c) => c.id === state.circleId) || state.bootstrap.circles[0] || null;
}

// ─── Bootstrap & Mode Switching ─────────────────────────────────────────────

async function loadBootstrap(keepSelection = true) {
  const data = await api("/api/bootstrap");
  state.bootstrap = data;

  const ts = data.telemetry_summary || {};
  const telText = document.getElementById("telText");
  if (telText) {
    const calls = ts.total_calls || 0;
    telText.textContent = `Powered by Sarvam AI · 6 models${calls ? ` · ${calls} live calls` : ""}`;
  }

  if (!keepSelection || !state.circleId) {
    const targetType = state.mode === "trainer" ? "trainer" : "guardian";
    const c = data.circles.find((x) => x.persona_type === targetType) || data.circles[0];
    state.circleId = c ? c.id : null;
  }

  const circleMembers = data.members.filter((m) => m.circle_id === state.circleId);
  if (!keepSelection || !state.memberId || !data.members.some((m) => m.id === state.memberId)) {
    state.memberId = circleMembers[0]?.id || data.members[0]?.id || null;
  }

  if (state.mode === "member" && state.memberId) {
    state.memberDetail = await api(`/api/members/${state.memberId}`);
  }
  if (state.drawerMemberId) {
    state.drawerDetail = await api(`/api/members/${state.drawerMemberId}`);
  }

  render();
  if (state.drawerMemberId) renderDrawer();
}

async function switchMode(mode) {
  state.mode = mode;
  document.body.classList.toggle("member-mode", mode === "member");
  document.querySelectorAll(".seg button").forEach((b) => {
    b.classList.toggle("on", b.dataset.mode === mode);
  });

  closeDrawer();

  if (mode === "guardian" || mode === "trainer") {
    const c = state.bootstrap?.circles.find((x) => x.persona_type === mode);
    if (c) state.circleId = c.id;
    render();
    return;
  }

  // Member app
  if (!state.memberId && state.bootstrap?.members?.length) {
    const circleMembers = state.bootstrap.members.filter((m) => m.circle_id === state.circleId);
    state.memberId = circleMembers[0]?.id || state.bootstrap.members[0].id;
  }
  if (state.memberId) {
    state.recentWin = null;
    state.memberDetail = await api(`/api/members/${state.memberId}`);
  }
  render();
}

function render() {
  const root = document.getElementById("root");
  if (!state.bootstrap || !root) return;
  if (state.mode === "member") {
    renderMemberApp(root);
  } else {
    renderOverseer(root);
  }
}

// ─── Guardian / Coach "Today" Screen ────────────────────────────────────────

function renderOverseer(root) {
  const circle = currentCircle();
  if (!circle) return;
  const members = state.bootstrap.members.filter((m) => m.circle_id === circle.id);
  const rawAlerts = state.bootstrap.active_alerts.filter((a) => a.circle_id === circle.id);
  const alerts = dedupeAlertsByMember(rawAlerts);
  const alertIds = new Set(alerts.map((a) => a.member_id));

  const overseerName = circle.overseer_name || "";
  const overseerFirst = overseerName.startsWith("Coach ")
    ? overseerName.split(" ").slice(0, 2).join(" ")
    : overseerName.split(" ")[0];
  const needsNames = alerts.map((a) => V.firstName(a.member_name));
  const okNames = members.filter((m) => !alertIds.has(m.id)).map((m) => V.firstName(m.name));

  let summaryHTML = "";
  if (needsNames.length > 0 && okNames.length > 0) {
    summaryHTML = `<strong>${esc(listNames(needsNames))}</strong> <span class="alert-word">need${needsNames.length === 1 ? "s" : ""} a check-in</span>. ${esc(listNames(okNames))} ${okNames.length === 1 ? "is" : "are"} on track.`;
  } else if (needsNames.length > 0) {
    summaryHTML = `<strong>${esc(listNames(needsNames))}</strong> <span class="alert-word">need${needsNames.length === 1 ? "s" : ""} a check-in</span> today.`;
  } else {
    summaryHTML = `Everyone is on track today. ${members.length ? "Nice steady rhythm across the circle." : ""}`;
  }

  const briefText = state.briefs[circle.id];
  const briefVisible = state.showBrief[circle.id] && briefText;

  // Needs you cards (at most 1 per person)
  const attnHTML = alerts.length
    ? alerts
        .map((a) => {
          const m = members.find((x) => x.id === a.member_id) || { id: a.member_id, name: a.member_name, avatar_bg: "#FCEBE4", lang_code: a.member_lang, today_totals: {}, targets: {} };
          const exp = V.explainAlert(a, m);
          const composerOpen = state.openComposerMemberId === m.id;
          const draftText = state.composerDrafts[m.id] ?? exp.message;
          const sent = state.sentInline[m.id];
          const sentKey = sent ? registerSpeech(`inline-${m.id}`, sent.translated_text, sent.target_lang, sent.audio_b64) : null;
          const langLbl = V.langLabel(m.lang_code);

          return `
            <article class="attn" data-member="${m.id}">
              ${V.avatar(m)}
              <div>
                <div class="attn-who">
                  <b>${esc(a.member_name)}</b>
                  <span class="lang">${esc(langLbl)}</span>
                  <span class="status alert">Needs you</span>
                </div>
                <p class="attn-head">${esc(exp.head)}</p>
                <p class="attn-analogy">${esc(exp.analogy)}</p>
                <details class="why">
                  <summary>${V.icon("chev", "sm")} Why was this flagged?</summary>
                  <div class="why-body">
                    ${V.prismBars(m.last_prism || { immediate_concern: a.concern_prob, urgency_score: a.urgency_score, risk_category: a.risk_category, risk_probabilities: a.probabilities })}
                  </div>
                </details>
              </div>
              <div class="attn-actions">
                <button class="btn primary" data-act="toggle-composer" data-member="${m.id}">
                  ${V.icon("mic", "sm")} Send voice note in ${esc(langLbl)}
                </button>
                <div style="display:flex;gap:6px;justify-content:space-between;">
                  <button class="btn ghost sm" data-act="open-drawer" data-member="${m.id}">View details</button>
                  <button class="btn ghost sm" data-act="resolve-alert" data-alert="${a.id}">${V.icon("check", "sm")} Done</button>
                </div>
              </div>
              ${
                composerOpen
                  ? `
                <div class="composer-inline">
                  <label class="f" for="inlineTxt-${m.id}">Write in English — translated to ${esc(langLbl)} and spoken warmly</label>
                  <textarea id="inlineTxt-${m.id}" rows="3" data-draft-member="${m.id}">${esc(draftText)}</textarea>
                  <div class="composer-row">
                    <label class="small muted" style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                      <input type="checkbox" id="inlineVoice-${m.id}" checked /> Include spoken voice note
                    </label>
                    <div style="display:flex;gap:8px;">
                      <button class="btn ghost sm" data-act="toggle-composer" data-member="${m.id}">Cancel</button>
                      <button class="btn primary sm" data-act="send-inline-nudge" data-circle="${circle.id}" data-member="${m.id}">
                        ${V.icon("send", "sm")} Translate & send
                      </button>
                    </div>
                  </div>
                  ${
                    sent
                      ? `
                    <div class="sent">
                      <button class="btn icon sm" data-act="play-speech" data-key="${sentKey}" title="Play voice note">${V.icon("play", "sm")}</button>
                      <div>
                        <div class="tiny faint" style="font-weight:600;">Sent in ${esc(V.langLabel(sent.target_lang))}</div>
                        <p>${esc(sent.translated_text)}</p>
                      </div>
                    </div>`
                      : ""
                  }
                </div>`
                  : ""
              }
            </article>`;
        })
        .join("")
    : `<div class="allclear">${V.icon("check")} Everything looks calm and steady today. No one needs urgent attention.</div>`;

  // Everyone list
  const peopleRows = members
    .map((m) => {
      const st = V.statusOf(m, alerts);
      const t = m.today_totals || {};
      const g = m.targets || {};
      const sugOver = (t.sugar_g || 0) > (g.sugar_g || 999);
      return `
        <button class="person" data-act="open-drawer" data-member="${m.id}">
          <div class="person-id">
            ${V.avatar(m)}
            <div style="min-width:0;">
              <b>${esc(m.name)}</b>
              <span>${esc(V.langLabel(m.lang_code))} · ${esc(m.last_meal_name || "No meals yet")}</span>
            </div>
          </div>
          <span class="status ${st.key}">${st.label}</span>
          ${V.miniMeter("Calories", t.calories, g.calories, "")}
          ${V.miniMeter("Protein", t.protein_g, g.protein_g, "protein")}
          ${V.miniMeter("Sugar", t.sugar_g, g.sugar_g, sugOver ? "alert" : "watch")}
          <span class="streak">${V.icon("flame", "sm")} ${m.streak_days}d</span>
          <span class="chev faint">${V.icon("chev", "sm")}</span>
        </button>`;
    })
    .join("");

  // Weekly Standing — COACH MODE ONLY (never rank family members against each other!)
  const standingHTML =
    circle.persona_type === "trainer"
      ? `
      <section class="section">
        <div class="section-h">
          <h2>Weekly standing</h2>
          <span class="small faint">Consistency & logged meals</span>
        </div>
        <div class="people">
          ${[...members]
            .sort((a, b) => b.xp - a.xp)
            .map(
              (m, idx) => `
            <div class="rank">
              <span class="rank-n">${idx + 1}</span>
              <div class="person-id">
                ${V.avatar(m, "sm")}
                <div><b>${esc(m.name)}</b><span class="small muted">${esc(m.role_label)}</span></div>
              </div>
              <span class="streak">${V.icon("flame", "sm")} ${m.streak_days}d</span>
              <span class="small muted" style="font-variant-numeric:tabular-nums;min-width:68px;text-align:right;">${V.fmt(m.xp)} pts</span>
            </div>`
            )
            .join("")}
        </div>
      </section>`
      : "";

  root.innerHTML = `
    <div class="page">
      <div class="eyebrow">${esc(circle.name)}</div>
      <h1 class="greeting">${timeGreeting()}, ${esc(overseerFirst)}.</h1>
      <p class="summary">${summaryHTML}</p>

      <div class="brief">
        <button class="btn sm" data-act="toggle-brief" data-circle="${circle.id}">
          ${V.icon("spark", "sm")} ${briefVisible ? "Hide brief" : briefText ? "Show brief" : "Read today's summary"}
        </button>
      </div>
      ${briefVisible ? `<div class="brief-out">${esc(briefText)}</div>` : ""}

      <section class="section">
        <div class="section-h">
          <h2>Needs you${alerts.length ? `<span class="count alert">${alerts.length}</span>` : ""}</h2>
          ${alerts.length ? `<span class="small faint">One nudge is usually enough</span>` : ""}
        </div>
        ${attnHTML}
      </section>

      <section class="section">
        <div class="section-h">
          <h2>Everyone</h2>
          <span class="small faint">Select anyone to see their day</span>
        </div>
        <div class="people">
          <div class="people-head">
            <span>Person</span>
            <span>Today</span>
            <span>Calories</span>
            <span>Protein</span>
            <span>Sugar</span>
            <span>Streak</span>
            <span></span>
          </div>
          ${peopleRows}
        </div>
      </section>

      ${standingHTML}
    </div>
  `;
}

// ─── Right-Side Member Drawer ───────────────────────────────────────────────

async function openDrawer(memberId) {
  state.drawerMemberId = memberId;
  document.getElementById("scrim").classList.add("open");
  const drawer = document.getElementById("drawer");
  drawer.classList.add("open");
  drawer.setAttribute("aria-hidden", "false");
  drawer.innerHTML = `
    <div class="drawer-top">
      <div style="flex:1;"><div class="skeleton" style="width:180px;height:24px;"></div></div>
      <button class="btn icon sm" data-act="close-drawer" aria-label="Close">${V.icon("x", "sm")}</button>
    </div>
    <div class="drawer-body"><div class="block"><div class="skeleton" style="height:80px;"></div></div></div>`;

  try {
    state.drawerDetail = await api(`/api/members/${memberId}`);
    state.sliderDays = state.drawerDetail.streak_days || 7;
    if (state.drawerMemberId === memberId) renderDrawer();
  } catch (e) {
    toast(e.message, true);
    closeDrawer();
  }
}

function closeDrawer() {
  state.drawerMemberId = null;
  state.drawerDetail = null;
  document.getElementById("scrim")?.classList.remove("open");
  const drawer = document.getElementById("drawer");
  if (drawer) {
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
  }
}

function renderDrawer() {
  const drawer = document.getElementById("drawer");
  const m = state.drawerDetail;
  if (!drawer || !m) return;

  const circle = state.bootstrap?.circles.find((c) => c.id === m.circle_id) || currentCircle();
  const alerts = state.bootstrap?.active_alerts || [];
  const st = V.statusOf(m, alerts);
  const langLbl = V.langLabel(m.lang_code);
  const analogyText = m.last_analogy_quote || V.rarity(m.streak_days).story;
  const analogyKey = registerSpeech(`drawer-analogy-${m.id}`, analogyText, m.lang_code);
  const rar = V.rarity(state.sliderDays);

  const waterGlasses = (m.water_ml / 250).toFixed(1).replace(/\.0$/, "");
  const waterTargetGlasses = Math.max(1, Math.round((m.targets.water_ml || 2500) / 250));

  const mealsHTML = (m.today_meals || []).length
    ? m.today_meals
        .map((meal) => {
          const isExact = meal.precision_mode === "exact";
          const cheersGiven = new Set((meal.cheers || []).map((c) => c.emoji));
          return `
            <div class="meal">
              ${meal.photo_thumb_b64 ? `<img src="data:image/jpeg;base64,${meal.photo_thumb_b64}" alt="" />` : `<div class="meal-time">${esc(meal.meal_type)}</div>`}
              <div class="meal-main">
                <b>${esc(meal.meal_name)}<span class="tag ${isExact ? "exact" : "est"}">${isExact ? "Exact" : "Estimate"}</span></b>
                <span>${V.fmt(meal.totals.calories)} kcal · ${V.r0(meal.totals.protein_g)} g protein · ${V.r0(meal.totals.sugar_g)} g sugar</span>
              </div>
              <div class="cheers">
                ${["❤️", "👏", "💧"]
                  .map(
                    (em) =>
                      `<button class="cheer ${cheersGiven.has(em) ? "given" : ""}" data-act="cheer" data-member="${m.id}" data-meal="${meal.id}" data-emoji="${em}" title="Send encouragement">${em}</button>`
                  )
                  .join("")}
              </div>
            </div>`;
        })
        .join("")
    : `<p class="muted small">Nothing logged yet today.</p>`;

  const supps = m.last_supplements || [];
  const suppsHTML = supps.length
    ? supps
        .map(
          (s) => `
        <div class="supp">
          <b>${esc(s.name)}</b>
          <p>${esc(s.why_needed)}</p>
          <p class="food">Food first: ${esc(s.food_first_indian_option)}</p>
          ${s.timing_tip ? `<p class="tiny faint">${esc(s.timing_tip)}${s.caution_note ? ` · ${esc(s.caution_note)}` : ""}</p>` : ""}
        </div>`
        )
        .join("")
    : `<p class="muted small">No supplement suggestions generated yet. Use "Update plan" to tailor Indian food-first options to the last 7 days.</p>`;

  const nudgesHTML = (m.nudges || [])
    .slice(0, 4)
    .map((n) => {
      const k = registerSpeech(`dn-${n.id}`, n.translated_text, n.target_lang, n.audio_b64);
      return `
        <div class="msg">
          <div class="orig">${esc(n.original_text)}</div>
          <div class="trans">${esc(n.translated_text)}</div>
          <div class="msg-foot">
            <span class="tiny faint">${esc(n.sender_name)} · ${esc(V.langLabel(n.target_lang))}</span>
            <button class="btn ghost sm" data-act="play-speech" data-key="${k}">${V.icon("play", "sm")} Play</button>
          </div>
        </div>`;
    })
    .join("");

  const chalsHTML = (m.challenges || []).length
    ? m.challenges
        .map((c) => {
          const pct = Math.min(100, Math.round((c.current_count / Math.max(c.target_count, 1)) * 100));
          return `
            <div class="chal">
              <div class="chal-top"><b>${esc(c.title)}</b><span>${c.current_count}/${c.target_count}${c.status === "completed" ? " · Done" : ""}</span></div>
              <div class="track"><div class="fill ${c.status === "completed" ? "ok" : ""}" style="width:${pct}%"></div></div>
            </div>`;
        })
        .join("")
    : `<p class="muted small">No goals assigned yet.</p>`;

  drawer.innerHTML = `
    <div class="drawer-top">
      ${V.avatar(m, "lg")}
      <div style="flex:1;min-width:0;">
        <h2>${esc(m.name)}</h2>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px;">
          <span class="status ${st.key}">${st.label}</span>
          <span class="lang">${esc(langLbl)}</span>
          <span class="small muted">${esc(m.diet_type)}</span>
        </div>
      </div>
      <button class="btn sm" data-act="open-member-app" data-member="${m.id}">Open app</button>
      <button class="btn icon sm" data-act="close-drawer" aria-label="Close">${V.icon("x", "sm")}</button>
    </div>

    <div class="drawer-body">
      <div class="block">
        <h3>In plain words <button class="btn ghost sm" data-act="refresh-analogy" data-member="${m.id}">${V.icon("refresh", "sm")} Refresh</button></h3>
        <p class="headline">${esc(analogyText)}</p>
        <button class="btn sm" data-act="play-speech" data-key="${analogyKey}">${V.icon("vol", "sm")} Read aloud in ${esc(langLbl)}</button>
      </div>

      <div class="block">
        <h3>Today <span class="faint small" style="text-transform:none;letter-spacing:0;font-weight:500;">${waterGlasses} of ${waterTargetGlasses} glasses of water</span></h3>
        ${V.meters(m)}
      </div>

      <div class="block">
        <h3>Meals today</h3>
        ${mealsHTML}
      </div>

      <div class="block">
        <h3>Consistency streak <span class="streak">${V.icon("flame", "sm")} ${m.streak_days} days</span></h3>
        <div class="coins" id="drawerCoins">${V.coins(state.sliderDays)}</div>
        <div class="odds" id="drawerOdds">${esc(rar.label)}</div>
        <p class="odds-story" id="drawerOddsStory">${esc(rar.story)}</p>
        <input type="range" id="drawerSlider" min="1" max="60" value="${state.sliderDays}" aria-label="Explore streak length" />
        <div class="range-lbl"><span>1 day</span><span id="drawerSliderDays">What if ${state.sliderDays} days?</span><span>60 days</span></div>
      </div>

      <div class="block">
        <h3>Last 7 days</h3>
        ${V.barChart(m.history_7d || [], "calories", m.targets.calories || 2000, "Calories", " kcal")}
        ${V.barChart(m.history_7d || [], "protein_g", m.targets.protein_g || 80, "Protein", " g")}
      </div>

      <div class="block">
        <h3>Health check & food-first plan
          <button class="btn ghost sm" data-act="run-prism" data-member="${m.id}">${V.icon("refresh", "sm")} Re-check</button>
        </h3>
        <details class="why" style="margin-top:0;margin-bottom:16px;">
          <summary>${V.icon("chev", "sm")} See assessment breakdown</summary>
          <div class="why-body">${V.prismBars(m.last_prism)}</div>
        </details>
        ${suppsHTML}
        <div style="margin-top:14px;">
          <button class="btn sm" data-act="refresh-supps" data-member="${m.id}">${V.icon("spark", "sm")} Update 7-day plan</button>
        </div>
        <p class="disclaimer">${esc(m.medical_disclaimer)}</p>
      </div>

      <div class="block">
        <h3>Send a voice note</h3>
        <textarea id="drawerNudgeTxt" class="field" rows="3" placeholder="Write in English — we'll translate it to ${esc(langLbl)} and read it warmly."></textarea>
        <div class="composer-row">
          <label class="small muted" style="display:flex;align-items:center;gap:8px;cursor:pointer;">
            <input type="checkbox" id="drawerNudgeVoice" checked /> Speak it in ${esc(langLbl)}
          </label>
          <button class="btn primary sm" data-act="send-drawer-nudge" data-circle="${m.circle_id}" data-member="${m.id}" data-sender="${esc(circle?.overseer_name || "Guardian")}">
            ${V.icon("send", "sm")} Send in ${esc(langLbl)}
          </button>
        </div>
        ${nudgesHTML ? `<div style="margin-top:12px;">${nudgesHTML}</div>` : ""}
      </div>

      <div class="block">
        <h3>Goals</h3>
        ${chalsHTML}
        <details class="why">
          <summary>${V.icon("plus", "sm")} Assign a new goal</summary>
          <div class="why-body">
            <div class="form-grid">
              <div class="full">
                <label class="f" for="newChalTitle">Goal</label>
                <input id="newChalTitle" class="field" placeholder="e.g., 15-minute walk after dinner" />
              </div>
              <div>
                <label class="f" for="newChalTarget">Times to hit</label>
                <input id="newChalTarget" type="number" class="field" value="3" min="1" max="30" />
              </div>
              <div>
                <label class="f" for="newChalTip">Short tip (optional)</label>
                <input id="newChalTip" class="field" placeholder="Keep shoes near the door" />
              </div>
            </div>
            <div style="margin-top:12px;display:flex;justify-content:flex-end;">
              <button class="btn primary sm" data-act="add-challenge" data-circle="${m.circle_id}" data-member="${m.id}">Assign goal</button>
            </div>
          </div>
        </details>
      </div>
    </div>
  `;

  const slider = document.getElementById("drawerSlider");
  if (slider) {
    slider.oninput = () => {
      state.sliderDays = Number(slider.value);
      const r = V.rarity(state.sliderDays);
      document.getElementById("drawerCoins").innerHTML = V.coins(state.sliderDays);
      document.getElementById("drawerOdds").textContent = r.label;
      document.getElementById("drawerOddsStory").textContent = r.story;
      document.getElementById("drawerSliderDays").textContent = `What if ${state.sliderDays} days?`;
    };
  }
}

// ─── Voice-First Member App ─────────────────────────────────────────────────

function renderMemberApp(root) {
  const m = state.memberDetail;
  if (!m) {
    root.innerHTML = `<div class="app"><div class="skeleton" style="height:40px;width:220px;"></div></div>`;
    return;
  }

  const members = state.bootstrap.members || [];
  const t = m.today_totals || {};
  const g = m.targets || {};
  const fn = V.firstName(m.name);

  const cal = V.r0(t.calories), calT = V.r0(g.calories) || 1;
  const p = V.r0(t.protein_g), pT = V.r0(g.protein_g) || 1;
  const s = V.r0(t.sugar_g), sT = V.r0(g.sugar_g) || 1;
  const sOver = s > sT;
  const pGap = Math.max(0, pT - p);

  const latestNudge = (m.nudges || [])[0];
  const latestKey = latestNudge
    ? registerSpeech(`vn-${latestNudge.id}`, latestNudge.translated_text, latestNudge.target_lang, latestNudge.audio_b64)
    : null;

  const opts = members
    .map((x) => `<option value="${x.id}" ${x.id === m.id ? "selected" : ""}>${esc(x.name)} (${esc(V.langLabel(x.lang_code))})</option>`)
    .join("");

  const bubbles = (m.chat_messages || [])
    .map((c, idx) => {
      const k = c.role === "assistant" ? registerSpeech(`chat-${c.id || idx}`, c.content, m.lang_code) : null;
      return `
        <div class="bubble ${c.role}">
          ${c.meta?.photo_thumb_b64 ? `<img src="data:image/jpeg;base64,${c.meta.photo_thumb_b64}" alt="Meal photo" />` : ""}
          <div>${esc(c.content)}</div>
          ${c.role === "assistant" ? `<button class="listen" data-act="play-speech" data-key="${k}">${V.icon("vol", "sm")} Listen</button>` : ""}
        </div>`;
    })
    .join("");

  const draft = m.pending_draft;
  const draftHTML = draft
    ? `
      <div class="draft">
        <div class="draft-h">
          <b>${esc(draft.meal_name)}</b>
          <span class="tag ${draft.precision_mode === "exact" ? "exact" : "est"}">${draft.precision_mode === "exact" ? "Exact" : "Estimate"}</span>
        </div>
        <div class="draft-items">
          ${(draft.items || [])
            .map((it) => `<div class="draft-item"><span>${esc(it.name)} <span class="faint">(${esc(it.quantity)})</span></span><span>${V.r0(it.calories)} kcal</span></div>`)
            .join("")}
        </div>
        <div class="draft-total">
          <div><b>${V.r0(draft.totals.calories)}</b><span>kcal</span></div>
          <div><b>${V.r0(draft.totals.protein_g)}g</b><span>Protein</span></div>
          <div><b>${V.r0(draft.totals.carbs_g)}g</b><span>Carbs</span></div>
          <div><b>${V.r0(draft.totals.sugar_g)}g</b><span>Sugar</span></div>
        </div>
        ${draft.follow_up_question ? `<div class="draft-q"><b>Optional detail:</b> ${esc(draft.follow_up_question)} Just reply below, or log as is.</div>` : ""}
        <button class="btn primary" style="width:100%;" data-act="confirm-draft" data-member="${m.id}">
          ${V.icon("check", "sm")} Log meal
        </button>
      </div>`
    : "";

  const winHTML = state.recentWin
    ? `
      <div class="win ${state.recentWin.alert ? "alert" : ""}">
        ${V.icon(state.recentWin.alert ? "heart" : "check", "lg")}
        <div>
          <b>${state.recentWin.alert ? "Logged — we let your guardian know" : `Logged. ${state.recentWin.streak}-day streak!`}</b>
          <div class="small muted">${esc(state.recentWin.mealName)}${state.recentWin.alert ? " · Take it easy and have some water." : ` · That's ${V.rarity(state.recentWin.streak).label} consistency.`}</div>
        </div>
      </div>`
    : "";

  const activeChals = (m.challenges || []).filter((c) => c.status === "active");
  const goalsHTML = activeChals.length
    ? `
      <div class="app-section">
        <h3>Your goals</h3>
        ${activeChals
          .map((c) => {
            const pct = Math.min(100, Math.round((c.current_count / Math.max(c.target_count, 1)) * 100));
            return `
              <div class="block" style="padding:14px 16px;margin-bottom:10px;">
                <div class="chal-top"><b>${esc(c.title)}</b><span>${c.current_count}/${c.target_count}</span></div>
                <div class="track" style="margin-bottom:10px;"><div class="fill ok" style="width:${pct}%"></div></div>
                <button class="btn sm" data-act="progress-chal" data-chal="${c.id}">+1 Done</button>
              </div>`;
          })
          .join("")}
      </div>`
    : "";

  root.innerHTML = `
    <div class="app">
      <div class="app-top">
        <div class="viewing">
          <span>Viewing as</span>
          <select id="memberSwitch" aria-label="Choose member">${opts}</select>
        </div>
        <button class="btn sm" data-act="add-water" data-member="${m.id}">+250 ml water</button>
      </div>

      <h1 class="hello">${esc(V.hello(m.lang_code))}, ${esc(fn)}.</h1>
      <p class="hello-sub">Tell me what you ate. Speak, type, or snap a photo.</p>

      <div class="today-strip">
        <div class="ts">
          <div class="lbl">Calories</div>
          <div class="val">${V.fmt(cal)}<small> / ${V.fmt(calT)}</small></div>
          <div class="track"><div class="fill" style="width:${Math.min(100, (cal / calT) * 100)}%"></div></div>
          <div class="cap">${cal <= calT ? `${V.fmt(calT - cal)} left` : `${V.fmt(cal - calT)} over`}</div>
        </div>
        <div class="ts">
          <div class="lbl">Protein</div>
          <div class="val">${p}g<small> / ${pT}g</small></div>
          <div class="track"><div class="fill protein" style="width:${Math.min(100, (p / pT) * 100)}%"></div></div>
          <div class="cap">${pGap > 0 ? `≈ ${Math.ceil(pGap / 6)} eggs left` : "Goal met"}</div>
        </div>
        <div class="ts">
          <div class="lbl">Sugar</div>
          <div class="val">${s}g<small> / ${sT}g</small></div>
          <div class="track"><div class="fill ${sOver ? "alert" : "watch"}" style="width:${Math.min(100, (s / sT) * 100)}%"></div></div>
          <div class="cap ${sOver ? "alert" : ""}">${V.r0(s / 4)} sugar cubes</div>
        </div>
      </div>

      ${
        latestNudge
          ? `
        <div class="voicenote">
          <button class="play" data-act="play-speech" data-key="${latestKey}" aria-label="Play voice note">${V.icon("play")}</button>
          <div>
            <div class="from">Message from ${esc(V.firstName(latestNudge.sender_name))}</div>
            <p>${esc(latestNudge.translated_text)}</p>
          </div>
        </div>`
          : ""
      }

      <div class="thread" id="thread">
        ${bubbles}
        ${state.thinking ? `<div class="typing" aria-label="Thinking"><i></i><i></i><i></i></div>` : ""}
        ${draftHTML}
        ${winHTML}
      </div>

      ${goalsHTML}
    </div>

    <div class="dock">
      <div class="dock-inner">
        <div class="chips">
          <button class="chip" data-act="chip" data-text="Maine subah 2 paneer paratha, dahi aur chai khaya">2 paneer paratha & chai</button>
          <button class="chip" data-act="chip" data-text="3 gulab jamun and sweet lassi">3 gulab jamun & lassi</button>
          <button class="chip" data-act="chip" data-text="180g grilled chicken breast, 150g rice and 100g broccoli">180g chicken, rice & broccoli</button>
        </div>
        <div class="dock-row">
          <input id="memberInput" placeholder="What did you eat?" aria-label="What did you eat?" />
          <label class="btn icon ghost" title="Take or upload a photo" style="cursor:pointer;">
            ${V.icon("camera")}
            <input id="memberPhoto" type="file" accept="image/*" class="hidden" />
          </label>
          <button class="btn icon ghost" data-act="send-member" aria-label="Send">${V.icon("send")}</button>
          <button class="mic ${state.recording ? "rec" : ""}" id="micBtn" data-act="toggle-mic" aria-label="${state.recording ? "Stop recording" : "Speak what you ate"}">
            ${V.icon(state.recording ? "stop" : "mic", "lg")}
          </button>
        </div>
        <div class="dock-hint ${state.recording ? "rec" : ""}" id="dockHint">
          ${state.recording ? "Listening… tap stop when you finish speaking." : m.lang_code === "en-IN" ? "Speak in English, Hinglish, or any Indian language." : `Speak in ${esc(V.langLabel(m.lang_code))}, Hinglish, or English.`}
        </div>
      </div>
    </div>
  `;

  const sel = document.getElementById("memberSwitch");
  if (sel) {
    sel.onchange = async () => {
      state.memberId = Number(sel.value);
      state.recentWin = null;
      state.memberDetail = await api(`/api/members/${state.memberId}`);
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  }
  const inp = document.getElementById("memberInput");
  if (inp) {
    inp.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        sendMemberText(inp.value);
      }
    };
  }
  const photo = document.getElementById("memberPhoto");
  if (photo) {
    photo.onchange = () => uploadMemberPhoto(photo);
  }
}

// ─── Actions ────────────────────────────────────────────────────────────────

async function playSpeech(key) {
  const item = state.speakRegistry.get(key);
  if (!item) return;
  if (item.audio_b64) {
    A.playBase64Wav(item.audio_b64);
    return;
  }
  toast(`Preparing audio in ${V.langLabel(item.lang)}…`);
  try {
    const res = await api("/api/voice/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: item.text, language_code: item.lang || "en-IN" }),
    });
    item.audio_b64 = res.audio_b64;
    A.playBase64Wav(res.audio_b64);
  } catch (e) {
    toast(e.message, true);
  }
}

async function sendNudgeRequest(circleId, memberId, senderName, text, synthesizeVoice) {
  const clean = (text || "").trim();
  if (!clean) {
    toast("Write a short message first.", true);
    return null;
  }
  const res = await api(`/api/circles/${circleId}/nudges`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      member_id: memberId,
      sender_name: senderName,
      text: clean,
      source_lang: "en-IN",
      tone: "warm",
      synthesize_voice: synthesizeVoice,
    }),
  });
  if (res.audio_b64) A.playBase64Wav(res.audio_b64);
  toast(`Sent in ${V.langLabel(res.target_lang)}.`);
  return res;
}

async function sendMemberText(text, source = "text", lang = "auto") {
  const clean = (text || "").trim();
  if (!clean || !state.memberId || state.thinking) return;
  state.thinking = true;
  state.recentWin = null;
  // Optimistically show user message
  state.memberDetail.chat_messages = [...(state.memberDetail.chat_messages || []), { role: "user", content: clean, lang_code: state.memberDetail.lang_code, meta: {} }];
  render();
  window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });

  try {
    const res = await api(`/api/members/${state.memberId}/agent/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: clean, language_code: lang, source }),
    });
    state.memberDetail = res.member;
    if (res.logged_result) {
      const g = res.logged_result.gamification;
      state.recentWin = {
        mealName: res.logged_result.meal.meal_name,
        xp: g.xp_gained,
        streak: g.streak_days,
        alert: Boolean(res.logged_result.prism?.alert_created),
      };
    }
    state.bootstrap = await api("/api/bootstrap");
  } catch (e) {
    toast(e.message, true);
    state.memberDetail = await api(`/api/members/${state.memberId}`);
  } finally {
    state.thinking = false;
    render();
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  }
}

async function uploadMemberPhoto(input) {
  const file = input.files?.[0];
  if (!file || !state.memberId) return;
  state.thinking = true;
  state.recentWin = null;
  render();
  const fd = new FormData();
  fd.append("file", file);
  fd.append("caption", document.getElementById("memberInput")?.value || "");
  try {
    const res = await api(`/api/members/${state.memberId}/agent/photo`, { method: "POST", body: fd });
    state.memberDetail = res.member;
    toast("Photo read — check the estimate below.");
  } catch (e) {
    toast(e.message, true);
  } finally {
    state.thinking = false;
    input.value = "";
    render();
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  }
}

async function toggleMic() {
  if (!state.recording) {
    try {
      await A.startRecording();
      state.recording = true;
      render();
    } catch (e) {
      toast(e.message, true);
    }
    return;
  }

  state.recording = false;
  const btn = document.getElementById("micBtn");
  const hint = document.getElementById("dockHint");
  if (btn) btn.classList.remove("rec");
  if (hint) {
    hint.classList.remove("rec");
    hint.textContent = "Listening complete — turning speech into text…";
  }
  try {
    const wav = await A.stopRecording();
    if (!wav) return;
    const fd = new FormData();
    fd.append("file", wav, "meal.wav");
    fd.append("language_code", "unknown");
    fd.append("mode", "transcribe");
    const stt = await api("/api/voice/transcribe", { method: "POST", body: fd });
    if (!stt.transcript) {
      toast("Didn't catch that — try speaking a little closer.", true);
      render();
      return;
    }
    await sendMemberText(stt.transcript, "voice", stt.language_code || "auto");
  } catch (e) {
    toast(e.message, true);
    render();
  }
}

// ─── Modals: Add Person & Sarvam Transparency ───────────────────────────────

function openModal(html) {
  document.getElementById("modal").innerHTML = html;
  document.getElementById("modalScrim").classList.add("open");
}

function closeModal() {
  document.getElementById("modalScrim").classList.remove("open");
}

function openAddModal() {
  const langs = state.bootstrap?.languages || {};
  const opts = Object.entries(langs)
    .map(([code, meta]) => `<option value="${esc(code)}">${esc(meta.name)} (${esc(meta.native)})</option>`)
    .join("");
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:18px;">
      <div>
        <h2>Add a person</h2>
        <p class="muted small">To ${esc(currentCircle()?.name || "this circle")}</p>
      </div>
      <button class="btn icon sm" data-act="close-modal" aria-label="Close">${V.icon("x", "sm")}</button>
    </div>
    <form id="addPersonForm">
      <div class="form-grid">
        <div>
          <label class="f" for="apName">Name</label>
          <input id="apName" class="field" required placeholder="e.g., Dadi (Kamla)" />
        </div>
        <div>
          <label class="f" for="apRole">Relationship or goal</label>
          <input id="apRole" class="field" placeholder="e.g., Grandmother · 72" />
        </div>
        <div>
          <label class="f" for="apAge">Age</label>
          <input id="apAge" type="number" class="field" value="35" min="3" max="110" />
        </div>
        <div>
          <label class="f" for="apLang">Language</label>
          <select id="apLang" class="field">${opts}</select>
        </div>
        <div>
          <label class="f" for="apDiet">Diet</label>
          <select id="apDiet" class="field">
            <option>Vegetarian</option>
            <option>Eggetarian</option>
            <option>Non-Vegetarian</option>
            <option>Vegan</option>
          </select>
        </div>
        <div>
          <label class="f" for="apCal">Daily calories</label>
          <input id="apCal" type="number" class="field" value="1950" />
        </div>
        <div>
          <label class="f" for="apProt">Daily protein (g)</label>
          <input id="apProt" type="number" class="field" value="80" />
        </div>
        <div>
          <label class="f" for="apCond">Health notes</label>
          <input id="apCond" class="field" placeholder="e.g., Diabetes, knee care" />
        </div>
        <div class="full">
          <label class="f" for="apGoal">Focus</label>
          <input id="apGoal" class="field" placeholder="e.g., Steady evening sugar & gentle protein" />
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:20px;">
        <button type="button" class="btn ghost" data-act="close-modal">Cancel</button>
        <button type="submit" class="btn primary">Add person</button>
      </div>
    </form>
  `);

  document.getElementById("addPersonForm").onsubmit = async (e) => {
    e.preventDefault();
    const cal = Number(document.getElementById("apCal").value || 1950);
    const prot = Number(document.getElementById("apProt").value || 80);
    try {
      const created = await api("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          circle_id: currentCircle().id,
          name: document.getElementById("apName").value.trim(),
          role_label: document.getElementById("apRole").value.trim() || "Member",
          age: Number(document.getElementById("apAge").value || 35),
          lang_code: document.getElementById("apLang").value || "en-IN",
          diet_type: document.getElementById("apDiet").value,
          conditions: document.getElementById("apCond").value.trim(),
          goal: document.getElementById("apGoal").value.trim() || "Balanced everyday nutrition",
          calories: cal,
          protein_g: prot,
          carbs_g: Math.round((cal * 0.48) / 4),
          fat_g: Math.round((cal * 0.28) / 9),
          fiber_g: 28,
          sugar_g: 35,
          water_ml: 2500,
        }),
      });
      closeModal();
      toast(`Added ${created.name}.`);
      await loadBootstrap(true);
    } catch (err) {
      toast(err.message, true);
    }
  };
}

async function openTelemetryModal() {
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;">
      <div>
        <h2>Powered by Sarvam AI</h2>
        <p class="muted small">Six models working together behind the scenes.</p>
      </div>
      <button class="btn icon sm" data-act="close-modal" aria-label="Close">${V.icon("x", "sm")}</button>
    </div>
    <div id="telBody"><div class="skeleton" style="height:120px;"></div></div>
  `);
  try {
    const data = await api("/api/telemetry");
    const prodHTML = (data.integrated_products || [])
      .map((p) => {
        const s = (data.summary || []).find((x) => x.product === p.name);
        return `
          <div class="tel-row">
            <div style="display:flex;justify-content:space-between;gap:10px;">
              <b>${esc(p.name)}</b>
              <span class="${s ? "tel-ok" : "faint"}">${s ? `${s.calls} calls · ${s.avg_latency_ms} ms avg` : "Ready"}</span>
            </div>
            <div class="muted tiny"><code>${esc(p.model)}</code> — ${esc(p.role)}</div>
          </div>`;
      })
      .join("");
    const logsHTML = (data.logs || [])
      .slice(0, 12)
      .map(
        (l) => `
          <div class="tel-row">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <span><b>${esc(l.product)}</b> · <code>${esc(l.model)}</code></span>
              <span class="${l.status_code === 200 ? "tel-ok" : "tel-bad"}">${l.status_code} · ${l.latency_ms} ms</span>
            </div>
            <div class="tiny faint">${esc(l.endpoint)} — ${esc(l.summary)}</div>
          </div>`
      )
      .join("");
    document.getElementById("telBody").innerHTML = `
      ${prodHTML}
      <h3 class="eyebrow" style="margin:20px 0 8px;">Recent live calls</h3>
      ${logsHTML || `<p class="muted small">Log a meal or send a voice note to see live API calls here.</p>`}
    `;
  } catch (e) {
    document.getElementById("telBody").innerHTML = `<p class="muted">${esc(e.message)}</p>`;
  }
}

// ─── Global Click & Input Delegation ────────────────────────────────────────

document.addEventListener("input", (e) => {
  const mId = e.target.dataset?.draftMember;
  if (mId) state.composerDrafts[Number(mId)] = e.target.value;
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeDrawer();
    closeModal();
  }
});

document.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const act = btn.dataset.act;

  try {
    if (act === "open-drawer") {
      await openDrawer(Number(btn.dataset.member));
    } else if (act === "close-drawer") {
      closeDrawer();
    } else if (act === "close-modal") {
      closeModal();
    } else if (act === "open-member-app") {
      state.memberId = Number(btn.dataset.member);
      await switchMode("member");
    } else if (act === "play-speech") {
      await playSpeech(btn.dataset.key);
    } else if (act === "toggle-brief") {
      const cid = Number(btn.dataset.circle);
      if (state.briefs[cid]) {
        state.showBrief[cid] = !state.showBrief[cid];
        render();
        return;
      }
      btn.disabled = true;
      btn.innerHTML = `<span class="spin dark"></span> Writing…`;
      const res = await api(`/api/circles/${cid}/brief`, { method: "POST" });
      state.briefs[cid] = res.brief;
      state.showBrief[cid] = true;
      render();
    } else if (act === "toggle-composer") {
      const mid = Number(btn.dataset.member);
      state.openComposerMemberId = state.openComposerMemberId === mid ? null : mid;
      render();
    } else if (act === "send-inline-nudge") {
      const cid = Number(btn.dataset.circle);
      const mid = Number(btn.dataset.member);
      const circle = currentCircle();
      const txt = document.getElementById(`inlineTxt-${mid}`)?.value || "";
      const voice = Boolean(document.getElementById(`inlineVoice-${mid}`)?.checked);
      btn.disabled = true;
      btn.innerHTML = `<span class="spin"></span> Sending…`;
      const res = await sendNudgeRequest(cid, mid, circle?.overseer_name || "Guardian", txt, voice);
      if (res) {
        state.sentInline[mid] = res;
        state.bootstrap = await api("/api/bootstrap");
      }
      render();
    } else if (act === "resolve-alert") {
      const aid = Number(btn.dataset.alert);
      await api(`/api/alerts/${aid}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "resolved" }),
      });
      toast("Marked done.");
      await loadBootstrap(true);
    } else if (act === "cheer") {
      const mid = Number(btn.dataset.member);
      const mealId = Number(btn.dataset.meal);
      const emoji = btn.dataset.emoji;
      await api(`/api/members/${mid}/meals/${mealId}/cheer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji, by: currentCircle()?.overseer_name || "Guardian" }),
      });
      toast(`Sent ${emoji}`);
      await loadBootstrap(true);
    } else if (act === "refresh-analogy") {
      const mid = Number(btn.dataset.member);
      btn.disabled = true;
      btn.innerHTML = `<span class="spin dark"></span>`;
      await api(`/api/members/${mid}/analogies/refresh`, { method: "POST" });
      await loadBootstrap(true);
    } else if (act === "run-prism") {
      const mid = Number(btn.dataset.member);
      btn.disabled = true;
      btn.innerHTML = `<span class="spin dark"></span>`;
      const res = await api(`/api/members/${mid}/prism/check`, { method: "POST" });
      toast(res.alert_created ? "Flagged for check-in." : "Health check updated.");
      await loadBootstrap(true);
    } else if (act === "refresh-supps") {
      const mid = Number(btn.dataset.member);
      btn.disabled = true;
      btn.innerHTML = `<span class="spin dark"></span> Updating…`;
      await api(`/api/members/${mid}/supplements/analyze`, { method: "POST" });
      toast("Food-first plan updated.");
      await loadBootstrap(true);
    } else if (act === "send-drawer-nudge") {
      const cid = Number(btn.dataset.circle);
      const mid = Number(btn.dataset.member);
      const sender = btn.dataset.sender;
      const txt = document.getElementById("drawerNudgeTxt")?.value || "";
      const voice = Boolean(document.getElementById("drawerNudgeVoice")?.checked);
      btn.disabled = true;
      btn.innerHTML = `<span class="spin"></span> Sending…`;
      const res = await sendNudgeRequest(cid, mid, sender, txt, voice);
      if (res) document.getElementById("drawerNudgeTxt").value = "";
      await loadBootstrap(true);
    } else if (act === "add-challenge") {
      const cid = Number(btn.dataset.circle);
      const mid = Number(btn.dataset.member);
      const title = document.getElementById("newChalTitle")?.value?.trim();
      if (!title) return toast("Add a short goal first.", true);
      await api(`/api/circles/${cid}/challenges`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          member_id: mid,
          title,
          description: document.getElementById("newChalTip")?.value?.trim() || "",
          target_count: Number(document.getElementById("newChalTarget")?.value || 3),
          xp_reward: 100,
        }),
      });
      toast("Goal assigned.");
      await loadBootstrap(true);
    } else if (act === "add-water") {
      const mid = Number(btn.dataset.member);
      await api(`/api/members/${mid}/hydration`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount_ml: 250 }),
      });
      toast("Added 250 ml water.");
      await loadBootstrap(true);
    } else if (act === "chip") {
      await sendMemberText(btn.dataset.text, "text", "auto");
    } else if (act === "send-member") {
      const inp = document.getElementById("memberInput");
      if (inp && inp.value.trim()) {
        const val = inp.value;
        inp.value = "";
        await sendMemberText(val, "text", "auto");
      }
    } else if (act === "toggle-mic") {
      await toggleMic();
    } else if (act === "confirm-draft") {
      const mid = Number(btn.dataset.member);
      btn.disabled = true;
      btn.innerHTML = `<span class="spin"></span> Logging…`;
      const res = await api(`/api/members/${mid}/meals/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      state.memberDetail = res.member;
      state.recentWin = {
        mealName: res.meal.meal_name,
        xp: res.gamification.xp_gained,
        streak: res.gamification.streak_days,
        alert: Boolean(res.prism?.alert_created),
      };
      state.bootstrap = await api("/api/bootstrap");
      render();
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    } else if (act === "progress-chal") {
      const id = Number(btn.dataset.chal);
      const res = await api(`/api/challenges/${id}/progress`, { method: "POST" });
      toast(res.status === "completed" ? "Goal complete!" : "Nice — logged +1.");
      await loadBootstrap(true);
    }
  } catch (err) {
    toast(err.message, true);
    render();
    if (state.drawerMemberId) renderDrawer();
  }
});

// ─── Wire Static Controls ───────────────────────────────────────────────────

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".seg button[data-mode]").forEach((b) => {
    b.addEventListener("click", () => switchMode(b.dataset.mode));
  });
  document.getElementById("scrim").addEventListener("click", closeDrawer);
  document.getElementById("modalScrim").addEventListener("click", (e) => {
    if (e.target.id === "modalScrim") closeModal();
  });
  document.getElementById("btnAdd").addEventListener("click", openAddModal);
  document.getElementById("btnTelemetry").addEventListener("click", openTelemetryModal);

  loadBootstrap(false).catch((e) => toast(`Could not load data: ${e.message}`, true));
});
