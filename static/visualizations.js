/**
 * Custom crisp SVG visualizers for AaharSaathi (zero fragile external chart dependencies).
 * Includes: Macro Rings, 7-Day Trend Chart, Coin-Flip Rarity Ladder, Tangible Sugar Cubes
 * & Protein Bricks, Staircase Effort, and Sarvam Prism Calibrated Probability Bars.
 */

window.AaharViz = (() => {
  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ringSVG(value, target, color, label, unit, size = 84, warnOver = false) {
    const safeTarget = Math.max(Number(target) || 1, 1);
    const ratio = (Number(value) || 0) / safeTarget;
    const pct = Math.min(1, Math.max(0, ratio));
    const strokeW = 8;
    const r = (size - strokeW) / 2;
    const circ = 2 * Math.PI * r;
    const dashOffset = circ * (1 - pct);
    const activeColor = warnOver && ratio > 1 ? "#DC2626" : color;
    const pctLabel = Math.round(ratio * 100);

    return `
      <div class="ring-item">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="${esc(label)} ${pctLabel}%">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#EAE4DA" stroke-width="${strokeW}" />
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${activeColor}"
                  stroke-width="${strokeW}" stroke-linecap="round"
                  stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}"
                  transform="rotate(-90 ${size / 2} ${size / 2})" />
          <text x="50%" y="48%" dominant-baseline="middle" text-anchor="middle" class="ring-val">${Math.round(value)}</text>
          <text x="50%" y="66%" dominant-baseline="middle" text-anchor="middle" class="ring-unit">/${Math.round(safeTarget)}${esc(unit)}</text>
        </svg>
        <div class="ring-label ${warnOver && ratio > 1 ? "text-danger" : ""}">${esc(label)} <span class="ring-pct">${pctLabel}%</span></div>
      </div>
    `;
  }

  function renderMacroRings(member) {
    const t = member.today_totals || {};
    const tgt = member.targets || {};
    return `
      <div class="rings-grid">
        ${ringSVG(t.calories, tgt.calories, "#0F766E", "Calories", "", 92, true)}
        ${ringSVG(t.protein_g, tgt.protein_g, "#2563EB", "Protein", "g", 92, false)}
        ${ringSVG(t.carbs_g, tgt.carbs_g, "#D97706", "Carbs", "g", 92, false)}
        ${ringSVG(t.fat_g, tgt.fat_g, "#7C3AED", "Fat", "g", 92, false)}
        ${ringSVG(t.fiber_g, tgt.fiber_g, "#059669", "Fiber", "g", 92, false)}
        ${ringSVG(t.sugar_g, tgt.sugar_g, "#E07A5F", "Sugar Limit", "g", 92, true)}
      </div>
    `;
  }

  function render7DayChart(history, targets) {
    if (!history || !history.length) return `<p class="muted">No trend data yet.</p>`;
    const width = 620;
    const height = 220;
    const padL = 44;
    const padR = 16;
    const padT = 22;
    const padB = 34;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;
    const calTarget = Math.max(Number(targets.calories) || 2000, 1);
    const protTarget = Math.max(Number(targets.protein_g) || 80, 1);
    const maxCal = Math.max(calTarget * 1.15, ...history.map((d) => Number(d.calories) || 0), 100);
    const step = chartW / history.length;
    const barW = Math.min(34, step * 0.42);
    const targetY = padT + chartH - (calTarget / maxCal) * chartH;

    let bars = "";
    const protPoints = [];
    history.forEach((d, i) => {
      const cx = padL + i * step + step / 2;
      const calVal = Number(d.calories) || 0;
      const barH = Math.max(2, (calVal / maxCal) * chartH);
      const y = padT + chartH - barH;
      const isToday = i === history.length - 1;
      const fill = isToday ? "#0F766E" : "#99CBC4";
      bars += `
        <g class="chart-bar-group">
          <title>${esc(d.label)}: ${Math.round(calVal)} kcal · ${d.protein_g}g protein · ${d.sugar_g}g sugar</title>
          <rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="6" fill="${fill}" />
          <text x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" class="chart-val">${Math.round(calVal)}</text>
          <text x="${cx.toFixed(1)}" y="${height - 10}" text-anchor="middle" class="chart-axis ${isToday ? "chart-axis-today" : ""}">${esc(d.label)}</text>
        </g>
      `;

      // Scale protein line proportionally against cal target height band
      const pRatio = Math.min(1.15, (Number(d.protein_g) || 0) / protTarget);
      const py = padT + chartH - pRatio * chartH * 0.85;
      protPoints.push({ x: cx, y: py, val: d.protein_g });
    });

    const linePath = protPoints.map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const dots = protPoints
      .map(
        (p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#2563EB" stroke="#fff" stroke-width="2"><title>Protein: ${p.val}g</title></circle>`
      )
      .join("");

    return `
      <div class="chart-wrap">
        <div class="chart-legend">
          <span><i class="dot" style="background:#0F766E"></i> Calories (kcal)</span>
          <span><i class="dot" style="background:#2563EB"></i> Protein % of Target</span>
          <span><i class="dot-line"></i> Daily Calorie Target (${calTarget})</span>
        </div>
        <svg viewBox="0 0 ${width} ${height}" class="responsive-svg" role="img" aria-label="7-day calories and protein chart">
          <line x1="${padL}" y1="${targetY.toFixed(1)}" x2="${width - padR}" y2="${targetY.toFixed(1)}" stroke="#E07A5F" stroke-width="1.5" stroke-dasharray="5 5" />
          <text x="${padL - 6}" y="${(targetY + 4).toFixed(1)}" text-anchor="end" class="chart-target-lbl">Goal</text>
          <line x1="${padL}" y1="${padT + chartH}" x2="${width - padR}" y2="${padT + chartH}" stroke="#E5DFD3" stroke-width="1.5" />
          ${bars}
          <path d="${linePath}" fill="none" stroke="#2563EB" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
          ${dots}
        </svg>
      </div>
    `;
  }

  function rarityInfo(days) {
    const d = Math.max(0, Math.min(60, Number(days) || 0));
    const odds = Math.pow(2, d);
    let story = "";
    let tier = "";
    if (d === 0) {
      tier = "Starting Line";
      story = "Log one meal to start flipping your winning streak coin!";
    } else if (d <= 2) {
      tier = "First Spark";
      story = `Getting heads ${d} time${d > 1 ? "s" : ""} straight (1 in ${odds}). Every big habit starts here.`;
    } else if (d <= 5) {
      tier = "Momentum Builder";
      story = `Like flipping ${d} straight heads (1 in ${odds}) — harder than picking the winning suit twice in a row!`;
    } else if (d <= 9) {
      tier = "Rare Consistency";
      story = `Like flipping ${d} straight heads (1 in ${odds.toLocaleString()}) — beating odds tougher than guessing a random birthday in a year!`;
    } else if (d <= 14) {
      tier = "Outlier Discipline";
      story = `Flipping ${d} straight heads (1 in ${odds.toLocaleString()}) — rarer than spotting a four-leaf clover on your very first glance!`;
    } else if (d <= 21) {
      tier = "Elite Consistency";
      story = `Flipping ${d} straight heads (1 in ${odds.toLocaleString()}) — harder than picking one exact seat in a packed cricket stadium!`;
    } else if (d <= 30) {
      tier = "Extraordinary Streak";
      story = `Flipping ${d} straight heads (1 in ${odds.toLocaleString()}) — roughly like winning back-to-back citywide raffles!`;
    } else {
      tier = "Outside Everyday Odds";
      story = `Flipping ${d} straight heads (1 in ${odds.toLocaleString()}) — like the user's 100-σ coin-flip intuition: pure compounding lifestyle mastery!`;
    }
    return { d, odds, tier, story };
  }

  function renderRarityLadderSVG(actualStreak, previewDays) {
    const info = rarityInfo(previewDays);
    const milestones = [1, 3, 7, 14, 21, 30, 45, 60];
    const width = 620;
    const height = 148;
    const padX = 34;
    const barW = width - padX * 2;
    const pct = Math.min(1, previewDays / 60);

    const nodes = milestones
      .map((m) => {
        const x = padX + (m / 60) * barW;
        const reached = previewDays >= m;
        const isActual = actualStreak === m;
        return `
          <g>
            <line x1="${x}" y1="62" x2="${x}" y2="74" stroke="${reached ? "#0F766E" : "#D6CEC2"}" stroke-width="2" />
            <circle cx="${x}" cy="56" r="${isActual ? 9 : 6}" fill="${reached ? "#0F766E" : "#E5DFD3"}" stroke="${isActual ? "#FDE68A" : "#fff"}" stroke-width="2.5" />
            <text x="${x}" y="92" text-anchor="middle" class="ladder-lbl ${reached ? "ladder-lbl-active" : ""}">${m}d</text>
            <text x="${x}" y="108" text-anchor="middle" class="ladder-sub">2^${m}</text>
          </g>
        `;
      })
      .join("");

    const markerX = padX + pct * barW;
    const coinShow = Math.min(previewDays, 12);
    const coins = Array.from({ length: coinShow }, (_, i) => `<span class="coin-chip">H</span>`).join("") +
      (previewDays > 12 ? `<span class="coin-more">+${previewDays - 12} more heads!</span>` : "");

    return `
      <div class="rarity-card">
        <div class="rarity-top">
          <div>
            <span class="badge-tier">${esc(info.tier)}</span>
            <h4>${previewDays}-Day Streak ≈ <span class="odds-highlight">1 in ${info.odds.toLocaleString()}</span></h4>
          </div>
          <div class="coin-strip" aria-label="Coin flip streak">${coins}</div>
        </div>
        <svg viewBox="0 0 ${width} ${height}" class="responsive-svg">
          <defs>
            <linearGradient id="rarityGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#99F6E4" />
              <stop offset="50%" stop-color="#0F766E" />
              <stop offset="100%" stop-color="#E07A5F" />
            </linearGradient>
          </defs>
          <rect x="${padX}" y="52" width="${barW}" height="8" rx="4" fill="#ECE6DC" />
          <rect x="${padX}" y="52" width="${(barW * pct).toFixed(1)}" height="8" rx="4" fill="url(#rarityGrad)" />
          ${nodes}
          <polygon points="${markerX - 6},24 ${markerX + 6},24 ${markerX},35" fill="#E07A5F" />
          <text x="${Math.min(width - 44, Math.max(44, markerX))}" y="18" text-anchor="middle" class="ladder-marker">
            ${previewDays === actualStreak ? `Current: ${previewDays}d` : `What if: ${previewDays}d`}
          </text>
          <text x="${width / 2}" y="136" text-anchor="middle" class="ladder-note">
            Exponential rarity: every single day you stay consistent DOUBLES how extraordinary your streak is!
          </text>
        </svg>
        <p class="rarity-story">${esc(info.story)}</p>
      </div>
    `;
  }

  function renderTangibleUnitsSVG(analogies) {
    const u = (analogies && analogies.tangible_units) || {};
    const sugarCubes = Math.round(u.sugar_cubes || 0);
    const limitCubes = Math.round(u.sugar_limit_cubes || 8);
    const displaySugar = Math.min(Math.max(sugarCubes, limitCubes), 30);

    let cubesHTML = "";
    for (let i = 0; i < displaySugar; i++) {
      const isFilled = i < sugarCubes;
      const isExcess = i >= limitCubes && isFilled;
      cubesHTML += `<div class="sugar-cube ${isFilled ? (isExcess ? "excess" : "filled") : "empty"}" title="1 sugar cube ≈ 4g"></div>`;
    }
    const extraSugarNote = sugarCubes > 30 ? `<span class="tiny-pill danger">+${sugarCubes - 30} more!</span>` : "";

    const doneBricks = Math.min(u.protein_bricks_done || 0, 20);
    const tgtBricks = Math.min(Math.max(u.protein_bricks_target || 7, doneBricks), 20);
    let bricksHTML = "";
    for (let i = 0; i < tgtBricks; i++) {
      bricksHTML += `<div class="protein-brick ${i < doneBricks ? "built" : "gap"}" title="1 brick = 10g protein">10g</div>`;
    }

    const eq = u.protein_equivalents || {};
    const glassesDone = Math.round(u.water_glasses_done || 0);
    const glassesTarget = Math.min(Math.max(u.water_glasses_target || 10, glassesDone), 16);
    let glassesHTML = "";
    for (let i = 0; i < glassesTarget; i++) {
      glassesHTML += `<div class="water-glass ${i < glassesDone ? "full" : ""}" title="250ml glass"></div>`;
    }

    return `
      <div class="tangible-grid">
        <div class="tangible-box">
          <div class="tangible-head">
            <strong>🍬 Sugar Cubes (4g each)</strong>
            <span class="${u.excess_sugar_g > 0 ? "text-danger" : "text-ok"}">${u.sugar_cubes} / ${u.sugar_limit_cubes} cubes</span>
          </div>
          <div class="cubes-wrap">${cubesHTML}${extraSugarNote}</div>
          <p class="tangible-caption">
            ${u.excess_sugar_g > 0
              ? `<strong>${u.excess_sugar_g}g over limit</strong> — red cubes show the extra glucose load to walk off.`
              : `Within your daily cube budget! Great glycemic calm.`}
          </p>
        </div>

        <div class="tangible-box">
          <div class="tangible-head">
            <strong>🧱 Protein Bricks (10g each)</strong>
            <span>${u.protein_bricks_done} / ${u.protein_bricks_target} built</span>
          </div>
          <div class="bricks-wrap">${bricksHTML}</div>
          <p class="tangible-caption">
            ${u.protein_gap_g > 0
              ? `Gap of <strong>${u.protein_gap_g}g</strong> ≈ <strong>${eq.boiled_eggs} boiled eggs</strong>, <strong>${eq.paneer_g}g paneer</strong>, or <strong>${eq.dal_katoris} katori dal</strong>.`
              : `Target hit! Every muscle-repair brick is stacked for today.`}
          </p>
        </div>

        <div class="tangible-box">
          <div class="tangible-head">
            <strong>💧 Hydration Glasses (250ml)</strong>
            <span>${u.water_glasses_done} / ${u.water_glasses_target} glasses</span>
          </div>
          <div class="glasses-wrap">${glassesHTML}</div>
          <p class="tangible-caption">Tap <strong>+250ml Water</strong> anytime in Member Studio to fill the next glass.</p>
        </div>
      </div>
    `;
  }

  function renderEffortAndProjection(analogies) {
    const eff = (analogies && analogies.effort_analogy) || {};
    const proj = (analogies && analogies.projection_30d) || {};
    const steps = Math.min(Math.max(eff.flights_stairs || 0, 0), 12);
    let stairsSVG = "";
    for (let i = 0; i < Math.max(steps, 1); i++) {
      const h = 14 + i * 7;
      const x = 18 + i * 20;
      const y = 104 - h;
      stairsSVG += `<rect x="${x}" y="${y}" width="18" height="${h}" rx="3" fill="${steps > 0 ? "#E07A5F" : "#CBD5E1"}" opacity="${steps > 0 ? 0.45 + (i / 14) : 0.4}" />`;
    }

    return `
      <div class="effort-grid">
        <div class="tangible-box">
          <div class="tangible-head"><strong>🪜 Real-World Effort Scale</strong></div>
          <div class="effort-row">
            <svg viewBox="0 0 280 112" class="effort-svg">${stairsSVG}</svg>
            <div class="effort-metrics">
              <div class="eff-stat"><strong>${eff.flights_stairs || 0}</strong><span>flights of stairs</span></div>
              <div class="eff-stat"><strong>${eff.brisk_walk_min || 0}m</strong><span>brisk walk</span></div>
              <div class="eff-stat"><strong>${eff.cricket_sprints || 0}</strong><span>pitch sprints</span></div>
            </div>
          </div>
          <p class="tangible-caption">${esc(eff.headline || "")}</p>
        </div>

        <div class="tangible-box">
          <div class="tangible-head"><strong>📅 30-Day Compounding Lens</strong></div>
          <div class="proj-numbers">
            <div class="proj-pill"><strong>${proj.monthly_protein_kg || 0} kg</strong><span>monthly protein bricks</span></div>
            <div class="proj-pill"><strong>${proj.monthly_sugar_kg || 0} kg</strong><span>30-day sugar pace</span></div>
            <div class="proj-pill ${Math.abs(proj.cal_delta || 0) > 400 ? "warn" : ""}"><strong>${proj.cal_delta >= 0 ? "+" : ""}${proj.cal_delta || 0}</strong><span>kcal/day delta</span></div>
          </div>
          <p class="tangible-caption">${esc(proj.headline || "")}</p>
        </div>
      </div>
    `;
  }

  function renderPrismRiskBars(prism) {
    if (!prism) return `<p class="muted">No Sarvam Prism scan yet. Log a meal or run a live check.</p>`;
    const concernPct = Math.round((Number(prism.immediate_concern) || 0) * 100);
    const urgScore = Number(prism.urgency_score || 0);
    const urgPct = Math.min(100, (urgScore / 4) * 100);
    const concernColor = concernPct >= 65 ? "#DC2626" : concernPct >= 40 ? "#D97706" : "#0F766E";

    const labelMap = {
      glycemic_spike: "Glycemic Spike",
      protein_deficit: "Protein Deficit",
      calorie_deficit: "Calorie Deficit",
      sodium_excess: "Sodium Excess",
      micronutrient_gap: "Micronutrient Gap",
      balanced: "Balanced & Safe",
    };

    const probs = Object.entries(prism.risk_probabilities || {}).sort((a, b) => b[1] - a[1]);
    const barsHTML = probs
      .map(([k, v]) => {
        const p = Math.round(Number(v) * 100);
        const col = k === "balanced" ? "#0F766E" : k === prism.risk_category ? "#E07A5F" : "#94A3B8";
        return `
          <div class="prob-row">
            <span class="prob-name">${esc(labelMap[k] || k)}</span>
            <div class="prob-track"><div class="prob-fill" style="width:${Math.max(2, p)}%;background:${col}"></div></div>
            <span class="prob-val">${p}%</span>
          </div>
        `;
      })
      .join("");

    return `
      <div class="prism-panel">
        <div class="prism-kpis">
          <div class="prism-kpi">
            <span class="kpi-label">Immediate Concern (<code>noul</code>)</span>
            <strong style="color:${concernColor}">${concernPct}%</strong>
            <div class="mini-track"><div class="mini-fill" style="width:${concernPct}%;background:${concernColor}"></div></div>
          </div>
          <div class="prism-kpi">
            <span class="kpi-label">Urgency Score (<code>0–4</code>)</span>
            <strong>${urgScore.toFixed(2)} / 4.0</strong>
            <div class="mini-track"><div class="mini-fill" style="width:${urgPct}%;background:${urgScore >= 2.2 ? "#DC2626" : "#0F766E"}"></div></div>
          </div>
          <div class="prism-kpi">
            <span class="kpi-label">Primary Category (<code>choice</code>)</span>
            <strong class="cat-badge">${esc(labelMap[prism.risk_category] || prism.risk_category)}</strong>
          </div>
        </div>
        <div class="prob-list">${barsHTML}</div>
      </div>
    `;
  }

  return {
    renderMacroRings,
    render7DayChart,
    renderRarityLadderSVG,
    renderTangibleUnitsSVG,
    renderEffortAndProjection,
    renderPrismRiskBars,
    rarityInfo,
  };
})();
