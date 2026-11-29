"use client";

import Link from "next/link";
import React from "react";
import { useThemeMode } from "@/components/providers";

export function CroppedBreathingFooter() {
  const { theme, toggleTheme } = useThemeMode();

  return (
    <footer className="brand-footer-shell">
      <div className="wrap flex flex-wrap items-center justify-between gap-4 border-b border-line py-5 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-mono text-[11px] text-muted">
            © {new Date().getFullYear()} gitConsistent
          </span>
          <span className="hidden text-faint sm:inline">·</span>
          <span className="hidden text-muted sm:inline">
            Habits, mood, journal, Zen, and daily nutrition in one workspace.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <Link href="#how-it-works" className="text-muted no-underline hover:text-ink">
            How it works
          </Link>
          <Link href="#features" className="text-muted no-underline hover:text-ink">
            Features
          </Link>
          <Link href="/signin" className="text-muted no-underline hover:text-ink">
            Sign in
          </Link>
          <Link
            href="/signin?mode=register"
            className="font-display font-medium text-ink no-underline hover:text-accent"
          >
            Create account
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            className="cursor-pointer border border-line bg-surface px-2.5 py-1 font-mono text-[11px] text-muted rounded-sm hover:text-ink"
            title="Switch Dark and Light theme (Ctrl+Alt+T)"
          >
            {theme === "carbon" ? "Dark" : "Light"} · Ctrl+Alt+T
          </button>
        </div>
      </div>

      <div className="brand-footer-stage" aria-hidden="true">
        <p className="brand-footer-wordmark">
          <span className="brand-footer-prefix">git</span>
          <span>Consistent</span>
        </p>
      </div>
    </footer>
  );
}
