"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import { Archive, Check, Plus, RotateCcw, Trash2, X } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { ContributionHeatmap } from "@/components/habits/contribution-heatmap";
import { apiFetch, type HabitItem, type HeatmapCell } from "@/lib/api";

const WEEKDAY_LABELS = [
  { idx: 0, short: "Mon" },
  { idx: 1, short: "Tue" },
  { idx: 2, short: "Wed" },
  { idx: 3, short: "Thu" },
  { idx: 4, short: "Fri" },
  { idx: 5, short: "Sat" },
  { idx: 6, short: "Sun" },
];

export default function HabitsPage() {
  const queryClient = useQueryClient();
  const [showArchived, setShowArchived] = useState(false);
  const [selectedHabitFilter, setSelectedHabitFilter] = useState<string>("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [frequency, setFrequency] = useState<"daily" | "weekly">("daily");
  const [targetDays, setTargetDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && modalOpen) {
        setModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const { data: habits = [], isLoading } = useQuery({
    queryKey: ["habits", showArchived],
    queryFn: () =>
      apiFetch<HabitItem[]>(`/habits?include_archived=${showArchived ? "true" : "false"}`),
  });

  const { data: heatmap = [] } = useQuery({
    queryKey: ["habits-heatmap", selectedHabitFilter],
    queryFn: () =>
      apiFetch<HeatmapCell[]>(
        `/habits/heatmap?days=364${
          selectedHabitFilter !== "all" ? `&habit_id=${selectedHabitFilter}` : ""
        }`,
      ),
  });

  const createHabit = useMutation({
    mutationFn: () =>
      apiFetch("/habits", {
        method: "POST",
        body: JSON.stringify({
          name,
          description: description || null,
          frequency,
          target_days: frequency === "daily" ? [0, 1, 2, 3, 4, 5, 6] : targetDays,
        }),
      }),
    onSuccess: () => {
      setName("");
      setDescription("");
      setFrequency("daily");
      setTargetDays([0, 1, 2, 3, 4, 5, 6]);
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["habits"] });
      void queryClient.invalidateQueries({ queryKey: ["habits-heatmap"] });
      void queryClient.invalidateQueries({ queryKey: ["today"] });
    },
  });

  const toggleLog = useMutation({
    mutationFn: ({ id, dateStr }: { id: string; dateStr: string }) =>
      apiFetch(`/habits/${id}/toggle`, {
        method: "POST",
        body: JSON.stringify({ log_date: dateStr }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["habits"] });
      void queryClient.invalidateQueries({ queryKey: ["habits-heatmap"] });
      void queryClient.invalidateQueries({ queryKey: ["today"] });
    },
  });

  const updateArchive = useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      apiFetch(`/habits/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ archived }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["habits"] });
      void queryClient.invalidateQueries({ queryKey: ["today"] });
    },
  });

  const deleteHabit = useMutation({
    mutationFn: (id: string) => apiFetch(`/habits/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["habits"] });
      void queryClient.invalidateQueries({ queryKey: ["habits-heatmap"] });
      void queryClient.invalidateQueries({ queryKey: ["today"] });
    },
  });

  const last10Dates = useMemo(
    () =>
      Array.from({ length: 10 }).map((_, idx) =>
        format(subDays(new Date(), 9 - idx), "yyyy-MM-dd"),
      ),
    [],
  );

  const activeHabits = habits.filter((h) => !h.archived);
  const completedToday = activeHabits.filter((h) => h.completed_today).length;
  const maxStreak = Math.max(0, ...activeHabits.map((h) => h.longest_streak));
  const totalYearCompletions = useMemo(
    () => heatmap.reduce((acc, c) => acc + c.count, 0),
    [heatmap],
  );

  return (
    <div className="flex-1 flex flex-col w-full">
      {/* Header Bar */}
      <header className="px-6 md:px-8 py-5 border-b border-line flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted mb-1">
            HABITS · 52-WEEK CONTRIBUTION GRAPH
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-[-0.03em] text-ink m-0">
            Track what you do every <span className="accent-italic">day</span>.
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedHabitFilter}
            onChange={(e) => setSelectedHabitFilter(e.target.value)}
            className="input-editorial w-48 py-2 text-xs font-display bg-surface"
          >
            <option value="all">All active habits</option>
            {activeHabits.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="btn-ghost"
          >
            {showArchived ? "Hide archived" : "Show archived"}
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            <span>Create habit</span>
          </button>
        </div>
      </header>

      {/* Full-Width 52-Week GitHub Contribution Graph */}
      <section className="px-6 md:px-8 py-6 border-b border-line bg-bg">
        <ContributionHeatmap cells={heatmap} />
      </section>

      {/* Flush 4-Metric Bar */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-b border-line bg-surface divide-x divide-line">
        <div className="p-4 md:px-8">
          <div className="font-mono text-[10px] text-faint">YEARLY TOTAL</div>
          <div className="font-mono text-xl font-medium text-ink mt-0.5">
            {totalYearCompletions} completions
          </div>
        </div>
        <div className="p-4 md:px-8">
          <div className="font-mono text-[10px] text-faint">DONE TODAY</div>
          <div className="font-mono text-xl font-medium text-pass mt-0.5">
            {completedToday} / {activeHabits.length}
          </div>
        </div>
        <div className="p-4 md:px-8">
          <div className="font-mono text-[10px] text-faint">ACTIVE HABITS</div>
          <div className="font-mono text-xl font-medium text-ink mt-0.5">
            {activeHabits.length} habits
          </div>
        </div>
        <div className="p-4 md:px-8">
          <div className="font-mono text-[10px] text-faint">BEST STREAK</div>
          <div className="font-mono text-xl font-medium text-ink mt-0.5">{maxStreak} days</div>
        </div>
      </section>

      {/* Habit Rows */}
      <section className="flex-1 divide-y divide-line">
        <div className="px-6 md:px-8 py-2.5 bg-surface/50 flex items-center justify-between font-mono text-[10px] text-faint">
          <span>HABIT</span>
          <span>LAST 10 DAYS · STREAK · ACTIONS</span>
        </div>

        {isLoading ? (
          <div className="p-8 font-mono text-xs text-muted">Loading habits...</div>
        ) : habits.length === 0 ? (
          <div className="p-8 text-sm text-muted">
            No habits yet. Click &ldquo;Create habit&rdquo; above to add your first daily habit.
          </div>
        ) : (
          habits.map((h) => (
            <div
              key={h.id}
              className={`px-6 md:px-8 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-surface/60 transition-colors ${
                h.archived ? "opacity-60" : ""
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <span className="font-display text-base font-semibold text-ink">
                    {h.name}
                  </span>
                  {h.archived && (
                    <span className="border border-line px-1.5 py-0.5 font-mono text-[10px] text-muted rounded-sm">
                      ARCHIVED
                    </span>
                  )}
                </div>
                {h.description && (
                  <p className="text-xs text-muted mt-0.5 mb-0">{h.description}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-5 shrink-0">
                <div className="flex items-center gap-1.5">
                  {last10Dates.map((dStr) => {
                    const done = h.completed_dates_recent.includes(dStr);
                    return (
                      <button
                        key={dStr}
                        type="button"
                        onClick={() => toggleLog.mutate({ id: h.id, dateStr: dStr })}
                        title={`Toggle ${dStr}`}
                        className={`flex flex-col items-center justify-center w-8 h-9 rounded-[3px] border cursor-pointer transition-colors ${
                          done
                            ? "border-pass bg-pass/15 text-ink"
                            : "border-line bg-surface text-faint hover:border-line-strong"
                        }`}
                      >
                        <span className="font-mono text-[9px]">{dStr.slice(8)}</span>
                        {done ? (
                          <Check className="h-3 w-3 text-pass mt-0.5 stroke-[2.5]" />
                        ) : (
                          <span className="h-3 w-3 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="w-20 text-right font-mono text-xs">
                  <div className="text-ink font-medium">{h.current_streak}d</div>
                  <div className="text-[10px] text-faint">Best {h.longest_streak}d</div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateArchive.mutate({ id: h.id, archived: !h.archived })}
                    className="btn-icon"
                    title={h.archived ? "Restore habit" : "Archive habit"}
                  >
                    {h.archived ? (
                      <RotateCcw className="h-3.5 w-3.5" />
                    ) : (
                      <Archive className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteHabit.mutate(h.id)}
                    className="btn-icon hover:text-fail"
                    title="Delete habit"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Centered Create Habit Modal Dialog */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "var(--overlay)" }}
          onClick={() => setModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-habit-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg border border-line-strong bg-surface rounded-md overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-line flex items-center justify-between">
              <h2
                id="create-habit-title"
                className="font-display text-lg font-semibold text-ink m-0"
              >
                Create new habit
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn-icon"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) createHabit.mutate();
              }}
              className="p-6 space-y-4"
            >
              <div>
                <label className="block font-display text-xs font-medium text-muted mb-1.5">
                  Habit name
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. 90 minutes deep work"
                  className="input-editorial"
                />
              </div>

              <div>
                <label className="block font-display text-xs font-medium text-muted mb-1.5">
                  Short note or cue (optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Right after morning coffee"
                  className="input-editorial"
                />
              </div>

              <div>
                <label className="block font-display text-xs font-medium text-muted mb-2">
                  Schedule
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFrequency("daily")}
                    className={frequency === "daily" ? "btn-primary" : "btn-ghost"}
                  >
                    Every day
                  </button>
                  <button
                    type="button"
                    onClick={() => setFrequency("weekly")}
                    className={frequency === "weekly" ? "btn-primary" : "btn-ghost"}
                  >
                    Specific weekdays
                  </button>
                </div>

                {frequency === "weekly" && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {WEEKDAY_LABELS.map((d) => {
                      const selected = targetDays.includes(d.idx);
                      return (
                        <button
                          key={d.idx}
                          type="button"
                          onClick={() =>
                            setTargetDays((prev) =>
                              prev.includes(d.idx)
                                ? prev.filter((x) => x !== d.idx)
                                : [...prev, d.idx].sort(),
                            )
                          }
                          className={`px-3 py-1.5 rounded-sm font-mono text-xs cursor-pointer border ${
                            selected
                              ? "border-pass bg-pass text-bg font-medium"
                              : "border-line-strong bg-bg text-muted"
                          }`}
                        >
                          {d.short}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-line flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-ghost"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createHabit.isPending || !name.trim()}
                  className="btn-primary"
                >
                  {createHabit.isPending ? "Saving..." : "Save habit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
