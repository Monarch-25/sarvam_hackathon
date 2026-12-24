/**
 * AaharSaathi v2 view helpers: icons, plain-language "humanize" layer, meters, charts.
 * Rule: every number we show comes with a human-scale analogy next to it.
 */
window.AaharViz = (() => {
  const esc = (s) =>
    String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  const ICONS = {
    mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    send: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    flame: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    play: '<path d="M8 5.5v13l11-6.5z"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>',
    vol: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  };
  const icon = (name, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;

  const LANG = {
    "en-IN": { label: "English", hello: "Hi" },
    "hi-IN": { label: "हिन्दी", hello: "नमस्ते" },
    "ta-IN": { label: "தமிழ்", hello: "வணக்கம்" },
    "te-IN": { label: "తెలుగు", hello: "నమస్కారం" },
    "kn-IN": { label: "ಕನ್ನಡ", hello: "ನಮಸ್ಕಾರ" },
    "ml-IN": { label: "മലയാളം", hello: "നമസ്കാരം" },
    "mr-IN": { label: "मराठी", hello: "नमस्कार" },
    "bn-IN": { label: "বাংলা", hello: "নমস্কার" },
    "gu-IN": { label: "ગુજરાતી", hello: "નમસ્તે" },
    "pa-IN": { label: "ਪੰਜਾਬੀ", hello: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ" },
    "od-IN": { label: "ଓଡ଼ିଆ", hello: "ନମସ୍କାର" },
  };
  const langLabel = (c) => (LANG[c] || {}).label || c;
  const hello = (c) => (LANG[c] || {}).hello || "Hi";

  const firstName = (name) => String(name || "").split(" (")[0].trim();
  const initials = (name) => {
    const inner = /\(([^)]+)\)/.exec(name || "");
    const base = inner ? inner[1] : firstName(name);
    return base.slice(0, 1).toUpperCase();
  };
  const avatar = (m, size = "") =>
    `<div class="av ${size}" style="background:${esc(m.avatar_bg || "#EFE9DD")}" aria-hidden="true">${esc(initials(m.name))}</div>`;

  const r0 = (n) => Math.round(Number(n) || 0);
  const fmt = (n) => r0(n).toLocaleString("en-IN");

  // ── Status: exactly three states ──────────────────────────
  function statusOf(m, alerts) {
    if ((alerts || []).some((a) => a.member_id === m.id)) return { key: "alert", label: "Needs you" };
    const p = m.last_prism || {};
    const t = m.today_totals || {};
    const g = m.targets || {};
    const sugarOver = (t.sugar_g || 0) > (g.sugar_g || 999);
    if ((p.immediate_concern || 0) >= 0.35 || sugarOver || (p.risk_category && p.risk_category !== "balanced" && (p.urgency_score || 0) >= 1.4))
      return { key: "watch", label: "Keep an eye" };
    return { key: "ok", label: "On track" };
  }

  // ── Plain-language headline + analogy for an alert ─────────
  function explainAlert(a, m) {
    const t = m.today_totals || {};
    const g = m.targets || {};
    const n = firstName(m.name);
    switch (a.risk_category) {
      case "glycemic_spike": {
        const s = r0(t.sugar_g), lim = r0(g.sugar_g) || 30;
        const extraKcal = Math.max(0, s - lim) * 4;
        return {
          head: `${n}'s sugar is at ${s} g today, ${(s / lim).toFixed(1)}× the ${lim} g limit.`,
          analogy: `That's about ${r0(s / 4)} sugar cubes. Walking off the extra would take roughly ${r0(extraKcal / 4.5)} minutes.`,
          message: `${n}, I saw the sweets today. Could you take a gentle 15-minute walk after dinner and keep dinner light, maybe dal and sabzi? So proud of your streak!`,
        };
      }
      case "calorie_deficit": {
        const c = r0(t.calories), tg = r0(g.calories);
        const meals = Math.max(1, Math.round(((tg - c) / 600) * 2) / 2);
        return {
          head: `${n} has eaten only ${fmt(c)} of ${fmt(tg)} kcal so far.`,
          analogy: `That's about ${meals} full meal${meals === 1 ? "" : "s"} short, with only ${r0(t.protein_g)} g of protein to recover on.`,
          message: `${n}, great effort this morning! Please have a proper meal now: rice, dal or eggs, and some nimbu paani. Your body needs the fuel to recover.`,
        };
      }
      case "protein_deficit": {
        const gap = Math.max(0, r0(g.protein_g) - r0(t.protein_g));
        return {
          head: `${n} is ${gap} g short on protein today.`,
          analogy: `About ${Math.ceil(gap / 6)} boiled eggs or ${r0((gap / 18) * 100)} g of paneer would close the gap.`,
          message: `${n}, you're doing well today. Could you add some paneer, eggs or a bowl of dal with curd to your next meal?`,
        };
      }
      case "sodium_excess": {
        const mg = r0(t.sodium_mg);
        return {
          head: `${n}'s salt intake is high today (${fmt(mg)} mg sodium).`,
          analogy: `That's roughly ${(mg / 2300).toFixed(1)} teaspoons of salt.`,
          message: `${n}, today was a bit salty. Please drink a few extra glasses of water and keep dinner light and home-cooked.`,
        };
      }
      default:
        return {
          head: a.summary,
          analogy: a.recommended_action,
          message: `${n}, just checking in. How are you feeling today? Remember to eat well and drink enough water.`,
        };
    }
  }

  // ── Meters with analogy captions ──────────────────────────
  function meters(m) {
    const t = m.today_totals || {};
    const g = m.targets || {};
    const cal = r0(t.calories), calT = r0(g.calories) || 1;
    const p = r0(t.protein_g), pT = r0(g.protein_g) || 1;
    const s = r0(t.sugar_g), sT = r0(g.sugar_g) || 1;
    const pGap = Math.max(0, pT - p);
    const calCap = cal <= calT ? `${fmt(calT - cal)} kcal left for today` : `${fmt(cal - calT)} kcal over target`;
    const pCap = pGap > 0 ? `≈ ${Math.ceil(pGap / 6)} boiled eggs to go` : "Goal reached";
    const sOver = s > sT;
    const sCap = sOver ? `${r0(s / 4)} sugar cubes, ${(s / sT).toFixed(1)}× the limit` : `${r0(s / 4)} of ${r0(sT / 4)} sugar cubes used`;
    const row = (label, v, tgt, unit, fillCls, cap, capCls = "") => `
      <div class="meter">
        <div class="meter-top"><span>${label}</span><b>${fmt(v)}<small> / ${fmt(tgt)}${unit}</small></b></div>
        <div class="track"><div class="fill ${fillCls}" style="width:${Math.min(100, (v / tgt) * 100)}%"></div></div>
        <div class="meter-cap ${capCls}">${cap}</div>
      </div>`;
    return (
      row("Calories", cal, calT, " kcal", "", calCap) +
      row("Protein", p, pT, " g", "protein", pCap) +
      row("Sugar", s, sT, " g", sOver ? "alert" : "watch", sCap, sOver ? "alert" : "")
    );
  }

  function miniMeter(label, v, tgt, cls) {
    const pct = Math.min(100, ((Number(v) || 0) / Math.max(Number(tgt) || 1, 1)) * 100);
    return `<div class="meter-mini"><div class="lbl"><span>${label}</span><b>${fmt(v)}/${fmt(tgt)}</b></div><div class="track"><div class="fill ${cls}" style="width:${pct}%"></div></div></div>`;
  }

  // ── Streak rarity ─────────────────────────────────────────
  function rarity(days) {
    const d = Math.max(0, Math.min(60, r0(days)));
    const odds = Math.pow(2, d);
    let story;
    if (d === 0) story = "Log one meal to start the streak.";
    else if (d <= 3) story = `Like calling a coin toss right ${d} time${d > 1 ? "s" : ""} in a row.`;
    else if (d <= 6) story = "Rarer than rolling the exact number you want on a die.";
    else if (d <= 9) story = "Rarer than guessing a stranger's birthday on the first try.";
    else if (d <= 14) story = "Rarer than finding a four-leaf clover on your very first look.";
    else if (d <= 21) story = "Like picking the one winning seat in a packed cricket stadium.";
    else if (d <= 30) story = "Like winning a city-wide lottery, twice.";
    else story = "Statistically, this is no longer luck. It's who you are now.";
    return { d, odds, story, label: odds >= 1e9 ? `1 in ${(odds / 1e9).toFixed(1)} billion` : odds >= 1e6 ? `1 in ${(odds / 1e6).toFixed(1)} million` : `1 in ${odds.toLocaleString("en-IN")}` };
  }

  function coins(d) {
    const shown = Math.min(d, 21);
    let html = "";
    for (let i = 0; i < shown; i++) html += `<span class="coin" style="animation-delay:${i * 18}ms"></span>`;
    if (d > shown) html += `<span class="coin-more">+${d - shown} more</span>`;
    return html;
  }

  // ── 7-day bar chart (pure HTML, no overlap) ──────────────
  function barChart(history, key, target, label, unit) {
    const vals = history.map((h) => Number(h[key]) || 0);
    const max = Math.max(target * 1.2, ...vals, 1);
    const goalPct = (target / max) * 100;
    const bars = history
      .map((h, i) => {
        const v = vals[i];
        const isToday = i === history.length - 1;
        const over = key === "calories" ? v > target * 1.1 : false;
        return `<div class="bar ${isToday ? "today" : over ? "over" : ""}" style="height:${(v / max) * 100}%" title="${esc(h.label)}: ${fmt(v)}${unit}"></div>`;
      })
      .join("");
    const xs = history.map((h, i) => `<span class="${i === history.length - 1 ? "today" : ""}">${esc(h.label)}</span>`).join("");
    const avg = vals.reduce((a, b) => a + b, 0) / Math.max(vals.filter((v) => v > 0).length, 1);
    return `
      <div class="chart-title"><span>${label}</span><span class="faint">avg ${fmt(avg)}${unit} · goal ${fmt(target)}${unit}</span></div>
      <div class="chart"><div class="goal" style="bottom:${goalPct}%"><span>goal</span></div>${bars}</div>
      <div class="chart-x">${xs}</div>`;
  }

  // ── Prism probabilities (shown only inside "Why?") ───────
  const RISK = {
    glycemic_spike: "Sugar spike",
    protein_deficit: "Low protein",
    calorie_deficit: "Under-eating",
    sodium_excess: "Too much salt",
    micronutrient_gap: "Low fibre & micronutrients",
    balanced: "Balanced",
  };
  function prismBars(p) {
    if (!p) return `<p class="faint small">Not assessed yet.</p>`;
    const rows = Object.entries(p.risk_probabilities || {})
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => {
        const pct = r0(v * 100);
        const cls = k === "balanced" ? "ok" : k === p.risk_category ? "alert" : "";
        return `<div class="pbar"><span>${RISK[k] || k}</span><div class="track"><div class="fill ${cls}" style="width:${Math.max(2, pct)}%;${cls ? "" : "background:var(--line-2)"}"></div></div><b>${pct}%</b></div>`;
      })
      .join("");
    return `
      <p class="prism-note">Assessed by <b>Sarvam Prism</b>, a calibrated decision model. It's ${r0((p.immediate_concern || 0) * 100)}% likely this needs your attention today, with urgency ${Number(p.urgency_score || 0).toFixed(1)} on a 0–4 scale.</p>
      ${rows}`;
  }

  return { esc, icon, langLabel, hello, firstName, avatar, fmt, r0, statusOf, explainAlert, meters, miniMeter, rarity, coins, barChart, prismBars, RISK };
})();
