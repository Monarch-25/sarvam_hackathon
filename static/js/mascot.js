/**
 * Custom lightweight inline SVG Saathi Companion mascot.
 * States: "cheerful" | "proud" | "gentle-rest" — never angry or guilt-tripping.
 */

export function getMascotState(member) {
  const mealsToday = Number(member?.meals_count_today || 0);
  const streak = Number(member?.streak_days || 0);
  const firstName = String(member?.name || "friend").split(" ")[0];
  const prism = member?.last_prism || {};
  const concern = Number(prism.immediate_concern || 0);
  const langCode = member?.lang_code || "en-IN";

  if (mealsToday >= 3 || (mealsToday >= 2 && member.today_totals?.protein_g >= member.targets?.protein_g * 0.75)) {
    return {
      mood: "proud",
      line: `Lovely rhythm today, ${firstName}! Your energy and care streak are shining.`,
      sub: streak > 0 ? `${streak}-day habit flowing smoothly` : "Every small meal counts",
    };
  }

  if (mealsToday === 0) {
    const greet = langCode === "hi-IN" ? "Namaste" : langCode === "ta-IN" ? "Vanakkam" : langCode === "kn-IN" ? "Namaskara" : "Hi";
    return {
      mood: "gentle-rest",
      line: `${greet} ${firstName}! Whenever you're ready, tap your next meal node or speak naturally.`,
      sub: "No rush — calm starts count just as much",
    };
  }

  if (concern >= 0.55) {
    return {
      mood: "gentle-rest",
      line: `Thanks for checking in, ${firstName}. Let's balance your next plate with extra fiber or protein.`,
      sub: "A calm nudge is ready below",
    };
  }

  return {
    mood: "cheerful",
    line: `Great start, ${firstName}! Tap the pulsing meal when you eat — takes 5 seconds by voice or photo.`,
    sub: `${mealsToday} meal${mealsToday === 1 ? "" : "s"} logged today · keep it gentle`,
  };
}

export function renderMascotSVG(mood = "cheerful") {
  const isProud = mood === "proud";
  const isRest = mood === "gentle-rest";

  const eyes = isProud
    ? `<path d="M23 36c2-3.2 5.5-3.2 7.5 0" stroke="#244614" stroke-width="2.8" stroke-linecap="round" fill="none"/>
       <path d="M39.5 36c2-3.2 5.5-3.2 7.5 0" stroke="#244614" stroke-width="2.8" stroke-linecap="round" fill="none"/>`
    : isRest
    ? `<circle cx="26.5" cy="36" r="2.7" fill="#244614"/>
       <circle cx="43.5" cy="36" r="2.7" fill="#244614"/>
       <circle cx="27.4" cy="35" r="0.9" fill="#FFFFFF"/>
       <circle cx="44.4" cy="35" r="0.9" fill="#FFFFFF"/>`
    : `<circle cx="26.5" cy="35.5" r="3" fill="#244614"/>
       <circle cx="43.5" cy="35.5" r="3" fill="#244614"/>
       <circle cx="27.5" cy="34.4" r="1.1" fill="#FFFFFF"/>
       <circle cx="44.5" cy="34.4" r="1.1" fill="#FFFFFF"/>`;

  const mouth = isProud
    ? `<path d="M28 43.5c3.5 5 10.5 5 14 0" stroke="#244614" stroke-width="2.6" stroke-linecap="round" fill="none"/>`
    : isRest
    ? `<path d="M30.5 44.5c2.8 2.2 6.2 2.2 9 0" stroke="#244614" stroke-width="2.5" stroke-linecap="round" fill="none"/>`
    : `<path d="M29 43.5c3 3.6 9 3.6 12 0" stroke="#244614" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;

  const sparkle = isProud
    ? `<path d="M56 14l1.7 3.8 3.8 1.7-3.8 1.7-1.7 3.8-1.7-3.8-3.8-1.7 3.8-1.7z" fill="#F59E0B"/>
       <circle cx="13" cy="21" r="2.6" fill="#F59E0B"/>`
    : "";

  return `
    <svg viewBox="0 0 70 70" width="68" height="68" role="img" aria-label="Saathi companion mascot">
      ${sparkle}
      <!-- Soft shadow -->
      <ellipse cx="35" cy="63" rx="18" ry="4" fill="#CBDAAB" opacity="0.65"/>
      <!-- Leaf sprout crown -->
      <path d="M35 19c-2-9-11-12-13-6 2 6 8 9 13 6z" fill="#549632" stroke="#244614" stroke-width="2"/>
      <path d="M35 19c2-10 12-13 15-6-2 7-9 10-15 6z" fill="#77B850" stroke="#244614" stroke-width="2"/>
      <!-- Warm cream round companion body -->
      <rect x="13" y="20" width="44" height="40" rx="20" fill="#E8F1DC" stroke="#244614" stroke-width="2.4"/>
      <path d="M16 42c0 10 8.5 16 19 16s19-6 19-16v-2c-4 3-11 4.5-19 4.5S20 43 16 40v2z" fill="#CBDAAB" opacity="0.55"/>
      <!-- Rosy cheeks -->
      <ellipse cx="21" cy="41.5" rx="4" ry="2.5" fill="#F4A261" opacity="0.45"/>
      <ellipse cx="49" cy="41.5" rx="4" ry="2.5" fill="#F4A261" opacity="0.45"/>
      ${eyes}
      ${mouth}
    </svg>
  `;
}
