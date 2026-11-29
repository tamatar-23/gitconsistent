"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import React, { useState } from "react";
import { ContributionHeatmap } from "@/components/habits/contribution-heatmap";
import { apiFetch, type HeatmapCell, type TodaySnapshot } from "@/lib/api";

export default function TodayPage() {
  const queryClient = useQueryClient();
  const [mealText, setMealText] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["today"],
    queryFn: () => apiFetch<TodaySnapshot>("/today"),
  });

  const { data: recentHeatmap = [] } = useQuery({
    queryKey: ["habits-heatmap-26w"],
    queryFn: () => apiFetch<HeatmapCell[]>("/habits/heatmap?days=182"),
  });

  const toggleHabit = useMutation({
    mutationFn: (habitId: string) =>
      apiFetch(`/habits/${habitId}/toggle`, {
        method: "POST",
        body: JSON.stringify({ log_date: format(new Date(), "yyyy-MM-dd") }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["today"] });
      void queryClient.invalidateQueries({ queryKey: ["habits"] });
      void queryClient.invalidateQueries({ queryKey: ["habits-heatmap-26w"] });
    },
  });

  const logMeal = useMutation({
    mutationFn: (raw_input: string) =>
      apiFetch("/physical/meals/parse", {
        method: "POST",
        body: JSON.stringify({ raw_input, meal_type: "meal" }),
      }),
    onSuccess: () => {
      setMealText("");
      void queryClient.invalidateQueries({ queryKey: ["today"] });
      void queryClient.invalidateQueries({ queryKey: ["physical"] });
    },
  });

  const quickFeeling = useMutation({
    mutationFn: (slug: string) =>
      apiFetch("/feelings", {
        method: "POST",
        body: JSON.stringify({ slug, triggers: ["Today Desk"] }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["today"] });
      void queryClient.invalidateQueries({ queryKey: ["feelings"] });
    },
  });

  if (isLoading || !data) {
    return (
      <div className="p-8 font-mono text-xs text-muted">LOADING TODAY LEDGER...</div>
    );
  }

  const meals = data.meals_today || [];
  const totalProtein = meals.reduce((s, m) => s + m.protein_g, 0);
  const totalCarbs = meals.reduce((s, m) => s + m.carbs_g, 0);
  const totalFat = meals.reduce((s, m) => s + m.fat_g, 0);
  const kcalPct = Math.min(
    100,
    Math.round((data.physical.calories_consumed / Math.max(1, data.physical.calorie_goal)) * 100),
  );

  return (
    <div className="flex-1 flex flex-col w-full">
      {/* Flush Header Bar */}
      <header className="px-6 md:px-8 py-5 border-b border-line flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted mb-1">
            TODAY · {data.date}
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-[-0.03em] text-ink m-0">
            Your daily <span className="accent-italic">overview</span>.
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <Link href="/zen" className="btn-ghost">
            Open Zen
          </Link>
          <Link href="/feel" className="btn-primary">
            <span>Log feeling</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      {/* Row 1: 4-Cell Flush KPI Bar */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-b border-line bg-surface divide-x divide-line">
        <div className="p-5 border-b lg:border-b-0 border-line">
          <div className="font-mono text-[10px] text-faint mb-1">HABITS TODAY</div>
          <div className="font-mono text-2xl font-medium text-ink">
            {data.habits.completed_today}/{data.habits.total}
          </div>
          <div className="font-mono text-[11px] text-pass mt-1">
            ACTIVE STREAK {data.habits.top_current_streak}D
          </div>
        </div>

        <div className="p-5 border-b lg:border-b-0 border-line">
          <div className="font-mono text-[10px] text-faint mb-1">AFFECTIVE STATE</div>
          <div className="font-display text-xl font-semibold text-ink">
            {data.latest_feeling ? data.latest_feeling.label : "Unlogged"}
          </div>
          <div className="font-mono text-[11px] text-muted mt-1">
            {data.latest_feeling
              ? `E:${data.latest_feeling.energy > 0 ? "+" : ""}${data.latest_feeling.energy} · P:${data.latest_feeling.pleasantness > 0 ? "+" : ""}${data.latest_feeling.pleasantness}`
              : "64 coordinates ready"}
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between font-mono text-[10px] text-faint mb-1">
            <span>CALORIES CONSUMED</span>
            <span>{kcalPct}%</span>
          </div>
          <div className="font-mono text-2xl font-medium text-ink">
            {data.physical.calories_consumed.toLocaleString()}{" "}
            <span className="text-xs text-muted font-normal">
              / {data.physical.calorie_goal.toLocaleString()} kcal
            </span>
          </div>
          <div className="h-1 w-full bg-bg rounded-sm overflow-hidden border border-line mt-2">
            <div className="h-full bg-pass" style={{ width: `${kcalPct}%` }} />
          </div>
        </div>

        <div className="p-5">
          <div className="font-mono text-[10px] text-faint mb-1">TODAY MACROS</div>
          <div className="font-mono text-xl font-medium text-ink">
            {totalProtein.toFixed(0)}g P
          </div>
          <div className="font-mono text-[11px] text-muted mt-1">
            {totalCarbs.toFixed(0)}g C · {totalFat.toFixed(0)}g F · {meals.length} meals
          </div>
        </div>
      </section>

      {/* Row 2: Equal-Height Flush Two-Column Workspace */}
      <div className="grid lg:grid-cols-12 flex-1">
        {/* Left Column: Habits + 26-Week Contribution Matrix */}
        <section className="lg:col-span-7 border-b lg:border-b-0 lg:border-r border-line p-6 md:p-8 flex flex-col justify-between gap-8">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="font-mono text-[10px] text-muted block">01 · HABITUAL</span>
                <h2 className="font-display text-base font-semibold text-ink m-0">
                  Today&apos;s commitments
                </h2>
              </div>
              <Link
                href="/habits"
                className="font-mono text-xs text-pass no-underline hover:underline"
              >
                Full 52-week graph -&gt;
              </Link>
            </div>

            {data.habits.items.length === 0 ? (
              <div className="border border-line bg-surface p-4 rounded-sm text-sm text-muted flex items-center justify-between">
                <span>No active habits yet.</span>
                <Link href="/habits" className="btn-primary">
                  Create habit
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-line border border-line rounded-sm bg-surface">
                {data.habits.items.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => toggleHabit.mutate(h.id)}
                    className="w-full flex items-center justify-between px-4 py-3.5 cursor-pointer hover:bg-surface-2 transition-colors text-left border-0 bg-transparent"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] border ${
                          h.completed_today
                            ? "border-pass bg-pass text-bg"
                            : "border-line-strong bg-bg"
                        }`}
                      >
                        {h.completed_today && <Check className="h-3 w-3 stroke-[2.5]" />}
                      </span>
                      <span className="truncate font-display text-sm font-medium text-ink">
                        {h.name}
                      </span>
                    </span>
                    <span className="font-mono text-xs text-muted shrink-0 ml-3">
                      {h.current_streak}D STREAK
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="border border-line bg-surface p-4 md:p-5 rounded-sm">
            <div className="font-mono text-[10px] uppercase tracking-wider text-muted mb-3">
              26-WEEK CONTRIBUTION CONTINUITY
            </div>
            <ContributionHeatmap cells={recentHeatmap} />
          </div>
        </section>

        {/* Right Column: Flush Stacked Calorie Bar + Affect/Journal */}
        <section className="lg:col-span-5 flex flex-col divide-y divide-line">
          {/* Top Cell: Quick Calorie Input */}
          <div className="p-6 md:p-8 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-[10px] text-muted block">
                  02 · CALORIE &amp; MACRO LOGGER
                </span>
                <h2 className="font-display text-base font-semibold text-ink m-0">
                  Log what you ate in one line
                </h2>
              </div>
              <Link
                href="/physical"
                className="font-mono text-xs text-muted no-underline hover:text-ink"
              >
                Open calories -&gt;
              </Link>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (mealText.trim()) logMeal.mutate(mealText.trim());
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={mealText}
                onChange={(e) => setMealText(e.target.value)}
                placeholder="e.g. 2 phulka roti, dal tadka, paneer bhurji & dahi"
                className="input-editorial flex-1 h-11 px-4"
              />
              <button
                type="submit"
                disabled={logMeal.isPending || !mealText.trim()}
                className="btn-primary shrink-0 h-11"
              >
                {logMeal.isPending ? "Parsing..." : "Log meal"}
              </button>
            </form>

            {meals.length > 0 && (
              <div className="divide-y divide-line border border-line rounded-sm bg-surface">
                {meals.slice(-3).map((m) => (
                  <div
                    key={m.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="text-ink truncate">{m.raw_input}</span>
                    <span className="font-mono text-[11px] text-pass shrink-0">
                      {m.calories} kcal · {m.protein_g}g P
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Middle Cell: 1-Tap Feeling Check-in */}
          <div className="p-6 md:p-8 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-muted">
                03 · QUICK AFFECTIVE CHECK-IN
              </span>
              <Link
                href="/feel"
                className="font-mono text-xs text-muted no-underline hover:text-ink"
              >
                All 64 states -&gt;
              </Link>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {[
                { slug: "focused", label: "Focused" },
                { slug: "calm", label: "Calm" },
                { slug: "motivated", label: "Motivated" },
                { slug: "tense", label: "Tense" },
                { slug: "drained", label: "Drained" },
              ].map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => quickFeeling.mutate(item.slug)}
                  className="border border-line-strong bg-surface hover:bg-surface-2 px-2.5 py-2 rounded-sm font-display text-xs text-ink cursor-pointer text-center"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Bottom Cell: Latest Journal Reflection */}
          <div className="p-6 md:p-8 flex-1 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[10px] text-muted">04 · JOURNAL ARCHIVE</span>
                <Link
                  href="/journal"
                  className="font-mono text-xs text-pass no-underline hover:underline"
                >
                  Open studio -&gt;
                </Link>
              </div>

              {data.latest_journal ? (
                <div className="border border-line bg-surface p-4 rounded-sm space-y-2">
                  <div className="flex items-center justify-between font-mono text-[10px] text-muted">
                    <span>{data.latest_journal.entry_date}</span>
                    <span className="text-pass">
                      {data.latest_journal.ai_reflection?.mood_label || "Reflective"} ·{" "}
                      {data.latest_journal.sentiment_score >= 0 ? "+" : ""}
                      {data.latest_journal.sentiment_score}
                    </span>
                  </div>
                  <div className="font-display text-sm font-semibold text-ink">
                    {data.latest_journal.title}
                  </div>
                  <p className="text-xs text-muted leading-relaxed line-clamp-3 m-0">
                    {data.latest_journal.ai_reflection?.summary ||
                      data.latest_journal.body_markdown}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-muted m-0">
                  No journal entries yet. Open Journal to write or dictate a page.
                </p>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
