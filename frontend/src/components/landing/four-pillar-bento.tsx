"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import React, { useState } from "react";

const ROW_SPRING = {
  type: "spring" as const,
  stiffness: 360,
  damping: 28,
  mass: 0.75,
};

interface FeatureCardSpec {
  id: string;
  tag: string;
  title: string;
  description: string;
  chips: string[];
  href: string;
}

const ROW_ONE: [FeatureCardSpec, FeatureCardSpec] = [
  {
    id: "habits",
    tag: "01 · HABITS",
    title: "A 52-week contribution graph for your daily routines",
    description:
      "See your year at a glance just like your GitHub profile. Set daily or custom weekday schedules, track current and best streaks, and archive old habits without losing your history.",
    chips: ["52-week graph", "Custom weekdays", "Streaks"],
    href: "/signin",
  },
  {
    id: "feels-journal",
    tag: "02 · FEELS & JOURNAL",
    title: "64 emotion check-ins and a distraction-free journal",
    description:
      "Log how you actually feel across four clear quadrants, then write or dictate in a clean two-pane journal with automatic mood summaries and instant search across past entries.",
    chips: ["64 feelings", "Voice dictation", "Smart search"],
    href: "/signin",
  },
];

const ROW_TWO: [FeatureCardSpec, FeatureCardSpec] = [
  {
    id: "zen",
    tag: "03 · ZEN",
    title: "A calm AI companion that knows your context",
    description:
      "Talk through stress, procrastination, or missed days in a clean, clutter-free conversation space. Zen can reference your recent habits, mood check-ins, and journal notes when helpful.",
    chips: ["Streaming chat", "Journal context", "Read aloud"],
    href: "/signin",
  },
  {
    id: "calories-reviews",
    tag: "04 · CALORIES & REVIEWS",
    title: "Plain-English meal logging and weekly reviews",
    description:
      "Type everyday Indian or home-cooked meals in a single sentence to track calories, protein, carbs, and fat, then generate weekly or monthly reviews showing how your routines connect.",
    chips: ["Indian meal support", "Protein / Carbs / Fat", "Weekly reviews"],
    href: "/signin",
  },
];

export function FourPillarBento({ onNavigate }: { onNavigate: (href: string) => void }) {
  const reduceMotion = useReducedMotion();
  const [hoveredRow1, setHoveredRow1] = useState<string | null>(null);
  const [hoveredRow2, setHoveredRow2] = useState<string | null>(null);

  const renderRow = (
    cards: [FeatureCardSpec, FeatureCardSpec],
    hoveredId: string | null,
    setHovered: (id: string | null) => void,
    asymmetricFlip = false,
  ) => (
    <div className="flex flex-col md:flex-row gap-4">
      {cards.map((card, idx) => {
        const isHovered = hoveredId === card.id;
        const isDimmed = hoveredId !== null && !isHovered;
        const idleFlex =
          idx === 0
            ? asymmetricFlip
              ? "md:flex-[0.9]"
              : "md:flex-[1.1]"
            : asymmetricFlip
              ? "md:flex-[1.1]"
              : "md:flex-[0.9]";
        const flexClass = reduceMotion
          ? idleFlex
          : isHovered
            ? "md:flex-[1.38]"
            : hoveredId
              ? "md:flex-[0.82]"
              : idleFlex;

        return (
          <motion.article
            key={card.id}
            layout={!reduceMotion}
            transition={ROW_SPRING}
            whileTap={reduceMotion ? undefined : { scale: 0.995 }}
            role="link"
            tabIndex={0}
            onClick={() => onNavigate(card.href)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigate(card.href);
              }
            }}
            onMouseEnter={() => setHovered(card.id)}
            onMouseLeave={() => setHovered(null)}
            className={`group flex min-w-0 cursor-pointer flex-col justify-between rounded-md border p-7 transition-colors ${flexClass} ${
              isHovered
                ? "border-line-strong bg-surface-2"
                : isDimmed
                  ? "border-line bg-surface opacity-85"
                  : "border-line bg-surface"
            }`}
          >
            <motion.div layout={reduceMotion ? false : "position"}>
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="font-mono text-[11px] tracking-wider text-pass">
                  {card.tag}
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted group-hover:text-ink">
                  <span>Get started</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <h3 className="font-display text-xl font-semibold tracking-[-0.025em] text-ink mb-2.5">
                {card.title}
              </h3>
              <p className="text-sm text-muted leading-relaxed m-0">{card.description}</p>
            </motion.div>

            <motion.div
              layout={reduceMotion ? false : "position"}
              className="mt-7 pt-4 border-t border-line flex flex-wrap gap-2"
            >
              {card.chips.map((chip) => (
                <span
                  key={chip}
                  className="border border-line bg-bg px-2.5 py-1 rounded-sm font-mono text-[11px] text-muted"
                >
                  {chip}
                </span>
              ))}
            </motion.div>
          </motion.article>
        );
      })}
    </div>
  );

  return (
    <section id="features" className="border-t border-line py-16 md:py-24">
      <div className="wrap">
        <div className="max-w-2xl mb-10">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted mb-2">
            FEATURES
          </p>
          <h2 className="h2-editorial">
            Simple tools designed to work <span className="accent-italic">together</span>.
          </h2>
          <p className="text-sm md:text-base text-muted m-0">
            No cluttered dashboards or gamified badges. Just clear daily tools that keep your habits, thoughts, and health in sync.
          </p>
        </div>

        <div className="space-y-4">
          {renderRow(ROW_ONE, hoveredRow1, setHoveredRow1, false)}
          {renderRow(ROW_TWO, hoveredRow2, setHoveredRow2, true)}
        </div>
      </div>
    </section>
  );
}
