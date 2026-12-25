import type {
  AgentChatResult,
  BootstrapPayload,
  CommitMealResult,
  MemberDetail,
  Nudge,
  PrismSnapshot,
  SupplementRec,
  TelemetryResponse,
} from "./types";

async function req<T>(url: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(url, opts);
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(String(data.detail || `Request failed (${res.status})`));
  }
  return data as T;
}

export const api = {
  bootstrap: () => req<BootstrapPayload>("/api/bootstrap"),
  getMember: (id: number) => req<MemberDetail>(`/api/members/${id}`),
  createMember: (payload: Record<string, unknown>) =>
    req<MemberDetail>("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  agentChat: (memberId: number, message: string, language_code = "auto", source = "text") =>
    req<AgentChatResult>(`/api/members/${memberId}/agent/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, language_code, source }),
    }),
  agentPhoto: (memberId: number, file: File, caption = "") => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("caption", caption);
    return req<{ reply_text: string; member: MemberDetail }>(`/api/members/${memberId}/agent/photo`, {
      method: "POST",
      body: fd,
    });
  },
  confirmMeal: (memberId: number) =>
    req<CommitMealResult>(`/api/members/${memberId}/meals/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }),
  discardDraft: (memberId: number) =>
    req<{ status: string; member_id: number }>(`/api/members/${memberId}/draft`, {
      method: "DELETE",
    }),
  cheerMeal: (memberId: number, mealId: number, emoji: string, by: string) =>
    req(`/api/members/${memberId}/meals/${mealId}/cheer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji, by }),
    }),
  addWater: (memberId: number, amount_ml = 250) =>
    req<{ water_ml: number }>(`/api/members/${memberId}/hydration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount_ml }),
    }),
  transcribe: (wav: Blob) => {
    const fd = new FormData();
    fd.append("file", wav, "meal.wav");
    fd.append("language_code", "unknown");
    fd.append("mode", "transcribe");
    return req<{ transcript: string; language_code: string }>("/api/voice/transcribe", {
      method: "POST",
      body: fd,
    });
  },
  speak: (text: string, language_code: string) =>
    req<{ audio_b64: string; model_used: string }>("/api/voice/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language_code }),
    }),
  refreshAnalogy: (memberId: number) =>
    req<{ ai_quote: string }>(`/api/members/${memberId}/analogies/refresh`, { method: "POST" }),
  analyzeSupplements: (memberId: number) =>
    req<{ recommendations: SupplementRec[] }>(`/api/members/${memberId}/supplements/analyze`, { method: "POST" }),
  checkPrism: (memberId: number) =>
    req<PrismSnapshot>(`/api/members/${memberId}/prism/check`, { method: "POST" }),
  setAlertStatus: (alertId: number, status: "active" | "acknowledged" | "resolved") =>
    req(`/api/alerts/${alertId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }),
  sendNudge: (
    circleId: number,
    payload: { member_id: number; sender_name: string; text: string; synthesize_voice: boolean }
  ) =>
    req<Nudge>(`/api/circles/${circleId}/nudges`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, source_lang: "en-IN", tone: "warm" }),
    }),
  createChallenge: (
    circleId: number,
    payload: { member_id: number; title: string; description: string; target_count: number; xp_reward: number }
  ) =>
    req(`/api/circles/${circleId}/challenges`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  progressChallenge: (challengeId: number) =>
    req<{ status: "active" | "completed"; xp_awarded: number }>(`/api/challenges/${challengeId}/progress`, {
      method: "POST",
    }),
  circleBrief: (circleId: number) =>
    req<{ brief: string }>(`/api/circles/${circleId}/brief`, { method: "POST" }),
  telemetry: () => req<TelemetryResponse>("/api/telemetry"),
};
