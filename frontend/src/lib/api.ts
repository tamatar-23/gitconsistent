import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8088/api/v1";

export const TOKEN_KEY = "gc_access_token";

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  avatar_url?: string | null;
  sync_api_key: string;
  preferences: Record<string, unknown>;
  created_at: string;
}

export interface HabitItem {
  id: string;
  name: string;
  description: string | null;
  frequency: "daily" | "weekly";
  target_days: number[];
  archived: boolean;
  current_streak: number;
  longest_streak: number;
  completed_today: boolean;
  completed_dates_recent: string[];
  created_at: string;
}

export interface HeatmapCell {
  date: string;
  count: number;
  level: number;
}

export interface FeelingSpec {
  slug: string;
  label: string;
  quadrant: "high_pleasant" | "high_unpleasant" | "low_pleasant" | "low_unpleasant";
  energy: number;
  pleasantness: number;
  definition: string;
  stoic_prompt: string;
  shadow_prompt: string;
}

export interface FeelingLogItem {
  id: string;
  slug: string;
  label: string;
  quadrant: string;
  energy: number;
  pleasantness: number;
  triggers: string[];
  note: string | null;
  recorded_at: string;
}

export interface JournalItem {
  id: string;
  entry_date: string;
  entry_seq: number;
  title: string;
  body_markdown: string;
  prompt_used: string | null;
  source_mode: string;
  sentiment_score: number;
  arousal_score: number;
  ai_reflection: {
    summary?: string;
    mood_label?: string;
    mapped_feelings?: string[];
    quadrant?: string;
    energy?: number;
    pleasantness?: number;
    cognitive_patterns?: string[];
  };
  created_at: string;
}

export interface ZenMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  context_citations: { kind: string; label: string }[];
  created_at: string;
}

export interface ZenSessionItem {
  id: string;
  title: string;
  stance: "adaptive" | "reflective" | "cbt" | "stoic" | "somatic";
  use_context_memory: boolean;
  updated_at: string;
  created_at: string;
  messages: ZenMessageItem[];
}

export interface PhysicalDailyItem {
  id: string;
  metric_date: string;
  steps: number;
  step_goal: number;
  calories_burned: number;
  calories_consumed: number;
  calorie_goal: number;
  active_minutes: number;
  sleep_hours: number | null;
  sync_source: string;
  updated_at: string;
}

export interface MealLogItem {
  id: string;
  meal_date: string;
  meal_type: string;
  raw_input: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  logged_at: string;
}

export interface StillnessLogItem {
  id: string;
  log_date: string;
  kind: "breathwork" | "morning_intention" | "evening_gratitude";
  protocol: string;
  duration_seconds: number;
  content: string | null;
  created_at: string;
}

export interface TodaySnapshot {
  date: string;
  habits: {
    total: number;
    completed_today: number;
    top_current_streak: number;
    items: HabitItem[];
  };
  latest_feeling: FeelingLogItem | null;
  latest_journal: JournalItem | null;
  physical: PhysicalDailyItem;
  meals_today: MealLogItem[];
}

export interface ReviewTelemetry {
  window_days: number;
  habit_adherence_pct: number;
  total_habit_completions: number;
  top_habit: string;
  feeling_checkins: number;
  quadrant_share: Record<string, number>;
  avg_calories_consumed: number;
  calorie_goal: number;
  avg_protein_g: number;
  meals_logged_count: number;
  journal_entries_count: number;
  avg_journal_sentiment: number;
  correlations: {
    code: string;
    headline: string;
    metric: string;
    detail: string;
  }[];
}

export interface PeriodicReviewItem {
  id: string;
  window_type: "weekly" | "monthly";
  period_start: string;
  period_end: string;
  correlation_telemetry: ReviewTelemetry;
  report_markdown: string;
  created_at: string;
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) detail = String(err.detail);
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function streamZenTurn(
  sessionId: string,
  content: string,
  callbacks: {
    onMeta?: (meta: { citations: { kind: string; label: string }[]; crisis_support: boolean }) => void;
    onDelta: (delta: string) => void;
    onDone?: () => void;
  },
) {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}/zen/sessions/${sessionId}/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ content }),
  });

  if (!res.ok || !res.body) {
    throw new Error("Could not open Zen stream.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() || "";
    for (const block of parts) {
      const line = block
        .split("\n")
        .find((l) => l.startsWith("data: "));
      if (!line) continue;
      try {
        const parsed = JSON.parse(line.slice(6));
        if (parsed.type === "meta") callbacks.onMeta?.(parsed);
        else if (parsed.type === "delta" && parsed.delta) callbacks.onDelta(parsed.delta);
        else if (parsed.type === "done") callbacks.onDone?.();
      } catch {
        // skip malformed frame
      }
    }
  }
}
