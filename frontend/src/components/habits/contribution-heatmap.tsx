"use client";

import React, { useMemo, useState } from "react";
import type { HeatmapCell } from "@/lib/api";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const ROW_DAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];

export function ContributionHeatmap({
  cells,
  compact = false,
}: {
  cells: HeatmapCell[];
  compact?: boolean;
}) {
  const [hovered, setHovered] = useState<HeatmapCell | null>(null);

  const { weeks, monthLabels } = useMemo(() => {
    const cols: HeatmapCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      cols.push(cells.slice(i, i + 7));
    }

    const labels: { colIdx: number; text: string }[] = [];
    let lastMonth = -1;
    cols.forEach((col, idx) => {
      const first = col[0];
      if (!first) return;
      const m = Number(first.date.slice(5, 7)) - 1;
      if (m !== lastMonth && (idx === 0 || idx - (labels.at(-1)?.colIdx ?? -4) >= 3)) {
        labels.push({ colIdx: idx, text: MONTH_NAMES[m] || "" });
        lastMonth = m;
      }
    });

    return { weeks: cols, monthLabels: labels };
  }, [cells]);

  const totalCount = useMemo(
    () => cells.reduce((sum, item) => sum + item.count, 0),
    [cells],
  );

  if (weeks.length === 0) {
    return (
      <div className="py-6 font-mono text-xs text-muted">
        Loading contribution matrix...
      </div>
    );
  }

  const labelByCol = new Map(monthLabels.map((m) => [m.colIdx, m.text]));

  return (
    <div className="w-full select-none">
      {/* Month Header Row */}
      {!compact && (
        <div
          className="grid items-center gap-[3px] mb-1.5"
          style={{
            gridTemplateColumns: `28px repeat(${weeks.length}, minmax(0, 1fr))`,
          }}
        >
          <span />
          {weeks.map((_, idx) => (
            <span
              key={idx}
              className="font-mono text-[10px] text-faint leading-none overflow-visible whitespace-nowrap"
            >
              {labelByCol.get(idx) || ""}
            </span>
          ))}
        </div>
      )}

      {/* 7-Row x N-Week GitHub Emerald Grid */}
      <div className="space-y-[3px]">
        {Array.from({ length: 7 }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className="grid items-center gap-[3px]"
            style={{
              gridTemplateColumns: compact
                ? `repeat(${weeks.length}, minmax(0, 1fr))`
                : `28px repeat(${weeks.length}, minmax(0, 1fr))`,
            }}
          >
            {!compact && (
              <span className="font-mono text-[10px] text-faint leading-none pr-1">
                {ROW_DAY_LABELS[rowIdx]}
              </span>
            )}
            {weeks.map((col, colIdx) => {
              const cell = col[rowIdx];
              if (!cell) {
                return <div key={colIdx} className="aspect-square w-full" />;
              }
              return (
                <div
                  key={cell.date}
                  onMouseEnter={() => setHovered(cell)}
                  onMouseLeave={() => setHovered(null)}
                  className="aspect-square w-full rounded-[2px] border border-line transition-transform hover:scale-110"
                  style={{ backgroundColor: `var(--heat-${cell.level})` }}
                  title={`${cell.date}: ${cell.count} completion${cell.count === 1 ? "" : "s"}`}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* Footer Readout & Legend */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted">
        <span>
          {hovered
            ? `${hovered.date} · ${hovered.count} completion${hovered.count === 1 ? "" : "s"}`
            : `${totalCount} completions across ${cells.length} days`}
        </span>

        <span className="inline-flex items-center gap-1.5 text-[10px] text-faint">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((lvl) => (
            <span
              key={lvl}
              className="inline-block h-2.5 w-2.5 rounded-[2px] border border-line"
              style={{ backgroundColor: `var(--heat-${lvl})` }}
            />
          ))}
          <span>More</span>
        </span>
      </div>
    </div>
  );
}
