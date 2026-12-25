/**
 * Lightweight pure CSS/SVG confetti burst & floating +XP pop.
 * Automatically skipped when prefers-reduced-motion: reduce is set.
 */

const COLORS = ["#549632", "#F59E0B", "#CBDAAB", "#D96B43", "#2B8EA8", "#FFFFFF"];

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function celebrateXP(xpAmount = 5, label = "") {
  const layer = document.getElementById("celebrationLayer");
  if (!layer) return;

  if (!prefersReducedMotion()) {
    const count = xpAmount >= 25 ? 24 : 14;
    for (let i = 0; i < count; i++) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 75 + Math.random() * 115;
      const dx = Math.round(Math.cos(angle) * dist);
      const dy = Math.round(Math.sin(angle) * dist - 40);
      const rot = Math.round((Math.random() - 0.5) * 540);
      piece.style.background = COLORS[i % COLORS.length];
      piece.style.setProperty("--dx", `${dx}px`);
      piece.style.setProperty("--dy", `${dy}px`);
      piece.style.setProperty("--rot", `${rot}deg`);
      piece.style.animationDelay = `${Math.random() * 0.08}s`;
      layer.appendChild(piece);
      setTimeout(() => piece.remove(), 1100);
    }
  }

  const pop = document.createElement("div");
  pop.className = "xp-float";
  pop.textContent = label ? `+${xpAmount} XP · ${label}` : `+${xpAmount} XP`;
  layer.appendChild(pop);
  setTimeout(() => pop.remove(), 1250);
}
