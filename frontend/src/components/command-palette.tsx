"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Command } from "cmdk";
import {
  BookOpen,
  CheckSquare,
  Compass,
  Grid,
  LineChart,
  MessageSquare,
  SunMoon,
  Utensils,
} from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { useThemeMode } from "@/components/providers";
import { apiFetch } from "@/lib/api";

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
}) {
  const router = useRouter();
  const { toggleTheme } = useThemeMode();
  const queryClient = useQueryClient();
  const [quickMeal, setQuickMeal] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  if (!open) return null;

  const navigate = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  const quickLogFeeling = async (slug: string, label: string) => {
    try {
      await apiFetch("/feelings", {
        method: "POST",
        body: JSON.stringify({ slug, triggers: ["Quick Check-in"] }),
      });
      await queryClient.invalidateQueries({ queryKey: ["today"] });
      await queryClient.invalidateQueries({ queryKey: ["feelings"] });
      setStatusMsg(`Logged ${label}`);
      setTimeout(() => {
        setStatusMsg(null);
        onOpenChange(false);
      }, 500);
    } catch {
      setStatusMsg("Could not log feeling");
    }
  };

  const submitQuickMeal = async () => {
    if (!quickMeal.trim()) return;
    try {
      await apiFetch("/physical/meals/parse", {
        method: "POST",
        body: JSON.stringify({ raw_input: quickMeal.trim(), meal_type: "meal" }),
      });
      setQuickMeal("");
      await queryClient.invalidateQueries({ queryKey: ["physical"] });
      await queryClient.invalidateQueries({ queryKey: ["today"] });
      setStatusMsg("Meal logged");
      setTimeout(() => {
        setStatusMsg(null);
        onOpenChange(false);
      }, 500);
    } catch {
      setStatusMsg("Could not log meal");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4"
      style={{ background: "var(--overlay)" }}
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-xl border border-line-strong bg-surface rounded-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <Command className="w-full">
          <div className="flex items-center border-b border-line px-4 py-3.5 gap-3">
            <span className="font-mono text-[11px] text-muted shrink-0">CMD+K</span>
            <Command.Input
              autoFocus
              value={quickMeal}
              onValueChange={setQuickMeal}
              placeholder="Go to a section, log how you feel, or type a meal..."
              className="w-full bg-transparent px-1 text-sm text-ink outline-none placeholder:text-faint"
            />
            {statusMsg && (
              <span className="font-mono text-[11px] text-pass whitespace-nowrap">
                {statusMsg}
              </span>
            )}
          </div>

          <Command.List className="max-h-[360px] overflow-y-auto p-2 text-sm">
            <Command.Empty className="p-4 text-xs text-muted">
              {quickMeal.trim() ? (
                <button
                  type="button"
                  onClick={submitQuickMeal}
                  className="btn-primary w-full justify-between"
                >
                  <span>Log meal: &ldquo;{quickMeal.trim()}&rdquo;</span>
                  <span className="font-mono text-xs">ENTER</span>
                </button>
              ) : (
                "No matching action."
              )}
            </Command.Empty>

            {quickMeal.trim().length > 3 && (
              <Command.Group
                heading="Log Meal"
                className="px-2 py-1.5 text-[11px] font-mono uppercase tracking-wider text-faint"
              >
                <Command.Item
                  onSelect={submitQuickMeal}
                  className="flex cursor-pointer items-center justify-between rounded-sm px-3 py-2 text-sm text-ink data-[selected=true]:bg-surface-2"
                >
                  <span>Log meal: {quickMeal}</span>
                  <span className="font-mono text-[11px] text-pass">KCAL</span>
                </Command.Item>
              </Command.Group>
            )}

            <Command.Group
              heading="Navigation"
              className="px-2 py-1.5 text-[11px] font-mono uppercase tracking-wider text-faint"
            >
              {[
                { label: "Today", href: "/today", icon: Compass },
                { label: "Habits", href: "/habits", icon: CheckSquare },
                { label: "Feels", href: "/feel", icon: Grid },
                { label: "Journal", href: "/journal", icon: BookOpen },
                { label: "Zen", href: "/zen", icon: MessageSquare },
                { label: "Calories", href: "/physical", icon: Utensils },
                { label: "Reviews", href: "/reviews", icon: LineChart },
              ].map((item) => (
                <Command.Item
                  key={item.href}
                  onSelect={() => navigate(item.href)}
                  className="flex cursor-pointer items-center justify-between rounded-sm px-3 py-2 text-sm font-sans text-ink data-[selected=true]:bg-surface-2"
                >
                  <span className="flex items-center gap-2.5">
                    <item.icon className="h-4 w-4 text-muted" />
                    <span>{item.label}</span>
                  </span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group
              heading="Quick Mood Check-in"
              className="px-2 py-1.5 text-[11px] font-mono uppercase tracking-wider text-faint"
            >
              {[
                { slug: "focused", label: "Focused" },
                { slug: "calm", label: "Calm" },
                { slug: "motivated", label: "Motivated" },
                { slug: "tense", label: "Tense" },
                { slug: "drained", label: "Drained" },
              ].map((f) => (
                <Command.Item
                  key={f.slug}
                  onSelect={() => quickLogFeeling(f.slug, f.label)}
                  className="flex cursor-pointer items-center justify-between rounded-sm px-3 py-2 text-sm font-sans text-ink data-[selected=true]:bg-surface-2"
                >
                  <span>Log feeling: {f.label}</span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group
              heading="Appearance"
              className="px-2 py-1.5 text-[11px] font-mono uppercase tracking-wider text-faint"
            >
              <Command.Item
                onSelect={() => {
                  toggleTheme();
                  onOpenChange(false);
                }}
                className="flex cursor-pointer items-center justify-between rounded-sm px-3 py-2 text-sm font-sans text-ink data-[selected=true]:bg-surface-2"
              >
                <span className="flex items-center gap-2.5">
                  <SunMoon className="h-4 w-4 text-muted" />
                  <span>Switch Dark / Light theme</span>
                </span>
                <span className="font-mono text-[11px] text-faint">Ctrl+Alt+T</span>
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
