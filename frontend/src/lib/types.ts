export interface LanguageMeta {
  name: string;
  native: string;
  short: string;
}

export interface Circle {
  id: number;
  name: string;
  persona_type: "guardian" | "trainer";
  overseer_name: string;
  overseer_role: string;
  overseer_lang: string;
  tagline: string;
  created_at: string;
}

export interface Targets {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  water_ml: number;
}

export interface Totals {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg?: number;
}

export interface PrismSnapshot {
  immediate_concern: number;
  risk_category: string;
  risk_confidence?: number;
  risk_probabilities: Record<string, number>;
  urgency_score: number;
  urgency_legend?: Record<string, string>;
  urgency_probabilities?: Record<string, number>;
  checked_at?: string;
  alert_created?: {
    id: number;
    severity: string;
    summary: string;
    risk_category: string;
  } | null;
}

export interface SupplementRec {
  name: string;
  priority: "high" | "medium" | "low" | string;
  why_needed: string;
  food_first_indian_option: string;
  timing_tip: string;
  caution_note: string;
}

export interface MealItem {
  name: string;
  quantity: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
}

export interface DraftMeal {
  meal_name: string;
  meal_type: string;
  items: MealItem[];
  totals: Totals;
  precision_mode: "exact" | "ballpark";
  confidence_pct: number;
  follow_up_question?: string | null;
  source?: string;
  photo_thumb_b64?: string | null;
}

export interface Meal {
  id: number;
  member_id: number;
  meal_name: string;
  meal_type: string;
  items: MealItem[];
  totals: Totals;
  precision_mode: "exact" | "ballpark";
  confidence_pct: number;
  source: string;
  photo_thumb_b64?: string | null;
  cheers: Array<{ emoji: string; by: string }>;
  logged_at: string;
  log_date: string;
}

export interface ChatMessage {
  id?: number;
  role: "user" | "assistant";
  content: string;
  lang_code: string;
  meta?: {
    source?: string;
    photo_thumb_b64?: string;
    xp_gained?: number;
    has_draft?: boolean;
  };
  created_at?: string;
}

export interface Nudge {
  id: number;
  circle_id: number;
  member_id: number;
  member_name?: string;
  sender_name: string;
  source_lang: string;
  target_lang: string;
  original_text: string;
  translated_text: string;
  audio_b64?: string | null;
  has_audio?: boolean;
  tone: string;
  created_at: string;
}

export interface Challenge {
  id: number;
  circle_id: number;
  member_id: number;
  title: string;
  description: string;
  target_count: number;
  current_count: number;
  xp_reward: number;
  status: "active" | "completed";
  created_at: string;
}

export interface AlertItem {
  id: number;
  circle_id: number;
  member_id: number;
  member_name?: string;
  member_avatar?: string;
  member_lang?: string;
  severity: string;
  risk_category: string;
  risk_label?: string;
  concern_prob: number;
  urgency_score: number;
  probabilities: Record<string, number>;
  summary: string;
  recommended_action: string;
  supplements: SupplementRec[];
  status: "active" | "acknowledged" | "resolved";
  created_at: string;
}

export interface HistoryPoint {
  date: string;
  label: string;
  calories: number;
  protein_g: number;
  sugar_g: number;
  fiber_g: number;
  meal_count: number;
}

export interface MemberSummary {
  id: number;
  circle_id: number;
  name: string;
  role_label: string;
  age: number;
  lang_code: string;
  lang_name: string;
  diet_type: string;
  conditions: string;
  goal: string;
  avatar_emoji: string;
  avatar_bg: string;
  targets: Targets;
  xp: number;
  level: number;
  streak_days: number;
  badges: string[];
  pending_draft?: DraftMeal | null;
  last_prism?: PrismSnapshot | null;
  last_analogy_quote?: string | null;
  last_supplements: SupplementRec[];
  today_totals: Totals;
  water_ml: number;
  precision_avg: number;
  meals_count_today: number;
  last_meal_name?: string;
}

export interface MemberDetail extends MemberSummary {
  today_meals: Meal[];
  history_7d: HistoryPoint[];
  chat_messages: ChatMessage[];
  alerts: AlertItem[];
  nudges: Nudge[];
  challenges: Challenge[];
  circle?: Circle | null;
  medical_disclaimer: string;
}

export interface BootstrapPayload {
  circles: Circle[];
  members: MemberSummary[];
  active_alerts: AlertItem[];
  recent_nudges: Nudge[];
  telemetry_summary: {
    total_calls: number;
    products_used: number;
    integrated_products: string[];
  };
  languages: Record<string, LanguageMeta>;
  sarvam_key_configured: boolean;
  medical_disclaimer: string;
}

export interface TelemetryResponse {
  logs: Array<{
    id: number;
    product: string;
    endpoint: string;
    model: string;
    latency_ms: number;
    status_code: number;
    summary: string;
    created_at: string;
  }>;
  summary: Array<{
    product: string;
    model: string;
    calls: number;
    avg_latency_ms: number;
    ok_calls: number;
  }>;
  integrated_products: Array<{
    name: string;
    model: string;
    role: string;
  }>;
}

export interface CommitMealResult {
  meal: Meal;
  gamification: {
    xp_gained: number;
    total_xp: number;
    level: number;
    streak_days: number;
    unlocked_badges: string[];
  };
  prism: PrismSnapshot;
  member: MemberDetail;
}

export interface AgentChatResult {
  intent: string;
  detected_language: string;
  reply_text: string;
  draft_meal: DraftMeal | null;
  logged_result: Omit<CommitMealResult, "member"> | null;
  member: MemberDetail;
}
