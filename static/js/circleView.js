/**
 * Circle Tab — Seamless Member ↔ Guardian / Trainer Switch
 * Member View   : Active Micro-Challenge quests, Meal Cheers (+5 XP), saved Voice Care Nudges inbox
 * Overseer View : Circle switcher + Add Member, member focus pills, live Sarvam Prism probability gauges,
 *                 AI Care Brief (3 scannable chips), Voice Care Nudge Composer (Saaras v4 / English ->
 *                 live Mayura preview -> Bulbul preview -> Send), 1-tap Meal Cheers (+5 XP), preset quests
 */

import { escapeHtml, renderPrismGaugeMeters } from "./visualizations.js";

const CHALLENGE_PRESETS = [
  { title: "Evening Walk After Dinner", description: "15-minute gentle walk post-dinner to flatten sugar spikes.", target_count: 5, xp_reward: 120 },
  { title: "Protein at Breakfast", description: "Add eggs, paneer, sprouts, or dal chilla before 10 AM.", target_count: 3, xp_reward: 100 },
  { title: "8 Glasses Hydration Club", description: "Check off 8 cool glasses of water in a day.", target_count: 4, xp_reward: 90 },
];

function parseBriefChips(raw) {
  if (!raw) return [];
  const lines = String(raw)
    .split(/\n+/)
    .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter((l) => l.length > 8);
  return lines.slice(0, 3);
}

function renderMemberCircle(state) {
  const member = state.member;
  const challenges = member.challenges || [];
  const nudges = member.nudges || [];
  const cheers = [];
  for (const meal of member.today_meals || []) {
    for (const c of meal.cheers || []) {
      cheers.push({ emoji: c.emoji, by: c.by, mealName: meal.meal_name });
    }
  }

  return `
    <!-- Active Micro-Challenges -->
    <section class="card">
      <div class="card-head">
        <div>
          <span class="section-kicker">Friendly Quests</span>
          <h3 class="card-title">My Micro-Challenges</h3>
        </div>
        <span class="trail-status-badge">${challenges.filter((c) => c.status === "completed").length}/${challenges.length} done</span>
      </div>
      ${
        challenges.length
          ? `<div style="display:flex;flex-direction:column;gap:10px;">
              ${challenges
                .map((ch) => {
                  const pct = Math.min(100, Math.round((ch.current_count / Math.max(1, ch.target_count)) * 100));
                  const done = ch.status === "completed";
                  return `
                    <article class="quest-card ${done ? "is-complete" : ""}">
                      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                        <div>
                          <h4 style="font-size:15px;">${done ? "✅" : "🌱"} ${escapeHtml(ch.title)}</h4>
                          <p class="card-subtitle">${escapeHtml(ch.description || "")}</p>
                        </div>
                        <span class="trail-status-badge is-gold">+${ch.xp_reward} XP</span>
                      </div>
                      <div class="mini-track"><div class="mini-fill" style="width:${pct}%;"></div></div>
                      <div style="display:flex;justify-content:space-between;align-items:center;">
                        <span style="font-size:12px;font-weight:800;color:var(--ink-muted);">${ch.current_count} / ${ch.target_count} steps</span>
                        ${
                          done
                            ? `<span style="font-size:12.5px;font-weight:800;color:var(--leaf-ink);">Completed!</span>`
                            : `<button type="button" class="btn btn-primary btn-sm" data-circle-action="progress-challenge" data-challenge-id="${ch.id}">+1 Progress</button>`
                        }
                      </div>
                    </article>`;
                })
                .join("")}
            </div>`
          : `<p class="card-subtitle">No active quests yet — ask your Guardian or Coach to assign one!</p>`
      }
    </section>

    <!-- Recent Meal Cheers -->
    <section class="card card-sage">
      <div class="card-head">
        <div>
          <span class="section-kicker">Warm Support</span>
          <h3 class="card-title">Recent Meal Cheers (+5 XP)</h3>
        </div>
      </div>
      ${
        cheers.length
          ? `<div style="display:flex;flex-wrap:wrap;gap:8px;">
              ${cheers
                .map(
                  (c) => `<span class="mini-visual-chip" style="background:#FFFFFF;">${escapeHtml(c.emoji || "💚")} <strong>${escapeHtml(c.by || "Circle")}</strong> cheered ${escapeHtml(c.mealName)}</span>`
                )
                .join("")}
            </div>`
          : `<p class="card-subtitle" style="color:var(--leaf-ink);">Every meal you log can earn cheers and +5 XP from family or your trainer.</p>`
      }
    </section>

    <!-- Voice Care Nudges Inbox -->
    <section class="card">
      <div class="card-head">
        <div>
          <span class="section-kicker">Saved Audio Cards</span>
          <h3 class="card-title">Voice Care Nudges</h3>
        </div>
        <span class="trail-status-badge">${nudges.length}</span>
      </div>
      ${
        nudges.length
          ? `<div style="display:flex;flex-direction:column;gap:10px;">
              ${nudges
                .map(
                  (n) => `
                    <article class="nudge-item">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                        <strong style="color:var(--leaf-ink);font-size:13.5px;">From ${escapeHtml(n.sender_name || "Guardian")}</strong>
                        <span class="trail-status-badge is-muted">${escapeHtml(n.target_lang)}</span>
                      </div>
                      <p style="font-size:14px;font-weight:700;color:var(--ink-body);">${escapeHtml(n.translated_text || n.original_text)}</p>
                      <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        <button type="button" class="speak-mini-btn ${state.playingId === `nudge-${n.id}` ? "is-playing" : ""}" data-circle-action="play-nudge" data-nudge-id="${n.id}">
                          🔊 <span>${state.playingId === `nudge-${n.id}` ? "Stop" : "Play Voice"}</span>
                        </button>
                      </div>
                    </article>`
                )
                .join("")}
            </div>`
          : `<p class="card-subtitle">No voice nudges yet. Your family or coach can send a warm translated voice card right from the other tab.</p>`
      }
    </section>
  `;
}

function renderOverseerCircle(state) {
  const circles = state.circles || [];
  const activeCircleId = state.overseerCircleId || state.member.circle_id;
  const circle = circles.find((c) => c.id === activeCircleId) || circles[0];
  const circleMembers = (state.members || []).filter((m) => m.circle_id === circle?.id);
  const focus = state.member.circle_id === circle?.id ? state.member : circleMembers[0] || state.member;
  const activeAlert = (focus.alerts || []).find((a) => a.status === "active");
  const briefChips = parseBriefChips(state.circleBriefs?.[circle?.id]);
  const nudge = state.nudgeComposer || {};
  const targetLang = nudge.targetLang || focus.lang_code || "hi-IN";
  const langEntries = Object.entries(state.languages || {});
  const targetLangMeta = state.languages?.[targetLang];
  const targetLangName = targetLangMeta ? `${targetLangMeta.name} (${targetLangMeta.native})` : focus.lang_name || targetLang;
  const targetLangOptions = (langEntries.length ? langEntries : [[targetLang, { name: focus.lang_name || targetLang, native: targetLang }]])
    .map(
      ([code, meta]) =>
        `<option value="${escapeHtml(code)}" ${code === targetLang ? "selected" : ""}>${escapeHtml(meta.name)} (${escapeHtml(meta.native || code)})</option>`
    )
    .join("");

  return `
    <!-- Circle Switcher + Add Member -->
    <section class="card" style="padding:12px;">
      <div class="segmented" role="group" aria-label="Switch care circle">
        ${circles
          .map(
            (c) => `
              <button type="button" class="segmented-btn ${c.id === circle?.id ? "is-active" : ""}" data-circle-action="switch-circle" data-circle-id="${c.id}">
                ${c.persona_type === "trainer" ? "🏋️" : "🏠"} ${escapeHtml(c.persona_type === "trainer" ? "Apex Studio" : "Sharma Parivaar")}
              </button>`
          )
          .join("")}
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 4px;">
        <span class="card-subtitle">${escapeHtml(circle?.overseer_name || "")} · ${escapeHtml(circle?.overseer_role || "")}</span>
        <button type="button" class="btn btn-secondary btn-sm" data-circle-action="open-add-member">+ Add Member</button>
      </div>
    </section>

    <!-- Member Focus Pills -->
    <div class="pill-scroller" role="group" aria-label="Select member to oversee">
      ${circleMembers
        .map((m) => {
          const hasAlert = (state.activeAlerts || []).some((a) => a.member_id === m.id);
          return `
            <button type="button" class="member-focus-pill ${m.id === focus.id ? "is-active" : ""} ${hasAlert ? "has-alert" : ""}" data-circle-action="focus-member" data-member-id="${m.id}">
              <span>${escapeHtml(m.avatar_emoji || "🙂")}</span>
              <span>${escapeHtml(String(m.name || "").split(" ")[0])}</span>
              ${hasAlert ? `<span style="color:var(--terra);" aria-label="Alert">●</span>` : ""}
            </button>`;
        })
        .join("")}
    </div>

    <!-- Sarvam Prism Live Probability Meters -->
    <section class="card ${activeAlert ? "card-terra" : ""}">
      <div class="card-head">
        <div>
          <span class="section-kicker" style="${activeAlert ? "color:var(--terra-ink);" : ""}">Sarvam Prism · Calibrated Safety</span>
          <h3 class="card-title">${escapeHtml(focus.name)} Risk Gauges</h3>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-circle-action="recheck-prism">
          ${state.checkingPrism ? "Checking…" : "Re-check"}
        </button>
      </div>

      ${renderPrismGaugeMeters(focus.last_prism)}

      ${
        activeAlert
          ? `<div style="background:#FFFFFF;border:1.5px solid var(--terra-border);border-radius:16px;padding:11px;display:flex;flex-direction:column;gap:7px;">
              <strong style="color:var(--terra-ink);font-size:13.5px;">${escapeHtml(activeAlert.summary)}</strong>
              <p class="card-subtitle">${escapeHtml(activeAlert.recommended_action || "")}</p>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-secondary btn-sm" style="flex:1;" data-circle-action="alert-status" data-alert-id="${activeAlert.id}" data-status="acknowledged">Acknowledge</button>
                <button type="button" class="btn btn-primary btn-sm" style="flex:1;" data-circle-action="alert-status" data-alert-id="${activeAlert.id}" data-status="resolved">Mark Resolved</button>
              </div>
            </div>`
          : `<p class="card-subtitle" style="color:var(--leaf-ink);">No urgent alerts active for ${escapeHtml(String(focus.name).split(" ")[0])}.</p>`
      }
    </section>

    <!-- AI Care Brief as 3 Scannable Chips -->
    <section class="card">
      <div class="card-head">
        <div>
          <span class="section-kicker">Daily Summary</span>
          <h3 class="card-title">AI Care Brief</h3>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-circle-action="generate-brief">
          ${state.loadingBrief ? "Writing…" : briefChips.length ? "Refresh" : "Generate"}
        </button>
      </div>
      ${
        briefChips.length
          ? `<div class="brief-chips">
              ${briefChips
                .map(
                  (chip, idx) => `
                    <div class="brief-chip">
                      <span aria-hidden="true">${idx === 0 ? "🌱" : idx === 1 ? "✨" : "🎯"}</span>
                      <span>${escapeHtml(chip)}</span>
                    </div>`
                )
                .join("")}
            </div>`
          : `<p class="card-subtitle">Tap “Generate” for 3 scannable insight chips summarizing everyone's day.</p>`
      }
    </section>

    <!-- Send Voice Care Nudge Composer (Voice -> Mayura Preview -> Bulbul Preview -> Send) -->
    <section class="card card-sage">
      <div class="card-head" style="align-items:center;">
        <div>
          <span class="section-kicker">Cross-Language Care Card</span>
          <h3 class="card-title">Send Voice Nudge to ${escapeHtml(String(focus.name).split(" ")[0])}</h3>
        </div>
        <label for="nudgeTargetLang" class="sr-only">Target language for voice care nudge</label>
        <select id="nudgeTargetLang" class="field-select" style="min-height:40px;width:auto;max-width:155px;padding:4px 10px;font-size:12.5px;">
          ${targetLangOptions}
        </select>
      </div>

      <label for="nudgeDraftInput" class="sr-only">Write a warm note in English</label>
      <textarea id="nudgeDraftInput" class="field-textarea" placeholder="Write warmly in English (e.g., Great lunch! Please take a 15-minute walk after dinner and drink water).">${escapeHtml(nudge.text || "")}</textarea>

      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-secondary btn-sm" style="flex:1;" data-circle-action="nudge-record">
          ${state.nudgeRecording ? "⏹ Stop Voice" : "🎙️ Record Voice"}
        </button>
        <button type="button" class="btn btn-secondary btn-sm" style="flex:1;" data-circle-action="nudge-preview-translate">
          ${nudge.translating ? "Translating…" : "🌐 Translate"}
        </button>
      </div>

      ${
        nudge.translated
          ? `<div style="background:#FFFFFF;border:1.5px solid var(--bg-sage-pill);border-radius:16px;padding:11px;display:flex;flex-direction:column;gap:7px;">
              <span class="section-kicker">Mayura Preview (${escapeHtml(targetLangName)})</span>
              <p style="font-size:14.5px;font-weight:700;color:var(--leaf-ink);">${escapeHtml(nudge.translated)}</p>
              <button type="button" class="speak-mini-btn ${state.playingId === "nudge-preview" ? "is-playing" : ""}" style="align-self:flex-start;" data-circle-action="nudge-preview-audio">
                🔊 <span>${state.playingId === "nudge-preview" ? "Stop Preview" : "Preview Voice"}</span>
              </button>
            </div>`
          : ""
      }

      <button type="button" class="btn btn-primary btn-block" data-circle-action="send-nudge" ${nudge.sending ? "disabled" : ""}>
        ${nudge.sending ? "Sending Voice Card…" : `💌 Send Voice Nudge to ${escapeHtml(String(focus.name).split(" ")[0])}`}
      </button>
    </section>

    <!-- 1-Tap Meal Cheers (+5 XP) -->
    <section class="card">
      <div class="card-head">
        <div>
          <span class="section-kicker">Instant Encouragement</span>
          <h3 class="card-title">Cheer Today's Meals (+5 XP)</h3>
        </div>
      </div>
      ${
        (focus.today_meals || []).length
          ? `<div style="display:flex;flex-direction:column;gap:8px;">
              ${(focus.today_meals || [])
                .slice(0, 4)
                .map(
                  (m) => `
                    <div class="preset-card">
                      <div style="min-width:0;">
                        <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--leaf-ink);">${escapeHtml(m.meal_name)}</div>
                        <div style="font-size:12px;color:var(--ink-muted);">${Math.round(m.totals?.calories || 0)} kcal · ${(m.cheers || []).length} cheers</div>
                      </div>
                      <div style="display:flex;gap:5px;flex-shrink:0;">
                        ${["💚", "👏", "🔥"]
                          .map(
                            (e) => `<button type="button" class="speak-mini-btn" style="padding:0 9px;min-height:40px;" data-circle-action="cheer-meal" data-meal-id="${m.id}" data-emoji="${e}" aria-label="Cheer ${escapeHtml(m.meal_name)} with ${e}">${e}</button>`
                          )
                          .join("")}
                      </div>
                    </div>`
                )
                .join("")}
            </div>`
          : `<p class="card-subtitle">No meals logged by ${escapeHtml(String(focus.name).split(" ")[0])} yet today.</p>`
      }
    </section>

    <!-- Assign Micro-Challenge Preset Cards -->
    <section class="card">
      <div class="card-head">
        <div>
          <span class="section-kicker">Assign Quest</span>
          <h3 class="card-title">Micro-Challenge Presets</h3>
        </div>
      </div>
      <div class="preset-grid">
        ${CHALLENGE_PRESETS.map(
          (p, i) => `
            <button type="button" class="preset-card" data-circle-action="assign-preset" data-idx="${i}">
              <div>
                <div style="color:var(--leaf-ink);">${escapeHtml(p.title)}</div>
                <div style="font-size:12px;color:var(--ink-muted);font-weight:600;">${p.target_count}× · +${p.xp_reward} XP</div>
              </div>
              <span class="trail-status-badge">+ Assign</span>
            </button>`
        ).join("")}
      </div>
    </section>
  `;
}

export { CHALLENGE_PRESETS };

export function renderCircleView(state) {
  const mode = state.circleMode || "member";
  return `
    <div class="page-hero">
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div>
          <span class="section-kicker">Family &amp; Coaching</span>
          <h1 style="font-size:24px;">Care Circle</h1>
        </div>
        <div class="segmented" role="tablist" aria-label="Circle view switch">
          <button type="button" role="tab" aria-selected="${mode === "member"}" class="segmented-btn ${mode === "member" ? "is-active" : ""}" data-circle-action="set-mode" data-mode="member">
            My Circle
          </button>
          <button type="button" role="tab" aria-selected="${mode === "overseer"}" class="segmented-btn ${mode === "overseer" ? "is-active" : ""}" data-circle-action="set-mode" data-mode="overseer">
            Guardian / Trainer View
          </button>
        </div>
      </div>
    </div>

    <div class="page-body">
      ${mode === "overseer" ? renderOverseerCircle(state) : renderMemberCircle(state)}
    </div>
  `;
}
