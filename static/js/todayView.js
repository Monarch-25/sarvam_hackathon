/**
 * Today Tab — The Meal Trail (Home Flow)
 * Status pill bar, Mon-Sun dots, Care Circle avatar strip, Saathi mascot,
 * vertical winding meal trail, gentle Prism alert banner, and collapsible Sarvam judge badge.
 */

import { getMascotState, renderMascotSVG } from "./mascot.js";
import { escapeHtml, formatBigOdds, renderMealTrailHTML } from "./visualizations.js";

function buildWeekStrip(history = [], streakDays = 0) {
  if (history.length === 7) {
    return history
      .map((day, idx) => {
        const isToday = idx === 6;
        const done = Number(day.meal_count || 0) > 0;
        const shortLabel = isToday ? "Today" : String(day.label || "").slice(0, 3);
        return `
          <div class="week-dot-item ${done ? "is-done" : ""} ${isToday ? "is-today" : ""}">
            <span class="week-dot-circle" aria-label="${escapeHtml(shortLabel)}: ${done ? "logged" : "not logged"}">${done ? "✓" : isToday ? "•" : ""}</span>
            <span class="week-dot-label">${escapeHtml(shortLabel)}</span>
          </div>
        `;
      })
      .join("");
  }

  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return labels
    .map((lbl, idx) => {
      const isToday = idx === 6;
      const done = streakDays > 6 - idx;
      return `
        <div class="week-dot-item ${done ? "is-done" : ""} ${isToday ? "is-today" : ""}">
          <span class="week-dot-circle">${done ? "✓" : ""}</span>
          <span class="week-dot-label">${lbl}</span>
        </div>
      `;
    })
    .join("");
}

function buildCareStrip(member, circle, circleMembers, claimedNudgeIds) {
  const items = [];
  const nudges = member.nudges || [];
  const meals = member.today_meals || [];

  // Latest unread or recent nudges first
  const seenSenders = new Set();
  for (const n of nudges) {
    const senderKey = String(n.sender_name || "Guardian").toLowerCase();
    if (seenSenders.has(senderKey)) continue;
    seenSenders.add(senderKey);
    const isUnread = !claimedNudgeIds.has(n.id);
    items.push({
      kind: "nudge",
      id: n.id,
      emoji: circle?.persona_type === "trainer" ? "🏋️" : "💛",
      name: String(n.sender_name || "Guardian").split(" ")[0],
      unread: isUnread,
      badge: isUnread ? "▶" : "♪",
    });
  }

  // Cheer badge if any meal received cheers
  const latestCheerMeal = meals.find((m) => Array.isArray(m.cheers) && m.cheers.length > 0);
  if (latestCheerMeal) {
    const ch = latestCheerMeal.cheers[latestCheerMeal.cheers.length - 1];
    items.push({
      kind: "cheer",
      id: latestCheerMeal.id,
      emoji: ch.emoji || "💚",
      name: String(ch.by || "Cheer").split(" ")[0],
      unread: false,
      badge: "+5",
      isCheer: true,
    });
  }

  // Other circle members so the strip always feels warm & alive
  for (const m of circleMembers) {
    if (m.id === member.id) continue;
    const firstName = String(m.name || "").split(" ")[0];
    if (seenSenders.has(firstName.toLowerCase())) continue;
    items.push({
      kind: "member",
      id: m.id,
      emoji: m.avatar_emoji || "🙂",
      bg: m.avatar_bg || "#E8F1DC",
      name: firstName,
      unread: false,
      badge: m.meals_count_today > 0 ? "✓" : "",
    });
  }

  if (!items.length) {
    return `<p class="card-subtitle">Share your rhythm with family or your coach in Circle.</p>`;
  }

  return items
    .map((it) => {
      const cls = `care-avatar-btn ${it.unread ? "has-unread" : ""} ${it.isCheer ? "is-cheer" : ""}`;
      const badgeHtml = it.badge ? `<span class="care-avatar-badge" aria-hidden="true">${escapeHtml(it.badge)}</span>` : "";
      if (it.kind === "nudge") {
        return `
          <button type="button" class="${cls}" data-action="open-nudge" data-nudge-id="${it.id}" aria-label="Play voice care nudge from ${escapeHtml(it.name)}">
            <span class="care-avatar-ring" style="background:#FFFBEB;">${it.emoji}${badgeHtml}</span>
            <span class="care-avatar-name">${escapeHtml(it.name)}</span>
          </button>
        `;
      }
      if (it.kind === "cheer") {
        return `
          <button type="button" class="${cls}" data-action="open-circle-member" aria-label="View meal cheer from ${escapeHtml(it.name)}">
            <span class="care-avatar-ring" style="background:#E8F1DC;">${it.emoji}${badgeHtml}</span>
            <span class="care-avatar-name">${escapeHtml(it.name)}</span>
          </button>
        `;
      }
      return `
        <button type="button" class="${cls}" data-action="switch-member" data-member-id="${it.id}" aria-label="Switch to ${escapeHtml(it.name)}">
          <span class="care-avatar-ring" style="background:${escapeHtml(it.bg || "#E8F1DC")};">${it.emoji}${badgeHtml}</span>
          <span class="care-avatar-name">${escapeHtml(it.name)}</span>
        </button>
      `;
    })
    .join("");
}

export function renderTodayView(state) {
  const member = state.member;
  const circle = member.circle || state.circles.find((c) => c.id === member.circle_id);
  const circleMembers = state.members.filter((m) => m.circle_id === member.circle_id);
  const streak = Number(member.streak_days || 0);
  const xp = Number(member.xp || 0);
  const rarityShort = formatBigOdds(Math.min(60, streak));
  const mascot = getMascotState(member);

  const totals = member.today_totals || {};
  const targets = member.targets || {};
  const calPct = Math.min(100, Math.round(((totals.calories || 0) / Math.max(1, targets.calories || 2000)) * 100));
  const protPct = Math.min(100, Math.round(((totals.protein_g || 0) / Math.max(1, targets.protein_g || 70)) * 100));
  const sugVal = Math.round(totals.sugar_g || 0);
  const sugLim = Math.max(1, Math.round(targets.sugar_g || 30));
  const sugPct = Math.min(100, Math.round((sugVal / sugLim) * 100));
  const sugOver = sugVal > sugLim;

  const activeMemberAlert = (member.alerts || []).find((a) => a.status === "active");
  const firstName = String(member.name || "Friend").split(" ")[0];
  const productsUsed = state.telemetrySummary?.products_used || 6;

  return `
    <div class="today-hero">
      <!-- Top Status Pill Bar -->
      <header class="status-bar">
        <div class="status-pills">
          <button type="button" class="stat-pill stat-pill-streak" data-action="open-coin-ladder" aria-label="${streak} day streak, ${rarityShort} coin-flip odds. Open Insights.">
            <span aria-hidden="true">🔥</span>
            <span>${streak}d</span>
            <span class="stat-pill-rarity">· ${escapeHtml(rarityShort)}</span>
          </button>
          <button type="button" class="stat-pill stat-pill-xp" data-action="open-circle-member" aria-label="${xp} XP points">
            <span aria-hidden="true">⭐</span>
            <span>${xp} XP</span>
          </button>
        </div>
        <button type="button" class="member-chip-btn" data-action="open-member-switcher" aria-label="Switch member (${escapeHtml(member.name)})">
          <span class="member-chip-emoji" style="background:${escapeHtml(member.avatar_bg || "#E8F1DC")};">${escapeHtml(member.avatar_emoji || "🙂")}</span>
          <span class="member-chip-name">${escapeHtml(firstName)}</span>
          <svg class="member-chip-caret" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>
        </button>
      </header>

      <!-- Mon-Sun Check Dots -->
      <div class="week-strip" role="list" aria-label="Last 7 days consistency">
        ${buildWeekStrip(member.history_7d || [], streak)}
      </div>

      <!-- Care Circle Avatar Strip -->
      <section class="care-strip-wrap" aria-label="Care Circle updates">
        <div class="care-strip-header">
          <span class="section-kicker">${escapeHtml(circle?.name || "Care Circle")}</span>
          <button type="button" style="font-size:12px;font-weight:800;color:var(--leaf-ink);min-height:28px;" data-action="open-circle-overseer">
            Coach / Family →
          </button>
        </div>
        <div class="care-strip">
          ${buildCareStrip(member, circle, circleMembers, state.claimedNudgeIds)}
        </div>
      </section>

      <!-- Saathi Companion Header -->
      <section class="mascot-card" aria-label="Saathi companion message">
        <div class="mascot-figure">
          ${renderMascotSVG(mascot.mood)}
        </div>
        <div class="mascot-speech">
          <p class="mascot-bubble-text">${escapeHtml(mascot.line)}</p>
          <div class="mascot-meta-row">
            <span class="mascot-sub">${escapeHtml(mascot.sub)}</span>
            <button type="button" class="speak-mini-btn ${state.playingId === "mascot" ? "is-playing" : ""}" data-action="speak-mascot" data-text="${escapeHtml(mascot.line)}" aria-label="Listen to Saathi message">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z"/>
                <path d="M15.5 8.5a5 5 0 0 1 0 7"/>
                <path d="M19 5a10 10 0 0 1 0 14"/>
              </svg>
              <span>${state.playingId === "mascot" ? "Stop" : "Listen"}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- Calm expandable notice ONLY when Prism flags an immediate concern -->
      ${
        activeMemberAlert
          ? `<button type="button" class="prism-notice-banner" data-action="open-prism-alert" aria-label="View gentle nutrition check-in">
              <span class="prism-notice-dot" aria-hidden="true"></span>
              <span style="flex:1;">Gentle care note: ${escapeHtml(activeMemberAlert.risk_label || "Check balance")} — tap to view food tips</span>
              <span aria-hidden="true">→</span>
            </button>`
          : ""
      }
    </div>

    <div class="page-body">
      ${
        state.sarvamKeyConfigured === false
          ? `<section class="card card-gold" role="status" aria-label="Sarvam API key setup needed">
              <div style="display:flex;align-items:flex-start;gap:10px;">
                <span aria-hidden="true" style="font-size:20px;">🔑</span>
                <div style="display:flex;flex-direction:column;gap:4px;">
                  <strong style="font-family:var(--font-display);font-size:15px;color:var(--gold-ink);">Connect your Sarvam API key</strong>
                  <p class="card-subtitle" style="color:var(--gold-ink);">Set <code>SARVAM_API_KEY</code> in your environment (or add <code>sarvam_api = sk_...</code> in <code>config.md</code>) and restart to enable live voice, photo, translation, and Prism triage.</p>
                </div>
              </div>
            </section>`
          : ""
      }
      <!-- Compact Daily Progress Trio -->
      <section class="daily-progress-card" aria-label="Today's nutrition totals">
        <div class="mini-meter">
          <div class="mini-meter-top">
            <span class="mini-meter-label">Energy</span>
            <span class="mini-meter-val">${Math.round(totals.calories || 0)}</span>
          </div>
          <div class="mini-track"><div class="mini-fill" style="width:${calPct}%;"></div></div>
          <span style="font-size:11px;font-weight:700;color:var(--ink-subtle);">of ${targets.calories || 2000} kcal</span>
        </div>
        <div class="mini-meter">
          <div class="mini-meter-top">
            <span class="mini-meter-label">Protein</span>
            <span class="mini-meter-val">${Math.round(totals.protein_g || 0)}g</span>
          </div>
          <div class="mini-track"><div class="mini-fill is-gold" style="width:${protPct}%;"></div></div>
          <span style="font-size:11px;font-weight:700;color:var(--ink-subtle);">of ${targets.protein_g || 70}g</span>
        </div>
        <div class="mini-meter">
          <div class="mini-meter-top">
            <span class="mini-meter-label">Sugar</span>
            <span class="mini-meter-val ${sugOver ? "is-warn" : ""}">${sugVal}g</span>
          </div>
          <div class="mini-track"><div class="mini-fill ${sugOver ? "is-terra" : ""}" style="width:${sugPct}%;"></div></div>
          <span style="font-size:11px;font-weight:700;color:var(--ink-subtle);">limit ${sugLim}g</span>
        </div>
      </section>

      <!-- Vertical Winding Meal Trail -->
      <section class="trail-sheet" aria-label="Today's Meal Trail">
        <div class="trail-header">
          <div>
            <span class="section-kicker">Today's Meal Trail</span>
            <h2 class="card-title">${member.meals_count_today || 0} meal${member.meals_count_today === 1 ? "" : "s"} checked off</h2>
          </div>
          ${
            member.pending_draft
              ? `<button type="button" class="btn btn-gold btn-sm" data-action="resume-draft">Finish Draft →</button>`
              : `<button type="button" class="btn btn-secondary btn-sm" data-action="open-capture">🎙️ Log Now</button>`
          }
        </div>
        ${renderMealTrailHTML(member, state.claimedChestKey === `${member.id}:${new Date().toISOString().slice(0, 10)}`)}
      </section>

      <!-- Collapsible Judge Telemetry Badge -->
      <button type="button" class="sarvam-badge-btn" data-action="open-telemetry">
        <span style="width:8px;height:8px;border-radius:50%;background:var(--leaf);" aria-hidden="true"></span>
        Powered by Sarvam AI · ${productsUsed} live models
      </button>
    </div>
  `;
}
