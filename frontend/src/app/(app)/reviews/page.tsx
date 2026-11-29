"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  apiFetch,
  type PeriodicReviewItem,
  type ReviewTelemetry,
} from "@/lib/api";

export default function ReviewsPage() {
  const queryClient = useQueryClient();
  const [windowType, setWindowType] = useState<"weekly" | "monthly">("weekly");

  const { data: liveTelemetry } = useQuery({
    queryKey: ["reviews-telemetry", windowType],
    queryFn: () =>
      apiFetch<{
        window_type: string;
        period_start: string;
        period_end: string;
        telemetry: ReviewTelemetry;
      }>(`/reviews/telemetry?window_type=${windowType}`),
  });

  const { data: savedReviews = [] } = useQuery({
    queryKey: ["reviews-list"],
    queryFn: () => apiFetch<PeriodicReviewItem[]>("/reviews"),
  });

  const generateReview = useMutation({
    mutationFn: () =>
      apiFetch<PeriodicReviewItem>("/reviews/generate", {
        method: "POST",
        body: JSON.stringify({ window_type: windowType }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["reviews-list"] });
    },
  });

  const tel = liveTelemetry?.telemetry;
  const activeReview =
    savedReviews.find((r) => r.window_type === windowType) || savedReviews[0] || null;

  return (
    <div className="flex-1 flex flex-col w-full">
      {/* Flush Header */}
      <header className="px-6 md:px-8 py-5 border-b border-line flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted mb-1">
            REVIEWS · WEEKLY &amp; MONTHLY
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-[-0.03em] text-ink m-0">
            Weekly and monthly <span className="accent-italic">progress</span>.
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 border border-line-strong bg-surface p-1 rounded-md">
            {(["weekly", "monthly"] as const).map((w) => {
              const active = windowType === w;
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWindowType(w)}
                  style={
                    active
                      ? { background: "var(--btn-bg)", color: "var(--btn-ink)" }
                      : undefined
                  }
                  className={`px-3 py-1.5 rounded-sm font-display text-xs cursor-pointer border-0 ${
                    active ? "font-semibold" : "bg-transparent text-muted hover:text-ink"
                  }`}
                >
                  {w === "weekly" ? "Weekly (7d)" : "Monthly (30d)"}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={generateReview.isPending}
            onClick={() => generateReview.mutate()}
            className="btn-primary"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {generateReview.isPending ? "Synthesizing..." : "Generate review report"}
            </span>
          </button>
        </div>
      </header>

      {tel && (
        <>
          {/* Row 1: Flush 4-Cell KPI Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 border-b border-line bg-surface divide-x divide-line">
            <div className="p-5 md:px-8 border-b lg:border-b-0 border-line">
              <div className="font-mono text-[10px] text-faint mb-1">HABIT ADHERENCE</div>
              <div className="font-mono text-2xl font-medium text-ink">
                {tel.habit_adherence_pct}%
              </div>
              <div className="text-xs text-muted mt-1 truncate">Lead: {tel.top_habit}</div>
            </div>

            <div className="p-5 md:px-8 border-b lg:border-b-0 border-line">
              <div className="font-mono text-[10px] text-faint mb-1">PLEASANT AFFECT SHARE</div>
              <div className="font-mono text-2xl font-medium text-pass">
                {(
                  (tel.quadrant_share.high_pleasant || 0) +
                  (tel.quadrant_share.low_pleasant || 0)
                ).toFixed(1)}
                %
              </div>
              <div className="font-mono text-[11px] text-muted mt-1">
                {tel.feeling_checkins} COORDINATES
              </div>
            </div>

            <div className="p-5 md:px-8">
              <div className="font-mono text-[10px] text-faint mb-1">AVG DAILY INTAKE</div>
              <div className="font-mono text-2xl font-medium text-ink">
                {tel.avg_calories_consumed.toLocaleString()} kcal
              </div>
              <div className="font-mono text-[11px] text-muted mt-1">
                GOAL {tel.calorie_goal.toLocaleString()} KCAL · {tel.avg_protein_g}g P
              </div>
            </div>

            <div className="p-5 md:px-8">
              <div className="font-mono text-[10px] text-faint mb-1">JOURNAL REFLECTIONS</div>
              <div className="font-mono text-2xl font-medium text-ink">
                {tel.journal_entries_count} pages
              </div>
              <div className="font-mono text-[11px] text-pass mt-1">
                AVG VALENCE {tel.avg_journal_sentiment >= 0 ? "+" : ""}
                {tel.avg_journal_sentiment}
              </div>
            </div>
          </section>

          {/* Row 2: Flush 3-Column Correlation Strip */}
          <section className="grid md:grid-cols-3 border-b border-line divide-y md:divide-y-0 md:divide-x divide-line bg-bg">
            {tel.correlations.map((c) => (
              <div key={c.code} className="p-6 md:p-8 space-y-2">
                <div className="font-mono text-[10px] text-muted">{c.code}</div>
                <div className="font-mono text-lg font-medium text-pass">{c.metric}</div>
                <h3 className="font-display text-base font-semibold text-ink m-0">
                  {c.headline}
                </h3>
                <p className="text-xs text-muted leading-relaxed m-0">{c.detail}</p>
              </div>
            ))}
          </section>
        </>
      )}

      {/* Row 3: Full-Width Editorial Markdown Synthesis */}
      <section className="flex-1 p-6 md:p-10 bg-bg">
        <div className="max-w-4xl">
          <div className="border-b border-line pb-3 mb-6">
            <span className="font-mono text-[10px] text-muted block">
              EDITORIAL REVIEW REPORT
            </span>
            <h2 className="font-display text-lg font-semibold text-ink m-0">
              {activeReview
                ? `${activeReview.window_type.toUpperCase()} SYNTHESIS (${activeReview.period_start} to ${activeReview.period_end})`
                : "Generate your first written synthesis"}
            </h2>
          </div>

          {activeReview ? (
            <div className="prose prose-sm md:prose-base max-w-none text-ink prose-headings:font-display prose-headings:text-ink prose-p:text-muted prose-li:text-muted prose-strong:text-ink">
              <ReactMarkdown>{activeReview.report_markdown}</ReactMarkdown>
            </div>
          ) : (
            <p className="text-sm text-muted m-0">
              Click &ldquo;Generate review report&rdquo; above to turn the live cross-pillar correlation telemetry into a structured weekly or monthly editorial review.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
