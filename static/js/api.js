/**
 * Fetch wrapper with 45s timeout covering all AaharSaathi FastAPI routes.
 */

const DEFAULT_TIMEOUT_MS = 45000;

export class ApiError extends Error {
  constructor(message, status = 0, isTimeout = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isTimeout = isTimeout;
  }
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const fetchOpts = {
    method: options.method || "GET",
    headers: { ...(options.headers || {}) },
    signal: controller.signal,
  };

  if (options.json !== undefined) {
    fetchOpts.headers["Content-Type"] = "application/json";
    fetchOpts.body = JSON.stringify(options.json);
  } else if (options.body !== undefined) {
    fetchOpts.body = options.body;
  }

  try {
    const res = await fetch(path, fetchOpts);
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!res.ok) {
      const msg = (data && data.detail) || `Request failed (${res.status}). Please try again.`;
      throw new ApiError(msg, res.status, false);
    }
    return data;
  } catch (err) {
    if (err.name === "AbortError") {
      throw new ApiError("That took a little too long. Check your connection and try once more.", 408, true);
    }
    if (err instanceof ApiError) throw err;
    throw new ApiError(err.message || "Network connection issue. Please retry.", 0, false);
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  health: () => request("/api/health", { timeoutMs: 12000 }),
  bootstrap: () => request("/api/bootstrap"),
  getMember: (memberId) => request(`/api/members/${memberId}`),
  createMember: (payload) => request("/api/members", { method: "POST", json: payload }),
  updateMemberLanguage: (memberId, lang_code) =>
    request(`/api/members/${memberId}/language`, { method: "PATCH", json: { lang_code } }),

  // Progressive-Precision meal extraction (replaces chat UX behind Capture Sheet)
  analyzeMealText: (memberId, message, { language_code = "auto", source = "text", auto_finalize_ballpark = false } = {}) =>
    request(`/api/members/${memberId}/agent/chat`, {
      method: "POST",
      json: { message, language_code, source, auto_finalize_ballpark },
    }),

  analyzeMealPhoto: (memberId, file, caption = "", autoLog = false) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("caption", caption);
    fd.append("auto_log", String(Boolean(autoLog)));
    return request(`/api/members/${memberId}/agent/photo`, { method: "POST", body: fd });
  },

  discardDraft: (memberId) => request(`/api/members/${memberId}/draft`, { method: "DELETE" }),

  confirmMeal: (memberId, draft = null, source = "text") =>
    request(`/api/members/${memberId}/meals/confirm`, {
      method: "POST",
      json: { draft, source },
    }),

  cheerMeal: (memberId, mealId, emoji = "💚", by = "Guardian") =>
    request(`/api/members/${memberId}/meals/${mealId}/cheer`, {
      method: "POST",
      json: { emoji, by },
    }),

  addHydration: (memberId, amount_ml = 250) =>
    request(`/api/members/${memberId}/hydration`, {
      method: "POST",
      json: { amount_ml },
    }),

  grantReward: (memberId, reason, xp = 5) =>
    request(`/api/members/${memberId}/reward`, {
      method: "POST",
      json: { reason, xp },
    }),

  transcribeAudio: (wavBlob, languageCode = "unknown", mode = "transcribe") => {
    const fd = new FormData();
    fd.append("file", wavBlob, "recording.wav");
    fd.append("language_code", languageCode);
    fd.append("mode", mode);
    return request("/api/voice/transcribe", { method: "POST", body: fd });
  },

  speakText: (text, language_code = "en-IN", pace = 1.0) =>
    request("/api/voice/speak", {
      method: "POST",
      json: { text, language_code, pace },
    }),

  translate: (text, source_lang = "en-IN", target_lang = "hi-IN") =>
    request("/api/translate", {
      method: "POST",
      json: { text, source_lang, target_lang },
    }),

  refreshAnalogies: (memberId) =>
    request(`/api/members/${memberId}/analogies/refresh`, { method: "POST" }),

  analyzeSupplements: (memberId) =>
    request(`/api/members/${memberId}/supplements/analyze`, { method: "POST" }),

  checkPrism: (memberId) =>
    request(`/api/members/${memberId}/prism/check`, { method: "POST" }),

  updateAlertStatus: (alertId, status) =>
    request(`/api/alerts/${alertId}/status`, { method: "POST", json: { status } }),

  sendNudge: (circleId, payload) =>
    request(`/api/circles/${circleId}/nudges`, { method: "POST", json: payload }),

  createChallenge: (circleId, payload) =>
    request(`/api/circles/${circleId}/challenges`, { method: "POST", json: payload }),

  progressChallenge: (challengeId) =>
    request(`/api/challenges/${challengeId}/progress`, { method: "POST" }),

  generateCircleBrief: (circleId) =>
    request(`/api/circles/${circleId}/brief`, { method: "POST" }),

  telemetry: () => request("/api/telemetry"),
};
