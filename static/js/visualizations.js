/**
 * Inline SVG visualizers for AaharSaathi:
 * - Vertical Winding Meal Trail (Duolingo + Petcare rhythm)
 * - Confidence Ring (~75% -> ~93% sweep)
 * - Protein Bricks (10g), Sugar Cubes (4g), Water Glasses
 * - Interactive Coin-Flip Consistency Rarity Ladder (BigInt exact 2^n up to 60d)
 * - Staircase Effort Scale & 30-Day Compounding Lens
 * - Sarvam Prism Calibrated Probability Gauge Meters
 */

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatBigOdds(days) {
  const d = Math.max(0, Math.min(60, Number(days) || 0));
  if (d === 0) return "1 in 1";
  try {
    const val = 2n ** BigInt(d);
    return `1 in ${val.toLocaleString("en-US")}`;
  } catch {
    return `1 in 2^${d}`;
  }
}

export function getRarityComparisonForDays(days) {
  const d = Math.max(0, Math.min(60, Number(days) || 0));
  const odds = formatBigOdds(d);
  if (d === 0) return { odds, tier: "Starting Line", copy: "Log 1 meal today to flip your very first coin!" };
  if (d <= 2) return { odds, tier: "First Spark", copy: `Flipping ${d} heads straight in a row.` };
  if (d <= 4) return { odds, tier: "Momentum", copy: `Flipping ${d} heads straight — tougher than calling a die roll.` };
  if (d <= 7) return { odds, tier: "Habit Forming", copy: `A full week straight — beating odds harder than guessing a month & day.` };
  if (d <= 12) return { odds, tier: "Rare Rhythm", copy: `Like flipping ${d} heads in a row — rarer than spotting a lucky four-leaf clover first glance.` };
  if (d <= 19) return { odds, tier: "Elite Flow", copy: `Harder than picking one exact seat inside a packed cricket stadium.` };
  if (d <= 29) return { odds, tier: "Extraordinary", copy: `Like winning a lucky coin flip against an entire neighbourhood!` };
  return { odds, tier: "Living Legend", copy: `Outside everyday chance — pure calm consistency turned into a superpower.` };
}

export function renderConfidenceRingSVG(pct = 75, size = 78) {
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const r = 32;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped / 100);
  const stroke = clamped >= 88 ? "#549632" : clamped >= 68 ? "#F59E0B" : "#D96B43";
  return `
    <div class="confidence-ring-wrap" style="width:${size}px;height:${size}px;">
      <svg viewBox="0 0 78 78" aria-hidden="true">
        <circle cx="39" cy="39" r="${r}" fill="none" stroke="#EAE9DB" stroke-width="7"></circle>
        <circle
          class="confidence-ring-progress"
          cx="39" cy="39" r="${r}" fill="none"
          stroke="${stroke}" stroke-width="7" stroke-linecap="round"
          stroke-dasharray="${circ.toFixed(1)}"
          stroke-dashoffset="${offset.toFixed(1)}"
        ></circle>
      </svg>
      <div class="confidence-ring-label">
        <div class="confidence-ring-num">~${clamped}%</div>
        <div class="confidence-ring-sub">${clamped >= 88 ? "Exact" : "Est."}</div>
      </div>
    </div>
  `;
}

export function renderMiniVisualBadges(totals = {}) {
  const pBricks = Math.max(0, Math.round((Number(totals.protein_g) || 0) / 10));
  const sCubes = Math.max(0, Math.round(((Number(totals.sugar_g) || 0) / 4) * 10) / 10);
  const brickSvg = `<svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true"><rect x="1" y="2" width="18" height="11" rx="3" fill="#549632" stroke="#244614" stroke-width="1.5"/><line x1="6" y1="5" x2="14" y2="5" stroke="#CBDAAB" stroke-width="1.5" stroke-linecap="round"/></svg>`;
  const cubeSvg = `<svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true"><rect x="2" y="2" width="14" height="14" rx="3" fill="#FFFBEB" stroke="#B45309" stroke-width="1.6"/><circle cx="7" cy="7" r="1.1" fill="#F59E0B"/><circle cx="11.5" cy="11" r="1.1" fill="#F59E0B"/></svg>`;
  return `
    <div class="mini-visual-row">
      <span class="mini-visual-chip">${brickSvg} ${pBricks} protein brick${pBricks === 1 ? "" : "s"} (${Math.round(totals.protein_g || 0)}g)</span>
      <span class="mini-visual-chip">${cubeSvg} ${sCubes} sugar cube${sCubes === 1 ? "" : "s"} (${Math.round(totals.sugar_g || 0)}g)</span>
    </div>
  `;
}

function renderNodeMiniRing(pct = 75) {
  const r = 38;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0, Math.min(100, pct)) / 100);
  const color = pct >= 88 ? "#549632" : "#F59E0B";
  return `
    <svg class="trail-node-ring" viewBox="0 0 86 86" aria-hidden="true">
      <circle cx="43" cy="43" r="${r}" fill="none" stroke="transparent" stroke-width="4.5"></circle>
      <circle cx="43" cy="43" r="${r}" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round"
        stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
        transform="rotate(-90 43 43)"></circle>
    </svg>
  `;
}

export function renderMealTrailHTML(member, chestClaimed = false) {
  const todayMeals = member.today_meals || [];
  const waterMl = Number(member.water_ml || 0);
  const waterTarget = Number(member.targets?.water_ml || 2500);
  const glassesDone = Math.round(waterMl / 250);
  const glassesTarget = Math.max(1, Math.round(waterTarget / 250));

  const slotDefs = [
    { key: "breakfast", title: "Morning / Breakfast", icon: "🌅", hint: "Poha, idli, paratha, oats..." },
    { key: "lunch", title: "Lunch", icon: "🍛", hint: "Dal, sabzi, roti, rice, bowl..." },
    { key: "snack", title: "Evening Snack", icon: "☕", hint: "Chai, fruit, chana, makhana..." },
    { key: "dinner", title: "Dinner", icon: "🌙", hint: "Light khichdi, paneer, soup..." },
  ];

  const slotMealMap = {};
  for (const m of todayMeals) {
    const t = String(m.meal_type || "snack").toLowerCase();
    if (!slotMealMap[t]) slotMealMap[t] = [];
    slotMealMap[t].push(m);
  }

  let nextActiveAssigned = false;
  const nodes = slotDefs.map((slot) => {
    const loggedList = slotMealMap[slot.key] || [];
    const logged = loggedList[0] || null;
    let state = "upcoming";
    if (logged) {
      state = "done";
    } else if (!nextActiveAssigned) {
      state = "active";
      nextActiveAssigned = true;
    }
    return {
      kind: "meal",
      key: slot.key,
      title: slot.title,
      icon: slot.icon,
      state,
      logged,
      extraCount: loggedList.length > 1 ? loggedList.length - 1 : 0,
      hint: slot.hint,
    };
  });

  nodes.push({
    kind: "water",
    key: "water",
    title: "Water Glasses",
    icon: "💧",
    state: glassesDone >= glassesTarget ? "done" : "water",
    glassesDone,
    glassesTarget,
  });

  const mealsCount = todayMeals.length;
  const chestUnlocked = mealsCount >= 2;
  nodes.push({
    kind: "chest",
    key: "chest",
    title: "Daily Care Chest",
    icon: chestClaimed ? "🌿" : chestUnlocked ? "🎁" : "🧰",
    state: chestClaimed ? "chest-claimed" : chestUnlocked ? "chest-ready" : "upcoming",
    mealsCount,
    chestUnlocked,
    chestClaimed,
  });

  // Winding S-curve connecting 6 nodes (left/right alternating at x=54 / x=336 inside 390x636 viewBox)
  const rowHeight = 106;
  const totalH = nodes.length * rowHeight;
  const pts = nodes.map((_, idx) => ({
    x: idx % 2 === 0 ? 54 : 336,
    y: idx * rowHeight + 48,
  }));
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const midY = (prev.y + curr.y) / 2;
    d += ` C ${prev.x} ${midY}, ${curr.x} ${midY}, ${curr.x} ${curr.y}`;
  }

  const rowsHtml = nodes
    .map((node, idx) => {
      const alignClass = idx % 2 === 0 ? "align-left" : "align-right";
      if (node.kind === "meal") {
        if (node.state === "done" && node.logged) {
          const pct = Number(node.logged.confidence_pct || 75);
          const cal = Math.round(node.logged.totals?.calories || 0);
          const prot = Math.round(node.logged.totals?.protein_g || 0);
          const more = node.extraCount > 0 ? ` +${node.extraCount} more` : "";
          return `
            <div class="trail-row ${alignClass}">
              <div class="trail-node-col">
                <button type="button" class="trail-node-btn is-done" data-trail-action="view-meal" data-meal-id="${node.logged.id}" aria-label="${escapeHtml(node.title)}: ${escapeHtml(node.logged.meal_name)}">
                  ${renderNodeMiniRing(pct)}
                  <span>${node.icon}</span>
                  <span class="trail-node-pct">~${pct}%</span>
                </button>
              </div>
              <button type="button" class="trail-info-card" data-trail-action="view-meal" data-meal-id="${node.logged.id}">
                <div class="trail-info-top">
                  <span class="trail-info-title">${escapeHtml(node.title)}</span>
                  <span class="trail-status-badge">${cal} kcal</span>
                </div>
                <div class="trail-info-desc">${escapeHtml(node.logged.meal_name)}${more} · ${prot}g protein</div>
              </button>
            </div>
          `;
        }

        const isActive = node.state === "active";
        return `
          <div class="trail-row ${alignClass}">
            <div class="trail-node-col">
              <button type="button" class="trail-node-btn ${isActive ? "is-active" : ""}" data-trail-action="log-meal" data-meal-type="${node.key}" aria-label="Log ${escapeHtml(node.title)}">
                <span>${node.icon}</span>
              </button>
            </div>
            <button type="button" class="trail-info-card ${isActive ? "is-active" : ""}" data-trail-action="log-meal" data-meal-type="${node.key}">
              <div class="trail-info-top">
                <span class="trail-info-title">${escapeHtml(node.title)}</span>
                <span class="trail-status-badge ${isActive ? "is-gold" : "is-muted"}">${isActive ? "Up Next" : "Optional"}</span>
              </div>
              <div class="trail-info-desc">${escapeHtml(node.hint)}</div>
              ${isActive ? `<span class="trail-cta-pill">🎙️ Log ${escapeHtml(node.title.split(" / ").pop())}</span>` : ""}
            </button>
          </div>
        `;
      }

      if (node.kind === "water") {
        const done = node.glassesDone >= node.glassesTarget;
        return `
          <div class="trail-row ${alignClass}">
            <div class="trail-node-col">
              <button type="button" class="trail-node-btn ${done ? "is-done" : "is-water"}" data-trail-action="add-water" aria-label="Log one glass of water">
                <span>${node.icon}</span>
                <span class="trail-node-pct" style="background:${done ? "#244614" : "#1B6073"};">${node.glassesDone}/${node.glassesTarget}</span>
              </button>
            </div>
            <button type="button" class="trail-info-card" data-trail-action="add-water">
              <div class="trail-info-top">
                <span class="trail-info-title">Water Glasses</span>
                <span class="trail-status-badge">${waterMl} ml</span>
              </div>
              <div class="trail-info-desc">${done ? "Daily hydration goal met — well done!" : "Tap to add 1 cool glass (+250 ml, +5 XP)."}</div>
              <span class="trail-cta-pill is-water">+1 Glass</span>
            </button>
          </div>
        `;
      }

      // Chest node
      const cls = node.chestClaimed ? "is-chest-claimed" : node.chestUnlocked ? "is-chest-ready" : "";
      return `
        <div class="trail-row ${alignClass}">
          <div class="trail-node-col">
            <button type="button" class="trail-node-btn ${cls}" data-trail-action="claim-chest" ${node.chestClaimed ? "disabled" : ""} aria-label="Daily Care Chest">
              <span>${node.icon}</span>
              ${node.chestUnlocked && !node.chestClaimed ? `<span class="trail-node-pct is-gold">+25 XP</span>` : ""}
            </button>
          </div>
          <button type="button" class="trail-info-card ${node.chestUnlocked && !node.chestClaimed ? "is-chest-ready" : ""}" data-trail-action="claim-chest" ${node.chestClaimed ? "disabled" : ""}>
            <div class="trail-info-top">
              <span class="trail-info-title">Daily Care Chest</span>
              <span class="trail-status-badge ${node.chestClaimed ? "" : node.chestUnlocked ? "is-gold" : "is-muted"}">
                ${node.chestClaimed ? "Opened" : node.chestUnlocked ? "Ready!" : `${node.mealsCount}/2 meals`}
              </span>
            </div>
            <div class="trail-info-desc">
              ${
                node.chestClaimed
                  ? "Today's bonus +25 XP reward is safely collected."
                  : node.chestUnlocked
                  ? "You logged 2+ meals today — tap to unwrap a surprise +25 XP boost!"
                  : "Log any 2 meals today to unlock your joyful care chest."
              }
            </div>
            ${node.chestUnlocked && !node.chestClaimed ? `<span class="trail-cta-pill is-gold">✨ Open Chest</span>` : ""}
          </button>
        </div>
      `;
    })
    .join("");

  return `
    <div class="trail-canvas" style="min-height:${totalH - 12}px;">
      <svg class="trail-path-svg" viewBox="0 0 390 ${totalH}" preserveAspectRatio="none" aria-hidden="true">
        <path d="${d}" fill="none" stroke="#CBDAAB" stroke-width="6" stroke-linecap="round" stroke-dasharray="10 12"></path>
      </svg>
      <div class="trail-nodes">${rowsHtml}</div>
    </div>
  `;
}

export function renderCoinFlipCoinsSVG(days) {
  const show = Math.min(12, Math.max(1, Number(days) || 1));
  const extra = Math.max(0, Number(days) - show);
  const coins = Array.from({ length: show }, (_, i) => {
    const shade = i % 2 === 0 ? "#F59E0B" : "#FBBF24";
    return `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="${shade}" stroke="#92400E" stroke-width="1.8"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="800" fill="#451A03" font-family="Fredoka,sans-serif">H</text></svg>`;
  }).join("");
  return coins + (extra > 0 ? `<span style="font-size:12px;font-weight:800;color:#92400E;align-self:center;">+${extra}</span>` : "");
}

export function renderCoinFlipLadderCard(currentDays, streakDays, aiQuote) {
  const info = getRarityComparisonForDays(currentDays);
  return `
    <section class="card card-gold" id="coinFlipCard">
      <div class="card-head">
        <div>
          <span class="section-kicker" style="color:var(--gold-ink);">Consistency Rarity</span>
          <h3 class="card-title">Coin-Flip Streak Ladder</h3>
        </div>
        <span class="trail-status-badge is-gold">${escapeHtml(info.tier)}</span>
      </div>
      <div class="coin-stage">
        <div class="coin-row" id="coinVisualRow">${renderCoinFlipCoinsSVG(currentDays)}</div>
        <div class="coin-odds-big" id="coinOddsLabel">${escapeHtml(info.odds)}</div>
        <p class="card-subtitle" id="coinDaysLabel"><strong>${currentDays} consecutive day${currentDays === 1 ? "" : "s"}</strong> — ${escapeHtml(info.copy)}</p>
      </div>
      <label class="sr-only" for="coinFlipSlider">Explore coin-flip odds from 1 to 60 days</label>
      <input id="coinFlipSlider" class="earthy-slider" type="range" min="1" max="60" value="${Math.max(1, Math.min(60, currentDays))}" />
      <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:800;color:var(--gold-ink);">
        <span>1d</span>
        <span>Your streak: ${streakDays}d</span>
        <span>30d (1 in 1B+)</span>
        <span>60d</span>
      </div>
      <div style="background:#FFFFFF;border:1.5px solid var(--gold-border);border-radius:16px;padding:10px 12px;font-size:13px;font-weight:700;color:var(--ink-body);">
        “${escapeHtml(aiQuote || info.copy)}”
      </div>
      <button type="button" class="btn btn-secondary btn-sm btn-block" data-action="refresh-analogy">
        ✨ Fresh Personal Analogy
      </button>
    </section>
  `;
}

export function renderProteinBricksCard(tangible, activeSwap = "eggs") {
  const done = Math.min(18, Number(tangible.protein_bricks_done || 0));
  const target = Math.min(18, Math.max(done, Number(tangible.protein_bricks_target || 8)));
  const gap = Math.round(Number(tangible.protein_gap_g || 0));
  const eq = tangible.protein_equivalents || {};

  let swapText = "You hit your daily protein bricks! Great muscle recovery.";
  if (gap > 0) {
    if (activeSwap === "eggs") swapText = `Add about ${eq.boiled_eggs || 1} boiled egg${eq.boiled_eggs === 1 ? "" : "s"} to close the ${gap}g gap.`;
    else if (activeSwap === "paneer") swapText = `Add roughly ${eq.paneer_g || 50}g fresh paneer (or tofu) to close the ${gap}g gap.`;
    else swapText = `Enjoy ~${eq.dal_katoris || 1} thick katori${eq.dal_katoris === 1 ? "" : "s"} of moong/toor dal + curd.`;
  }

  const bricks = Array.from({ length: target }, (_, i) => {
    const filled = i < done;
    return `<svg width="26" height="17" viewBox="0 0 26 17" aria-hidden="true">
      <rect x="1" y="1.5" width="24" height="14" rx="3.5" fill="${filled ? "#549632" : "#EFECE1"}" stroke="${filled ? "#244614" : "#C8C8B0"}" stroke-width="1.5" ${filled ? "" : 'stroke-dasharray="3 2"'}/>
      ${filled ? '<line x1="6" y1="5.5" x2="20" y2="5.5" stroke="#CBDAAB" stroke-width="1.5" stroke-linecap="round"/>' : ""}
    </svg>`;
  }).join("");

  return `
    <section class="card">
      <div class="card-head">
        <div>
          <span class="section-kicker">1 Brick = 10g Protein</span>
          <h3 class="card-title">Protein Building Bricks</h3>
        </div>
        <span class="trail-status-badge">${tangible.protein_bricks_done}/${tangible.protein_bricks_target}</span>
      </div>
      <div class="brick-wall">${bricks}</div>
      <p class="card-subtitle">${escapeHtml(swapText)}</p>
      <div class="swap-pills" role="group" aria-label="Indian protein swap options">
        <button type="button" class="swap-pill ${activeSwap === "eggs" ? "is-active" : ""}" data-protein-swap="eggs">🥚 Eggs</button>
        <button type="button" class="swap-pill ${activeSwap === "paneer" ? "is-active" : ""}" data-protein-swap="paneer">🧀 Paneer</button>
        <button type="button" class="swap-pill ${activeSwap === "dal" ? "is-active" : ""}" data-protein-swap="dal">🥣 Dal</button>
      </div>
    </section>
  `;
}

export function renderSugarCubesCard(tangible) {
  const cubes = Number(tangible.sugar_cubes || 0);
  const limit = Number(tangible.sugar_limit_cubes || 8);
  const totalSlots = Math.min(16, Math.max(Math.ceil(cubes), Math.ceil(limit)));
  const excess = Number(tangible.excess_sugar_g || 0);

  const items = Array.from({ length: totalSlots }, (_, i) => {
    const filled = i < Math.round(cubes);
    const over = filled && i >= Math.floor(limit);
    const fill = !filled ? "#F7F6F0" : over ? "#D96B43" : "#FBBF24";
    const stroke = !filled ? "#C8C8B0" : over ? "#9E3D1C" : "#92400E";
    return `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.6" ${filled ? "" : 'stroke-dasharray="3 2"'}/>
      ${filled ? `<circle cx="9" cy="9" r="1.3" fill="${over ? "#FDEDE6" : "#FFFBEB"}"/><circle cx="15" cy="14" r="1.3" fill="${over ? "#FDEDE6" : "#FFFBEB"}"/>` : ""}
    </svg>`;
  }).join("");

  return `
    <section class="card ${excess > 0 ? "card-terra" : ""}">
      <div class="card-head">
        <div>
          <span class="section-kicker" style="${excess > 0 ? "color:var(--terra-ink);" : ""}">1 Cube = 4g Sugar</span>
          <h3 class="card-title">Sugar Cubes Today</h3>
        </div>
        <span class="trail-status-badge ${excess > 0 ? "is-gold" : ""}" style="${excess > 0 ? "background:#FDEDE6;color:#9E3D1C;" : ""}">${cubes} / ${limit}</span>
      </div>
      <div class="brick-wall">${items}</div>
      <p class="card-subtitle">${excess > 0 ? `About ${Math.round(excess)}g above your gentle daily limit — pair sweet bites with fiber or a walk.` : "Right inside your gentle daily sugar cushion."}</p>
    </section>
  `;
}

export function renderWaterGlassesCard(tangible, waterMl) {
  const done = Math.round(Number(tangible.water_glasses_done || 0));
  const target = Math.min(12, Math.max(8, Number(tangible.water_glasses_target || 10)));
  const glasses = Array.from({ length: target }, (_, i) => {
    const filled = i < done;
    return `<svg width="26" height="32" viewBox="0 0 26 32" aria-hidden="true">
      <path d="M4 5h18l-2 23H6L4 5z" fill="${filled ? "#63B9CE" : "#F2F1E6"}" stroke="${filled ? "#1B6073" : "#C8C8B0"}" stroke-width="1.8" stroke-linejoin="round"/>
      ${filled ? '<path d="M7 13h12l-1 13H8L7 13z" fill="#2B8EA8" opacity="0.55"/>' : ""}
      <line x1="8" y1="9" x2="10" y2="23" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/>
    </svg>`;
  }).join("");

  return `
    <section class="card">
      <div class="card-head">
        <div>
          <span class="section-kicker" style="color:var(--water-ink);">1 Glass = 250 ml</span>
          <h3 class="card-title">Water Glasses</h3>
        </div>
        <span class="trail-status-badge" style="background:var(--water-soft);color:var(--water-ink);">${waterMl} ml</span>
      </div>
      <div class="water-grid">${glasses}</div>
      <button type="button" class="btn btn-secondary btn-block" data-action="add-water" style="background:var(--water-soft);color:var(--water-ink);border-color:#B5DCE6;">
        💧 +1 Cool Glass (+250 ml · +5 XP)
      </button>
    </section>
  `;
}

export function renderEffortStaircaseCard(effort = {}) {
  const flights = Number(effort.flights_stairs || 0);
  const walkMin = Number(effort.brisk_walk_min || 0);
  return `
    <section class="card">
      <div class="card-head">
        <div>
          <span class="section-kicker">Staircase Effort Scale</span>
          <h3 class="card-title">Everyday Energy Lens</h3>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:14px;">
        <svg width="86" height="62" viewBox="0 0 86 62" aria-hidden="true" style="flex-shrink:0;">
          <path d="M6 54h16V42h16V30h16V18h16V8h10" fill="none" stroke="${flights > 0 ? "#D96B43" : "#549632"}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="${flights > 0 ? 46 : 70}" cy="${flights > 0 ? 22 : 12}" r="5.5" fill="${flights > 0 ? "#F59E0B" : "#549632"}" stroke="#244614" stroke-width="1.5"/>
          <line x1="4" y1="57" x2="82" y2="57" stroke="#DFDFCC" stroke-width="2" stroke-linecap="round"/>
        </svg>
        <div style="display:flex;flex-direction:column;gap:4px;">
          <p style="font-size:13.5px;font-weight:700;color:var(--leaf-ink);">${escapeHtml(effort.headline || "Steady balance today!")}</p>
          <p class="card-subtitle">${flights > 0 ? `${flights} flights · ~${walkMin} min brisk walk` : "No extra catch-up needed"}</p>
        </div>
      </div>
    </section>
  `;
}

export function render30DayLensCard(proj = {}) {
  return `
    <section class="card card-sage">
      <div class="card-head">
        <div>
          <span class="section-kicker">30-Day Compounding Lens</span>
          <h3 class="card-title">Where Today's Pace Leads</h3>
        </div>
      </div>
      <div class="bento-grid-2">
        <div style="background:#FFFFFF;border:1.5px solid var(--bg-sage-pill);border-radius:16px;padding:11px;text-align:center;">
          <div style="font-family:var(--font-display);font-size:21px;font-weight:700;color:var(--leaf-ink);">${proj.monthly_protein_kg ?? 0} kg</div>
          <div style="font-size:11.5px;font-weight:800;color:var(--ink-muted);">Monthly protein bricks</div>
        </div>
        <div style="background:#FFFFFF;border:1.5px solid var(--bg-sage-pill);border-radius:16px;padding:11px;text-align:center;">
          <div style="font-family:var(--font-display);font-size:21px;font-weight:700;color:${Number(proj.monthly_sugar_excess_kg) > 0 ? "var(--terra-ink)" : "var(--gold-ink)"};">${proj.monthly_sugar_kg ?? 0} kg</div>
          <div style="font-size:11.5px;font-weight:800;color:var(--ink-muted);">Monthly sugar total</div>
        </div>
      </div>
      <p class="card-subtitle" style="color:var(--leaf-ink);">${escapeHtml(proj.headline || "")}</p>
    </section>
  `;
}

const PRISM_PRETTY = {
  glycemic_spike: "Glycemic Spike",
  protein_deficit: "Protein Deficit",
  calorie_deficit: "Calorie Deficit",
  sodium_excess: "Sodium / Fried Load",
  micronutrient_gap: "Fiber / Micronutrients",
  balanced: "Balanced & Safe",
};

export function renderPrismGaugeMeters(prism) {
  if (!prism) {
    return `<p class="card-subtitle">No safety scan yet. Tap “Re-check” to run a live check.</p>`;
  }
  const concernPct = Math.round((Number(prism.immediate_concern) || 0) * 100);
  const urg = Number(prism.urgency_score || 0);
  const urgPct = Math.min(100, Math.round((urg / 4) * 100));
  const probs = prism.risk_probabilities || {};
  const sortedProbs = Object.entries(probs).sort((a, b) => Number(b[1]) - Number(a[1])).slice(0, 4);

  const barRow = (label, pct, color) => `
    <div class="prism-meter-row">
      <div class="prism-meter-head">
        <span>${escapeHtml(label)}</span>
        <span>${pct}%</span>
      </div>
      <div class="prism-bar-track">
        <div class="prism-bar-fill" style="width:${pct}%;background:${color};"></div>
      </div>
    </div>
  `;

  return `
    <div class="prism-meter-list">
      ${barRow("Immediate Concern Risk", concernPct, concernPct >= 55 ? "#D96B43" : concernPct >= 30 ? "#F59E0B" : "#549632")}
      <div class="prism-meter-row">
        <div class="prism-meter-head">
          <span>Urgency Score (0–4)</span>
          <span>${urg.toFixed(1)} / 4.0</span>
        </div>
        <div class="prism-bar-track">
          <div class="prism-bar-fill" style="width:${urgPct}%;background:${urg >= 2.2 ? "#D96B43" : urg >= 1.2 ? "#F59E0B" : "#549632"};"></div>
        </div>
      </div>
      <div style="height:2px;background:var(--border-warm);border-radius:99px;margin:2px 0;"></div>
      <span class="section-kicker">Risk Category Distribution</span>
      ${sortedProbs.map(([k, v]) => barRow(PRISM_PRETTY[k] || k, Math.round(Number(v) * 100), k === "balanced" ? "#549632" : "#D96B43")).join("")}
    </div>
  `;
}
