"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO, subDays } from "date-fns";
import { Plus, Trash2 } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { apiFetch, type MealLogItem, type PhysicalDailyItem } from "@/lib/api";

const MEAL_SLOTS = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snack" },
] as const;

const INDIAN_QUICK_PRESETS = [
  "2 idli, sambar, coconut chutney & filter coffee",
  "Poha with peanuts, 2 boiled eggs & masala chai",
  "2 phulka roti, dal tadka, paneer bhurji & dahi",
  "Chicken biryani with raita",
  "Masala dosa with sambar",
];

export default function CalorieLoggerPage() {
  const queryClient = useQueryClient();
  const [mealInput, setMealInput] = useState("");
  const [mealType, setMealType] = useState<string>("breakfast");
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState("2200");

  const { data: today } = useQuery({
    queryKey: ["physical", "today"],
    queryFn: () => apiFetch<PhysicalDailyItem>("/physical/today"),
  });

  const { data: meals = [] } = useQuery({
    queryKey: ["physical", "meals"],
    queryFn: () => apiFetch<MealLogItem[]>("/physical/meals"),
  });

  const { data: history = [] } = useQuery({
    queryKey: ["physical", "history"],
    queryFn: () => apiFetch<PhysicalDailyItem[]>("/physical/history?days=14"),
  });

  useEffect(() => {
    if (today) {
      setGoalInput(String(today.calorie_goal));
    }
  }, [today]);

  const parseMeal = useMutation({
    mutationFn: (rawText: string) =>
      apiFetch<MealLogItem>("/physical/meals/parse", {
        method: "POST",
        body: JSON.stringify({ raw_input: rawText, meal_type: mealType }),
      }),
    onSuccess: () => {
      setMealInput("");
      void queryClient.invalidateQueries({ queryKey: ["physical"] });
      void queryClient.invalidateQueries({ queryKey: ["today"] });
    },
  });

  const deleteMeal = useMutation({
    mutationFn: (id: string) => apiFetch(`/physical/meals/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["physical"] });
      void queryClient.invalidateQueries({ queryKey: ["today"] });
    },
  });

  const updateCalorieGoal = useMutation({
    mutationFn: () =>
      apiFetch("/physical/daily", {
        method: "PATCH",
        body: JSON.stringify({ calorie_goal: Math.max(800, Number(goalInput) || 2200) }),
      }),
    onSuccess: () => {
      setEditingGoal(false);
      void queryClient.invalidateQueries({ queryKey: ["physical"] });
      void queryClient.invalidateQueries({ queryKey: ["today"] });
    },
  });

  const totalKcal = today?.calories_consumed ?? meals.reduce((a, m) => a + m.calories, 0);
  const kcalGoal = today?.calorie_goal ?? 2200;
  const remainingKcal = kcalGoal - totalKcal;
  const kcalPct = Math.min(100, Math.round((totalKcal / Math.max(1, kcalGoal)) * 100));

  const totalProtein = meals.reduce((a, m) => a + m.protein_g, 0);
  const totalCarbs = meals.reduce((a, m) => a + m.carbs_g, 0);
  const totalFat = meals.reduce((a, m) => a + m.fat_g, 0);

  const proteinGoal = Math.round((kcalGoal * 0.28) / 4);
  const carbsGoal = Math.round((kcalGoal * 0.44) / 4);
  const fatGoal = Math.round((kcalGoal * 0.28) / 9);

  // Build a continuous 14-day timeline with weekday names (Mon, Tue, Wed...)
  const chartDays = useMemo(() => {
    const byDate = new Map(history.map((h) => [h.metric_date, h]));
    return Array.from({ length: 14 }).map((_, idx) => {
      const d = subDays(new Date(), 13 - idx);
      const iso = format(d, "yyyy-MM-dd");
      const record = byDate.get(iso);
      return {
        date: iso,
        dayShort: format(parseISO(iso), "EEE"),
        dayNum: format(d, "dd"),
        calories: idx === 13 ? totalKcal : (record?.calories_consumed ?? 0),
        goal: record?.calorie_goal ?? kcalGoal,
      };
    });
  }, [history, totalKcal, kcalGoal]);

  const maxBarKcal = Math.max(kcalGoal, ...chartDays.map((d) => d.calories), 2500);

  return (
    <div className="flex-1 flex flex-col w-full">
      {/* Hero Calorie Command Bar */}
      <section className="px-6 md:px-8 py-7 border-b border-line bg-surface space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted mb-1">
              CALORIES &amp; MACROS
            </p>
            <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-[-0.03em] text-ink m-0">
              Log meals in plain <span className="accent-italic">English</span>.
            </h1>
          </div>

          {/* Meal Slot Segmented Pills */}
          <div className="flex items-center gap-1 border border-line-strong bg-bg p-1 rounded-md">
            {MEAL_SLOTS.map((slot) => {
              const active = mealType === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setMealType(slot.id)}
                  style={
                    active
                      ? { background: "var(--btn-bg)", color: "var(--btn-ink)" }
                      : undefined
                  }
                  className={`px-3 py-1.5 rounded-sm font-display text-xs cursor-pointer border-0 transition-colors ${
                    active ? "font-semibold" : "bg-transparent text-muted hover:text-ink"
                  }`}
                >
                  {slot.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Full-Width Meal Input with Clean Horizontal Padding */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (mealInput.trim()) parseMeal.mutate(mealInput.trim());
          }}
          className="flex flex-col sm:flex-row gap-3 w-full"
        >
          <input
            type="text"
            value={mealInput}
            onChange={(e) => setMealInput(e.target.value)}
            placeholder="What did you eat? e.g. 2 phulka roti, dal tadka, paneer bhurji, bowl of dahi..."
            className="input-editorial flex-1 h-12 px-4 text-base"
          />
          <button
            type="submit"
            disabled={parseMeal.isPending || !mealInput.trim()}
            className="btn-primary h-12 px-6 text-sm shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>{parseMeal.isPending ? "Calculating..." : "Log meal"}</span>
          </button>
        </form>

        {/* Indian Quick-Add Options */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] text-faint mr-1">QUICK ADD:</span>
          {INDIAN_QUICK_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => parseMeal.mutate(preset)}
              className="border border-line bg-bg hover:border-line-strong px-3 py-1.5 rounded-sm text-xs text-muted hover:text-ink cursor-pointer"
            >
              + {preset}
            </button>
          ))}
        </div>
      </section>

      {/* Row 2: Flush 4-Cell Calorie & Macro Progress Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-b border-line bg-bg divide-x divide-line">
        <div className="p-5 md:px-8 border-b lg:border-b-0 border-line">
          <div className="flex items-center justify-between font-mono text-[10px] text-faint mb-1">
            <span>CALORIES CONSUMED</span>
            {editingGoal ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateCalorieGoal.mutate();
                }}
                className="inline-flex items-center gap-1"
              >
                <input
                  type="number"
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  className="w-20 bg-surface border border-line-strong px-2 py-0.5 rounded-sm font-mono text-[10px] text-ink"
                />
                <button
                  type="submit"
                  className="border-0 bg-transparent font-mono text-[10px] text-pass cursor-pointer"
                >
                  SAVE
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setEditingGoal(true)}
                className="border-0 bg-transparent p-0 font-mono text-[10px] text-muted hover:text-ink cursor-pointer"
              >
                GOAL {kcalGoal.toLocaleString()} EDIT
              </button>
            )}
          </div>
          <div className="font-mono text-2xl font-medium text-ink">
            {totalKcal.toLocaleString()} <span className="text-xs text-muted">kcal</span>
          </div>
          <div className="h-1.5 w-full bg-surface rounded-sm overflow-hidden border border-line mt-2.5">
            <div
              className="h-full transition-all"
              style={{
                width: `${kcalPct}%`,
                backgroundColor: remainingKcal >= -150 ? "var(--pass)" : "var(--accent)",
              }}
            />
          </div>
          <div className="font-mono text-[11px] text-muted mt-1.5">
            {remainingKcal >= 0
              ? `${remainingKcal.toLocaleString()} kcal remaining`
              : `${Math.abs(remainingKcal).toLocaleString()} kcal above target`}
          </div>
        </div>

        <div className="p-5 md:px-8 border-b lg:border-b-0 border-line">
          <div className="flex justify-between font-mono text-[10px] text-faint mb-1">
            <span>PROTEIN</span>
            <span>TARGET ~{proteinGoal}g</span>
          </div>
          <div className="font-mono text-2xl font-medium text-pass">
            {totalProtein.toFixed(1)}g
          </div>
          <div className="h-1.5 w-full bg-surface rounded-sm overflow-hidden border border-line mt-2.5">
            <div
              className="h-full bg-pass"
              style={{ width: `${Math.min(100, (totalProtein / proteinGoal) * 100)}%` }}
            />
          </div>
        </div>

        <div className="p-5 md:px-8">
          <div className="flex justify-between font-mono text-[10px] text-faint mb-1">
            <span>CARBOHYDRATES</span>
            <span>TARGET ~{carbsGoal}g</span>
          </div>
          <div className="font-mono text-2xl font-medium text-ink">
            {totalCarbs.toFixed(1)}g
          </div>
          <div className="h-1.5 w-full bg-surface rounded-sm overflow-hidden border border-line mt-2.5">
            <div
              className="h-full bg-accent"
              style={{ width: `${Math.min(100, (totalCarbs / carbsGoal) * 100)}%` }}
            />
          </div>
        </div>

        <div className="p-5 md:px-8">
          <div className="flex justify-between font-mono text-[10px] text-faint mb-1">
            <span>FATS</span>
            <span>TARGET ~{fatGoal}g</span>
          </div>
          <div className="font-mono text-2xl font-medium text-ink">
            {totalFat.toFixed(1)}g
          </div>
          <div className="h-1.5 w-full bg-surface rounded-sm overflow-hidden border border-line mt-2.5">
            <div
              className="h-full"
              style={{
                width: `${Math.min(100, (totalFat / fatGoal) * 100)}%`,
                backgroundColor: "var(--muted)",
              }}
            />
          </div>
        </div>
      </section>

      {/* Row 3: Today's Meal Log + 14-Day Daily Caloric Rhythm with Mon/Tue/Wed Labels */}
      <div className="grid lg:grid-cols-12 flex-1">
        {/* Left: Itemized Meal Log */}
        <section className="lg:col-span-7 border-b lg:border-b-0 lg:border-r border-line flex flex-col">
          <div className="px-6 md:px-8 py-3 border-b border-line bg-surface/50 flex items-center justify-between font-mono text-[10px] text-faint">
            <span>TODAY&apos;S MEAL LOG ({meals.length})</span>
            <span>CALORIES · P / C / F</span>
          </div>

          {meals.length === 0 ? (
            <div className="p-8 text-sm text-muted">
              No meals logged today yet. Type what you ate above or click one of the Indian quick-add options.
            </div>
          ) : (
            <div className="divide-y divide-line">
              {meals.map((m) => (
                <div
                  key={m.id}
                  className="px-6 md:px-8 py-4 flex items-center justify-between gap-4 hover:bg-surface/50 transition-colors"
                >
                  <div className="min-w-0">
                    <span className="inline-block border border-line bg-surface px-2 py-0.5 rounded-sm font-mono text-[10px] uppercase text-muted mr-2.5">
                      {m.meal_type}
                    </span>
                    <span className="text-sm text-ink">{m.raw_input}</span>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right font-mono">
                      <div className="text-sm font-medium text-ink">{m.calories} kcal</div>
                      <div className="text-[10px] text-muted">
                        {m.protein_g}P · {m.carbs_g}C · {m.fat_g}F
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteMeal.mutate(m.id)}
                      className="btn-icon hover:text-fail"
                      title="Delete meal"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right: 14-Day Daily Caloric Rhythm with Day Labels */}
        <section className="lg:col-span-5 p-6 md:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-mono text-[10px] text-muted">LAST 14 DAYS</span>
              <span className="font-mono text-[10px] text-pass">
                TARGET {kcalGoal.toLocaleString()} KCAL
              </span>
            </div>
            <h2 className="font-display text-base font-semibold text-ink mb-6">
              Daily caloric rhythm
            </h2>

            {/* 14-Day Vertical Bar Chart with Mon, Tue, Wed... beneath each column */}
            <div className="grid grid-cols-14 gap-1.5 items-end" style={{ gridTemplateColumns: "repeat(14, minmax(0, 1fr))" }}>
              {chartDays.map((day) => {
                const hPct =
                  day.calories > 0
                    ? Math.max(8, Math.min(100, Math.round((day.calories / maxBarKcal) * 100)))
                    : 4;
                const nearGoal = day.calories > 0 && Math.abs(day.calories - day.goal) <= 250;
                return (
                  <div
                    key={day.date}
                    className="flex flex-col items-center group"
                    title={`${day.dayShort} ${day.date}: ${day.calories} kcal`}
                  >
                    <div className="h-44 w-full flex items-end border-b border-line pb-1">
                      <div
                        className="w-full rounded-t-[2px] transition-opacity group-hover:opacity-85"
                        style={{
                          height: `${hPct}%`,
                          backgroundColor:
                            day.calories === 0
                              ? "var(--surface-2)"
                              : nearGoal
                                ? "var(--pass)"
                                : "var(--accent)",
                        }}
                      />
                    </div>
                    <span className="font-mono text-[9px] text-muted mt-1.5 leading-none">
                      {day.dayShort}
                    </span>
                    <span className="font-mono text-[9px] text-faint mt-0.5 leading-none">
                      {day.dayNum}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-line border border-line rounded-sm bg-surface">
            {[...chartDays]
              .reverse()
              .slice(0, 5)
              .map((day) => (
                <div
                  key={day.date}
                  className="px-4 py-2.5 flex items-center justify-between font-mono text-xs"
                >
                  <span className="text-muted">
                    {day.dayShort} · {day.date.slice(5)}
                  </span>
                  <span className="text-ink font-medium">
                    {day.calories.toLocaleString()} kcal
                  </span>
                  <span
                    className={
                      day.calories === 0
                        ? "text-faint text-[11px]"
                        : Math.abs(day.calories - day.goal) <= 250
                          ? "text-pass text-[11px]"
                          : "text-muted text-[11px]"
                    }
                  >
                    {day.calories === 0
                      ? "No log"
                      : `${day.calories - day.goal >= 0 ? "+" : ""}${day.calories - day.goal}`}
                  </span>
                </div>
              ))}
          </div>
        </section>
      </div>
    </div>
  );
}
