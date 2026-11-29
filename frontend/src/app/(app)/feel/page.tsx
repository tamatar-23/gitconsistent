"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useMemo, useState } from "react";
import { apiFetch, type FeelingLogItem, type FeelingSpec } from "@/lib/api";

const TRIGGER_OPTIONS = [
  "Work",
  "Exercise",
  "Meals",
  "Deadlines",
  "Friends",
  "Quiet time",
  "Family",
  "Rest",
];

type QuadrantMode =
  | "high_pleasant"
  | "low_pleasant"
  | "high_unpleasant"
  | "low_unpleasant"
  | "all";

const QUADRANT_TABS: { id: QuadrantMode; label: string; swatch: string }[] = [
  { id: "high_pleasant", label: "High energy · Pleasant", swatch: "#c87d55" },
  { id: "low_pleasant", label: "Low energy · Pleasant", swatch: "#5e9e79" },
  { id: "high_unpleasant", label: "High energy · Unpleasant", swatch: "#c75d5d" },
  { id: "low_unpleasant", label: "Low energy · Unpleasant", swatch: "#808c9e" },
  { id: "all", label: "All 64 feelings", swatch: "var(--ink)" },
];

function pastelQuadrantBg(
  quadrant: FeelingSpec["quadrant"],
  energy: number,
  pleasantness: number,
) {
  const intensity = (Math.abs(energy) + Math.abs(pleasantness)) / 8; // 0.25 .. 1.0
  const alpha = (0.10 + intensity * 0.16).toFixed(3);
  if (quadrant === "high_pleasant") return `rgba(200, 125, 85, ${alpha})`;
  if (quadrant === "low_pleasant") return `rgba(94, 158, 121, ${alpha})`;
  if (quadrant === "high_unpleasant") return `rgba(199, 93, 93, ${alpha})`;
  return `rgba(128, 140, 158, ${alpha})`;
}

export default function FeelStudioPage() {
  const queryClient = useQueryClient();
  const router = useRouter();

  const [quadrantMode, setQuadrantMode] = useState<QuadrantMode>("high_pleasant");
  const [selectedSlug, setSelectedSlug] = useState<string>("focused");
  const [triggers, setTriggers] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const { data: catalog = [] } = useQuery({
    queryKey: ["feelings-catalog"],
    queryFn: () => apiFetch<FeelingSpec[]>("/feelings/catalog"),
  });

  const { data: recentLogs = [] } = useQuery({
    queryKey: ["feelings"],
    queryFn: () => apiFetch<FeelingLogItem[]>("/feelings?days=30&limit=18"),
  });

  const { data: summary } = useQuery({
    queryKey: ["feelings-summary"],
    queryFn: () =>
      apiFetch<{
        total_checkins: number;
        avg_energy: number;
        avg_pleasantness: number;
        quadrants: Record<string, { count: number; pct: number }>;
      }>("/feelings/summary?days=30"),
  });

  const logFeeling = useMutation({
    mutationFn: () =>
      apiFetch<FeelingLogItem>("/feelings", {
        method: "POST",
        body: JSON.stringify({
          slug: selectedSlug,
          triggers,
          note: note.trim() || null,
        }),
      }),
    onSuccess: (created) => {
      setNote("");
      setTriggers([]);
      setSavedBanner(`Logged ${created.label}`);
      setTimeout(() => setSavedBanner(null), 3000);
      void queryClient.invalidateQueries({ queryKey: ["feelings"] });
      void queryClient.invalidateQueries({ queryKey: ["feelings-summary"] });
      void queryClient.invalidateQueries({ queryKey: ["today"] });
    },
  });

  const quadrantCells = useMemo(() => {
    if (quadrantMode === "all") return [];
    const subset = catalog.filter((c) => c.quadrant === quadrantMode);
    return subset.sort((a, b) =>
      b.energy !== a.energy ? b.energy - a.energy : a.pleasantness - b.pleasantness,
    );
  }, [catalog, quadrantMode]);

  const fullMatrixRows = useMemo(() => {
    const energies = [4, 3, 2, 1, -1, -2, -3, -4];
    const pleasantCols = [-4, -3, -2, -1, 1, 2, 3, 4];
    const map = new Map<string, FeelingSpec>();
    for (const f of catalog) map.set(`${f.energy}_${f.pleasantness}`, f);
    return energies.map((e) =>
      pleasantCols.map((p) => map.get(`${e}_${p}`)).filter(Boolean) as FeelingSpec[],
    );
  }, [catalog]);

  const selectedSpec = useMemo(
    () => catalog.find((c) => c.slug === selectedSlug) || catalog[0],
    [catalog, selectedSlug],
  );

  return (
    <div className="flex-1 flex flex-col w-full">
      {/* Header */}
      <header className="px-6 md:px-8 py-5 border-b border-line flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted mb-1">
            FEELS · 64 EMOTIONS
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-[-0.03em] text-ink m-0">
            How are you <span className="accent-italic">feeling</span> right now?
          </h1>
        </div>
        {selectedSpec && (
          <button
            type="button"
            onClick={() => router.push(`/journal?feeling=${selectedSpec.slug}`)}
            className="btn-ghost"
          >
            <span>Write about {selectedSpec.label} in Journal</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </header>

      {/* Quadrant Tabs */}
      <div className="px-6 md:px-8 py-3 border-b border-line bg-surface flex flex-wrap items-center gap-2">
        {QUADRANT_TABS.map((tab) => {
          const active = quadrantMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setQuadrantMode(tab.id)}
              style={
                active
                  ? { background: "var(--btn-bg)", color: "var(--btn-ink)" }
                  : undefined
              }
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-sm font-display text-xs cursor-pointer border transition-colors ${
                active
                  ? "border-transparent font-semibold"
                  : "border-line-strong bg-bg text-muted hover:text-ink"
              }`}
            >
              <span
                className="h-2 w-2 rounded-[2px]"
                style={{ backgroundColor: active ? "currentColor" : tab.swatch }}
              />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Two-Pane Split */}
      <div className="grid lg:grid-cols-12 flex-1">
        {/* Left: Smooth Pastel Quadrant Grid + Recent Check-ins */}
        <section className="lg:col-span-8 border-b lg:border-b-0 lg:border-r border-line flex flex-col justify-between">
          <div className="p-6 md:p-8">
            {quadrantMode !== "all" ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {quadrantCells.map((cell) => {
                  const active = cell.slug === selectedSlug;
                  return (
                    <button
                      key={cell.slug}
                      type="button"
                      onClick={() => setSelectedSlug(cell.slug)}
                      style={{
                        background: pastelQuadrantBg(
                          cell.quadrant,
                          cell.energy,
                          cell.pleasantness,
                        ),
                      }}
                      className={`p-4 rounded-md text-left cursor-pointer border transition-all flex flex-col justify-between min-h-[108px] ${
                        active
                          ? "border-ink ring-1 ring-ink"
                          : "border-line hover:border-line-strong"
                      }`}
                    >
                      <div className="font-mono text-[10px] text-muted">
                        Energy {cell.energy > 0 ? `+${cell.energy}` : cell.energy} · Mood{" "}
                        {cell.pleasantness > 0 ? `+${cell.pleasantness}` : cell.pleasantness}
                      </div>

                      <div className="mt-3">
                        <div className="font-display text-base font-semibold text-ink">
                          {cell.label}
                        </div>
                        <p className="text-[11px] text-ink/75 line-clamp-2 mt-1 mb-0 leading-snug">
                          {cell.definition}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <div className="min-w-[540px] space-y-1.5">
                  {fullMatrixRows.map((row, rIdx) => (
                    <React.Fragment key={rIdx}>
                      {rIdx === 4 && <div className="border-t border-line-strong my-2" />}
                      <div className="grid grid-cols-8 gap-1.5">
                        {row.map((cell) => {
                          const active = cell.slug === selectedSlug;
                          return (
                            <button
                              key={cell.slug}
                              type="button"
                              onClick={() => setSelectedSlug(cell.slug)}
                              style={{
                                background: pastelQuadrantBg(
                                  cell.quadrant,
                                  cell.energy,
                                  cell.pleasantness,
                                ),
                              }}
                              className={`p-2.5 rounded-sm text-left cursor-pointer border transition-all min-w-0 ${
                                active
                                  ? "border-ink ring-1 ring-ink"
                                  : "border-line hover:border-line-strong"
                              }`}
                            >
                              <div className="font-mono text-[9px] text-muted mb-1">
                                {cell.energy > 0 ? `+${cell.energy}` : cell.energy}/
                                {cell.pleasantness > 0
                                  ? `+${cell.pleasantness}`
                                  : cell.pleasantness}
                              </div>
                              <div className="font-display text-xs font-semibold text-ink truncate">
                                {cell.label}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Recent Check-ins */}
          <div className="border-t border-line">
            <div className="px-6 md:px-8 py-2.5 bg-surface/50 font-mono text-[10px] text-faint">
              RECENT CHECK-INS
            </div>
            {recentLogs.length === 0 ? (
              <div className="p-6 text-xs text-muted border-t border-line">
                No mood check-ins logged yet. Select a feeling above and click Log feeling.
              </div>
            ) : (
              <div className="grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line border-t border-line">
                {recentLogs.slice(0, 3).map((item) => (
                  <div key={item.id} className="p-4 md:px-6">
                    <div className="flex items-center justify-between font-mono text-[10px] text-muted mb-1">
                      <span>{new Date(item.recorded_at).toISOString().slice(0, 10)}</span>
                      <span className="text-pass">
                        E:{item.energy > 0 ? `+${item.energy}` : item.energy} M:
                        {item.pleasantness > 0 ? `+${item.pleasantness}` : item.pleasantness}
                      </span>
                    </div>
                    <div className="font-display text-sm font-semibold text-ink">
                      {item.label}
                    </div>
                    {item.note && (
                      <p className="text-xs text-muted mt-1 mb-0 line-clamp-1">{item.note}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Docked Check-In Inspector */}
        <aside className="lg:col-span-4 flex flex-col divide-y divide-line bg-surface/30">
          {selectedSpec && (
            <div className="p-6 md:p-8 space-y-5">
              <div>
                <div className="flex items-center justify-between font-mono text-[11px] text-muted mb-1.5">
                  <span>
                    Energy {selectedSpec.energy > 0 ? `+${selectedSpec.energy}` : selectedSpec.energy}{" "}
                    · Mood{" "}
                    {selectedSpec.pleasantness > 0
                      ? `+${selectedSpec.pleasantness}`
                      : selectedSpec.pleasantness}
                  </span>
                  <span className="capitalize">
                    {selectedSpec.quadrant.replace("_", " ")}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-semibold text-ink m-0">
                  {selectedSpec.label}
                </h2>
                <p className="text-sm text-muted leading-relaxed mt-2 mb-0">
                  {selectedSpec.definition}
                </p>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-muted mb-2">
                  What is influencing this? (optional)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {TRIGGER_OPTIONS.map((tr) => {
                    const active = triggers.includes(tr);
                    return (
                      <button
                        key={tr}
                        type="button"
                        onClick={() =>
                          setTriggers((prev) =>
                            prev.includes(tr) ? prev.filter((x) => x !== tr) : [...prev, tr],
                          )
                        }
                        style={
                          active
                            ? { background: "var(--btn-bg)", color: "var(--btn-ink)" }
                            : undefined
                        }
                        className={`px-2.5 py-1 rounded-sm font-display text-xs cursor-pointer border ${
                          active
                            ? "border-transparent font-semibold"
                            : "border-line-strong bg-bg text-muted hover:text-ink"
                        }`}
                      >
                        {tr}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-muted mb-1.5">
                  Short note (optional)
                </label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add a quick note about your day..."
                  className="input-editorial resize-none"
                />
              </div>

              {savedBanner && (
                <div className="border border-pass/40 bg-pass/10 px-3.5 py-2 font-mono text-[11px] text-pass rounded-sm">
                  {savedBanner}
                </div>
              )}

              <button
                type="button"
                disabled={logFeeling.isPending}
                onClick={() => logFeeling.mutate()}
                className="btn-primary w-full"
              >
                {logFeeling.isPending ? "Saving..." : `Log feeling: ${selectedSpec.label}`}
              </button>
            </div>
          )}

          {summary && (
            <div className="p-6 md:p-8 space-y-3.5 flex-1">
              <div className="flex items-center justify-between font-mono text-[10px] text-muted">
                <span>LAST 30 DAYS</span>
                <span>{summary.total_checkins} CHECK-INS</span>
              </div>
              {[
                { key: "high_pleasant", label: "High energy · Pleasant", color: "#c87d55" },
                { key: "low_pleasant", label: "Low energy · Pleasant", color: "#5e9e79" },
                { key: "high_unpleasant", label: "High energy · Unpleasant", color: "#c75d5d" },
                { key: "low_unpleasant", label: "Low energy · Unpleasant", color: "#808c9e" },
              ].map((q) => {
                const pct = summary.quadrants[q.key]?.pct || 0;
                return (
                  <div key={q.key}>
                    <div className="flex justify-between font-mono text-xs mb-1">
                      <span className="text-muted">{q.label}</span>
                      <span className="text-ink">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-bg rounded-sm overflow-hidden border border-line">
                      <div
                        className="h-full"
                        style={{ width: `${pct}%`, background: q.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
