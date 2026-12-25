import type { AlertItem, MemberSummary } from "./types";

const LANG_META: Record<string, { label: string; hello: string }> = {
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

export const RISK_LABELS: Record<string, string> = {
  glycemic_spike: "Sugar spike",
  protein_deficit: "Low protein",
  calorie_deficit: "Under-eating",
  sodium_excess: "Too much salt",
  micronutrient_gap: "Low fibre & micronutrients",
  balanced: "Balanced",
};

export const langLabel = (code?: string) => (code && LANG_META[code]?.label) || code || "English";
export const helloWord = (code?: string) => (code && LANG_META[code]?.hello) || "Hi";
export const firstName = (name?: string) => String(name || "").split(" (")[0].trim();

export function greetingName(fullName?: string): string {
  const s = (fullName || "").trim();
  if (s.startsWith("Coach ")) return s.split(" ").slice(0, 2).join(" ");
  return s.split(" ")[0] || "there";
}

export function timeGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function initials(name?: string): string {
  const m = /\(([^)]+)\)/.exec(name || "");
  const base = m ? m[1] : firstName(name);
  return base.slice(0, 1).toUpperCase() || "?";
}

export const r0 = (n?: number) => Math.round(Number(n) || 0);
export const fmt = (n?: number) => r0(n).toLocaleString("en-IN");

export function listNames(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export type HealthStatus = { key: "ok" | "watch" | "alert"; label: string };

export function statusOf(m: MemberSummary, alerts: AlertItem[]): HealthStatus {
  if (alerts.some((a) => a.member_id === m.id)) return { key: "alert", label: "Needs you" };
  const p = m.last_prism;
  const sugarOver = (m.today_totals?.sugar_g || 0) > (m.targets?.sugar_g || 999);
  if (
    (p?.immediate_concern || 0) >= 0.35 ||
    sugarOver ||
    (p?.risk_category && p.risk_category !== "balanced" && (p.urgency_score || 0) >= 1.4)
  ) {
    return { key: "watch", label: "Keep an eye" };
  }
  return { key: "ok", label: "On track" };
}

export function explainAlert(a: AlertItem, m: MemberSummary) {
  const t = m.today_totals;
  const g = m.targets;
  const n = firstName(m.name);

  switch (a.risk_category) {
    case "glycemic_spike": {
      const s = r0(t.sugar_g);
      const lim = r0(g.sugar_g) || 30;
      const walk = r0((Math.max(0, s - lim) * 4) / 4.5);
      return {
        head: `${n}'s sugar is at ${s} g today, ${(s / lim).toFixed(1)}× the ${lim} g limit.`,
        analogy: `About ${r0(s / 4)} sugar cubes. Walking off the extra takes roughly ${walk} minutes.`,
        message: `${n}, I saw the sweets today. Could you take a gentle 15-minute walk after dinner and keep dinner light, maybe dal and sabzi? Proud of your streak!`,
      };
    }
    case "calorie_deficit": {
      const c = r0(t.calories);
      const tg = r0(g.calories);
      const meals = Math.max(1, Math.round(((tg - c) / 600) * 2) / 2);
      return {
        head: `${n} has eaten only ${fmt(c)} of ${fmt(tg)} kcal so far.`,
        analogy: `Roughly ${meals} meal${meals === 1 ? "" : "s"} short, with only ${r0(t.protein_g)} g protein to recover on.`,
        message: `${n}, great work this morning! Please have a proper meal now — rice, dal or eggs, and some nimbu paani so your body recovers well.`,
      };
    }
    case "protein_deficit": {
      const gap = Math.max(0, r0(g.protein_g) - r0(t.protein_g));
      return {
        head: `${n} is ${gap} g short on protein today.`,
        analogy: `About ${Math.ceil(gap / 6)} boiled eggs or ${r0((gap / 18) * 100)} g paneer closes the gap.`,
        message: `${n}, you're doing well today. Could you add some paneer, eggs, or a bowl of dal with curd to your next meal?`,
      };
    }
    case "sodium_excess": {
      const mg = r0(t.sodium_mg);
      return {
        head: `${n}'s sodium is high today (${fmt(mg)} mg).`,
        analogy: `Roughly ${(mg / 2300).toFixed(1)} teaspoons of salt.`,
        message: `${n}, today was a bit salty. Please drink a few extra glasses of water and keep dinner light and home-cooked.`,
      };
    }
    default:
      return {
        head: a.summary,
        analogy: a.recommended_action,
        message: `${n}, just checking in. Hope you're feeling good — remember to eat well and stay hydrated.`,
      };
  }
}

export function rarity(days: number) {
  const d = Math.max(0, Math.min(60, r0(days)));
  const odds = Math.pow(2, d);
  let story: string;
  if (d === 0) story = "Log one meal to start the streak.";
  else if (d <= 3) story = `Like calling a coin toss right ${d} time${d > 1 ? "s" : ""} in a row.`;
  else if (d <= 6) story = "Rarer than rolling the exact number you want on a die.";
  else if (d <= 9) story = "Rarer than guessing a stranger's birthday on the first try.";
  else if (d <= 14) story = "Rarer than finding a four-leaf clover on your very first look.";
  else if (d <= 21) story = "Like picking the one winning seat in a packed cricket stadium.";
  else if (d <= 30) story = "Like winning a city-wide lottery, twice.";
  else story = "Statistically, this is no longer luck — it's who you are now.";

  const label =
    odds >= 1e9
      ? `1 in ${(odds / 1e9).toFixed(1)} billion`
      : odds >= 1e6
        ? `1 in ${(odds / 1e6).toFixed(1)} million`
        : `1 in ${odds.toLocaleString("en-IN")}`;
  return { d, odds, story, label };
}

export function dedupeAlertsByMember(alerts: AlertItem[]): AlertItem[] {
  const seen = new Set<number>();
  return alerts.filter((a) => {
    if (seen.has(a.member_id)) return false;
    seen.add(a.member_id);
    return true;
  });
}
