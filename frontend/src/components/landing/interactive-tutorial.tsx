"use client";

import { format, subDays } from "date-fns";
import { Check } from "lucide-react";
import React, { useMemo, useState } from "react";
import { ContributionHeatmap } from "@/components/habits/contribution-heatmap";
import type { HeatmapCell } from "@/lib/api";

const TOUR_STEPS = [
  {
    num: "01",
    title: "Track daily habits",
    tag: "HABITS",
    summary:
      "Set daily or weekday-specific habits. Checking off an item fills your 52-week GitHub-style contribution graph so you can see your consistency over the whole year.",
  },
  {
    num: "02",
    title: "Check in on how you feel",
    tag: "FEELS",
    summary:
      "Pick from 64 specific emotions grouped by energy and mood instead of just 'good' or 'bad'. Every check-in saves when it happened and what triggered it.",
  },
  {
    num: "03",
    title: "Write in your journal or talk with Zen",
    tag: "JOURNAL & ZEN",
    summary:
      "Write or dictate daily notes in a clean editor, or talk things through with Zen when you feel stuck, stressed, or off track.",
  },
  {
    num: "04",
    title: "Log meals in plain English",
    tag: "CALORIES",
    summary:
      "Skip searching through food tables. Type a normal sentence like '2 phulka roti, dal tadka, paneer bhurji' and get calories, protein, carbs, and fat right away.",
  },
  {
    num: "05",
    title: "Read weekly and monthly reviews",
    tag: "REVIEWS",
    summary:
      "See what actually moved the needle across your week or month: which habits held steady, how your meals lined up with your target, and how your mood shifted.",
  },
] as const;

const SAMPLE_FEELINGS = [
  {
    label: "Inspired",
    quad: "High energy · Pleasant",
    tint: "rgba(200, 125, 85, 0.20)",
    prompt: "What is one important piece of work you want to put this energy into today?",
  },
  {
    label: "Focused",
    quad: "High energy · Pleasant",
    tint: "rgba(200, 125, 85, 0.14)",
    prompt: "What distractions can you close for the next hour to protect this focus?",
  },
  {
    label: "Calm",
    quad: "Low energy · Pleasant",
    tint: "rgba(94, 158, 121, 0.16)",
    prompt: "What helped today feel steady and unhurried?",
  },
  {
    label: "Grateful",
    quad: "Low energy · Pleasant",
    tint: "rgba(94, 158, 121, 0.22)",
    prompt: "Name one small moment from today that you want to remember.",
  },
  {
    label: "Tense",
    quad: "High energy · Unpleasant",
    tint: "rgba(199, 93, 93, 0.17)",
    prompt: "Separate what is urgent from what can wait. What is the single next step inside your control?",
  },
  {
    label: "Uneasy",
    quad: "High energy · Unpleasant",
    tint: "rgba(199, 93, 93, 0.12)",
    prompt: "What is on the back of your mind right now that needs a clear decision?",
  },
  {
    label: "Disappointed",
    quad: "Low energy · Unpleasant",
    tint: "rgba(128, 140, 158, 0.16)",
    prompt: "What did not go as planned today, and how can you treat yourself fairly about it?",
  },
  {
    label: "Drained",
    quad: "Low energy · Unpleasant",
    tint: "rgba(128, 140, 158, 0.22)",
    prompt: "You are low on fuel. Which task can wait until tomorrow so you can rest properly tonight?",
  },
];

const SAMPLE_MEALS = [
  {
    slot: "LUNCH",
    text: "2 phulka roti, dal tadka, paneer bhurji, bowl of dahi",
    kcal: 773,
    p: 39.5,
    c: 77.0,
    f: 33.4,
  },
  {
    slot: "BREAKFAST",
    text: "2 idli, sambar, coconut chutney & filter coffee",
    kcal: 470,
    p: 15.3,
    c: 65.0,
    f: 16.7,
  },
  {
    slot: "DINNER",
    text: "Chicken biryani with raita",
    kcal: 575,
    p: 33.2,
    c: 60.5,
    f: 21.5,
  },
];

export function InteractiveTutorial() {
  const [activeStep, setActiveStep] = useState(0);
  const [demoHabits, setDemoHabits] = useState([
    { name: "90 minutes deep work", streak: 19, done: true },
    { name: "Morning walk", streak: 14, done: true },
    { name: "Workout / mobility", streak: 8, done: true },
    { name: "No screens after 10:30 PM", streak: 11, done: false },
  ]);
  const [selectedFeelingIdx, setSelectedFeelingIdx] = useState(0);
  const [mealIdx, setMealIdx] = useState(0);

  const doneCount = demoHabits.filter((h) => h.done).length;
  const selectedFeeling = SAMPLE_FEELINGS[selectedFeelingIdx];
  const selectedMeal = SAMPLE_MEALS[mealIdx];

  const previewHeatmapCells = useMemo<HeatmapCell[]>(() => {
    const totalDays = 28 * 7;
    const anchor = new Date(2026, 10, 29);
    return Array.from({ length: totalDays }).map((_, idx) => {
      const offset = totalDays - 1 - idx;
      const dStr = format(subDays(anchor, offset), "yyyy-MM-dd");
      if (offset === 0) {
        return { date: dStr, count: doneCount, level: doneCount };
      }
      const pseudo = (idx * 13 + (idx % 7) * 5) % 11;
      const lvl = pseudo <= 2 ? 0 : pseudo <= 4 ? 1 : pseudo <= 6 ? 2 : pseudo <= 8 ? 3 : 4;
      return { date: dStr, count: lvl, level: lvl };
    });
  }, [doneCount]);

  return (
    <section id="how-it-works" className="border-t border-line">
      <div className="wrap py-16 md:py-24">
        <div className="max-w-2xl mb-10">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted mb-2">
            HOW IT WORKS
          </p>
          <h2 className="h2-editorial">
            Everything you track in one clean <span className="accent-italic">place</span>.
          </h2>
          <p className="text-sm md:text-base text-muted m-0">
            Click through each step below to try the interactive preview.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 border border-line rounded-md overflow-hidden bg-surface">
          {/* Left Step List */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-line divide-y divide-line">
            {TOUR_STEPS.map((step, idx) => {
              const isCurrent = activeStep === idx;
              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  className={`w-full text-left p-5 cursor-pointer border-0 transition-colors ${
                    isCurrent ? "bg-surface-2" : "bg-surface hover:bg-surface-2/50"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`font-mono text-xs ${
                        isCurrent ? "text-pass font-medium" : "text-faint"
                      }`}
                    >
                      {step.num}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                      {step.tag}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-ink m-0">
                    {step.title}
                  </h3>
                  {isCurrent && (
                    <p className="text-xs leading-relaxed text-muted mt-2 mb-0">
                      {step.summary}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Interactive Preview */}
          <div className="lg:col-span-7 bg-bg p-6 md:p-8 flex flex-col justify-between min-h-[450px]">
            {activeStep === 0 && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                  <div>
                    <span className="font-mono text-[10px] text-muted block">HABITS</span>
                    <h4 className="font-display text-lg font-semibold text-ink m-0">
                      Check off habits and watch today&apos;s square update
                    </h4>
                  </div>
                  <span className="font-mono text-xs text-pass">
                    {doneCount} / {demoHabits.length} done today
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-2">
                  {demoHabits.map((h, i) => (
                    <button
                      key={h.name}
                      type="button"
                      onClick={() =>
                        setDemoHabits((prev) =>
                          prev.map((item, j) => (j === i ? { ...item, done: !item.done } : item)),
                        )
                      }
                      className="flex items-center justify-between border border-line bg-surface px-3.5 py-2.5 rounded-sm cursor-pointer hover:border-line-strong text-left"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] border ${
                            h.done
                              ? "border-pass bg-pass text-bg"
                              : "border-line-strong bg-transparent"
                          }`}
                        >
                          {h.done && <Check className="h-3 w-3 stroke-[2.5]" />}
                        </span>
                        <span className="font-display text-xs font-medium text-ink truncate">
                          {h.name}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-muted ml-2 shrink-0">
                        {h.done ? h.streak + 1 : h.streak}d
                      </span>
                    </button>
                  ))}
                </div>

                <div className="border border-line bg-surface p-4 rounded-sm">
                  <ContributionHeatmap cells={previewHeatmapCells} />
                </div>
              </div>
            )}

            {activeStep === 1 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                  <div>
                    <span className="font-mono text-[10px] text-muted block">
                      FEELS · 64 EMOTIONS
                    </span>
                    <h4 className="font-display text-lg font-semibold text-ink m-0">
                      Click any feeling to see its journal prompt
                    </h4>
                  </div>
                  <span className="font-mono text-xs text-muted">{selectedFeeling.quad}</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SAMPLE_FEELINGS.map((item, idx) => {
                    const active = selectedFeelingIdx === idx;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => setSelectedFeelingIdx(idx)}
                        style={{ background: item.tint }}
                        className={`p-3.5 rounded-sm text-left cursor-pointer border transition-colors ${
                          active
                            ? "border-ink ring-1 ring-ink"
                            : "border-line hover:border-line-strong"
                        }`}
                      >
                        <div className="font-display text-sm font-semibold text-ink">
                          {item.label}
                        </div>
                        <div className="font-mono text-[10px] text-muted mt-1">
                          {item.quad.split(" · ")[1]}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="border border-line bg-surface p-4 rounded-sm">
                  <div className="font-mono text-[10px] text-muted mb-1">
                    SUGGESTED JOURNAL PROMPT
                  </div>
                  <p className="text-sm text-ink leading-relaxed m-0">{selectedFeeling.prompt}</p>
                </div>
              </div>
            )}

            {activeStep === 2 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                  <div>
                    <span className="font-mono text-[10px] text-muted block">ZEN</span>
                    <h4 className="font-display text-lg font-semibold text-ink m-0">
                      Talk things through with context from your own logs
                    </h4>
                  </div>
                  <span className="font-mono text-[11px] text-pass">Journal memory on</span>
                </div>

                <div className="space-y-5 pt-2">
                  <div className="border-l-2 border-line-strong pl-4 py-1">
                    <div className="font-mono text-[10px] text-muted mb-1">YOU</div>
                    <p className="text-sm text-ink m-0">
                      My afternoon got derailed by meetings and now I feel like writing off the rest of the day.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 font-mono text-[10px] text-pass">
                      <span>ZEN</span>
                      <span>·</span>
                      <span className="text-muted">Referenced: 82% habits completed over last 14 days</span>
                    </div>
                    <p className="text-sm text-ink leading-[1.75] m-0">
                      One crowded afternoon does not undo two solid weeks of showing up. You do not need to catch up on everything tonight. Pick one small habit you can finish in fifteen minutes, get proper rest, and start fresh in the morning.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeStep === 3 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                  <div>
                    <span className="font-mono text-[10px] text-muted block">CALORIES</span>
                    <h4 className="font-display text-lg font-semibold text-ink m-0">
                      Everyday Indian and home-cooked meals in one line
                    </h4>
                  </div>
                  <span className="font-mono text-xs text-pass">Instant macros</span>
                </div>

                <div className="space-y-2">
                  {SAMPLE_MEALS.map((m, idx) => (
                    <button
                      key={m.text}
                      type="button"
                      onClick={() => setMealIdx(idx)}
                      className={`w-full text-left px-4 py-3 rounded-sm border cursor-pointer flex items-center justify-between gap-3 ${
                        mealIdx === idx
                          ? "border-ink bg-surface-2"
                          : "border-line bg-surface hover:border-line-strong"
                      }`}
                    >
                      <span className="text-xs text-ink">{m.text}</span>
                      <span className="font-mono text-[10px] text-muted shrink-0">{m.slot}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-4 border border-line rounded-sm overflow-hidden bg-surface divide-x divide-line text-center">
                  <div className="p-3.5">
                    <div className="font-mono text-[10px] text-muted">CALORIES</div>
                    <div className="font-mono text-base font-medium text-ink mt-1">
                      {selectedMeal.kcal} kcal
                    </div>
                  </div>
                  <div className="p-3.5">
                    <div className="font-mono text-[10px] text-muted">PROTEIN</div>
                    <div className="font-mono text-base font-medium text-pass mt-1">
                      {selectedMeal.p}g
                    </div>
                  </div>
                  <div className="p-3.5">
                    <div className="font-mono text-[10px] text-muted">CARBS</div>
                    <div className="font-mono text-base font-medium text-ink mt-1">
                      {selectedMeal.c}g
                    </div>
                  </div>
                  <div className="p-3.5">
                    <div className="font-mono text-[10px] text-muted">FAT</div>
                    <div className="font-mono text-base font-medium text-ink mt-1">
                      {selectedMeal.f}g
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeStep === 4 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                  <div>
                    <span className="font-mono text-[10px] text-muted block">REVIEWS</span>
                    <h4 className="font-display text-lg font-semibold text-ink m-0">
                      Clear weekly and monthly patterns from your own data
                    </h4>
                  </div>
                  <span className="font-mono text-xs text-pass">Weekly &amp; Monthly</span>
                </div>

                <div className="divide-y divide-line border border-line rounded-sm bg-surface">
                  {[
                    {
                      label: "Habits & mood",
                      delta: "+34% better mood",
                      desc: "On days you completed at least 3 habits, 86% of your mood check-ins were positive compared with 52% on days you skipped.",
                    },
                    {
                      label: "Steady meals",
                      delta: "Within 250 kcal",
                      desc: "Staying close to your daily calorie target lined up with fewer afternoon 'Drained' and 'Tense' check-ins.",
                    },
                    {
                      label: "Evening journaling",
                      delta: "+19% next-day follow-through",
                      desc: "Writing even five lines in your journal at night led to stronger habit completion the next morning.",
                    },
                  ].map((row) => (
                    <div key={row.label} className="p-4">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-display text-xs font-semibold text-ink">
                          {row.label}
                        </span>
                        <span className="font-mono text-xs font-medium text-pass">{row.delta}</span>
                      </div>
                      <p className="text-xs text-muted leading-relaxed m-0">{row.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-line flex items-center justify-between text-[11px] font-mono text-faint">
              <span>Cmd+K quick actions · Voice dictation · Dark &amp; Light themes</span>
              <span>0{activeStep + 1} / 05</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
