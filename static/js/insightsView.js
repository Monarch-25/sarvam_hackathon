/**
 * Insights Tab — Interactive Human-Scale Visual Analogies Bento Grid
 * + 7-Day Food-First & Supplement Guidance + calm educational medical disclaimer.
 */

import {
  escapeHtml,
  render30DayLensCard,
  renderCoinFlipLadderCard,
  renderEffortStaircaseCard,
  renderProteinBricksCard,
  renderSugarCubesCard,
  renderWaterGlassesCard,
} from "./visualizations.js";

export function renderInsightsView(state) {
  const member = state.member;
  const a = member.analogies || {};
  const tangible = a.tangible_units || {};
  const streak = Number(member.streak_days || 0);
  const sliderDays = state.coinSliderDays ?? Math.max(1, Math.min(60, streak || 1));
  const supplements = member.last_supplements || [];
  const disclaimer =
    member.medical_disclaimer ||
    "Educational nutrition guidance only — not medical diagnosis or prescription. Consult a qualified physician before starting any supplement.";

  return `
    <div class="page-hero">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div>
          <span class="section-kicker">Human-Scale Insights</span>
          <h1 style="font-size:24px;">Your Progress, Pictured</h1>
        </div>
        <button type="button" class="member-chip-btn" data-action="open-member-switcher" aria-label="Switch member">
          <span class="member-chip-emoji" style="background:${escapeHtml(member.avatar_bg || "#E8F1DC")};">${escapeHtml(member.avatar_emoji || "🙂")}</span>
          <span class="member-chip-name">${escapeHtml(String(member.name || "").split(" ")[0])}</span>
        </button>
      </div>
      <p class="card-subtitle">No scary charts — everyday pictures like coin flips, bricks, cubes, and stairs.</p>
    </div>

    <div class="page-body">
      ${renderCoinFlipLadderCard(sliderDays, streak, a.ai_quote)}
      ${renderProteinBricksCard(tangible, state.proteinSwap || "eggs")}
      ${renderSugarCubesCard(tangible)}
      ${renderWaterGlassesCard(tangible, Number(member.water_ml || 0))}
      ${renderEffortStaircaseCard(a.effort_analogy || {})}
      ${render30DayLensCard(a.projection_30d || {})}

      <!-- 7-Day Food-First & Supplement Guidance -->
      <section class="card" id="supplementsCard">
        <div class="card-head">
          <div>
            <span class="section-kicker">7-Day Rolling View</span>
            <h3 class="card-title">Food-First &amp; Supplement Ideas</h3>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="refresh-supplements">
            ${state.loadingSupplements ? "Updating…" : "Refresh"}
          </button>
        </div>

        ${
          supplements.length
            ? `<div style="display:flex;flex-direction:column;gap:10px;">
                ${supplements
                  .map(
                    (rec) => `
                      <article class="supplement-item">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                          <strong style="font-family:var(--font-display);font-size:15px;color:var(--leaf-ink);">${escapeHtml(rec.name)}</strong>
                          <span class="priority-pill ${escapeHtml(String(rec.priority || "low").toLowerCase())}">${escapeHtml(rec.priority || "tip")}</span>
                        </div>
                        <p style="font-size:13px;font-weight:600;color:var(--ink-body);">${escapeHtml(rec.why_needed || "")}</p>
                        <p style="font-size:12.5px;font-weight:700;color:var(--leaf-ink);">🥗 Indian food first: ${escapeHtml(rec.food_first_indian_option || "")}</p>
                        ${rec.timing_tip ? `<p style="font-size:12px;color:var(--ink-muted);font-weight:600;">⏰ ${escapeHtml(rec.timing_tip)}</p>` : ""}
                        ${rec.caution_note ? `<p style="font-size:12px;color:var(--terra-ink);font-weight:700;">⚠️ ${escapeHtml(rec.caution_note)}</p>` : ""}
                      </article>`
                  )
                  .join("")}
              </div>`
            : `<p class="card-subtitle">Tap “Refresh” to review 7-day Indian food-first options paired with careful supplement guidance.</p>`
        }

        <div class="disclaimer-box" role="note">
          <span aria-hidden="true" style="font-size:17px;">🛡️</span>
          <span>${escapeHtml(disclaimer)}</span>
        </div>
      </section>
    </div>
  `;
}
