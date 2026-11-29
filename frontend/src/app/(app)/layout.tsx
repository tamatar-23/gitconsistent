"use client";

import {
  BookOpen,
  CheckSquare,
  Compass,
  Grid,
  LineChart,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Utensils,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { CommandPalette } from "@/components/command-palette";
import { ThemeSwitchButton, useAuth } from "@/components/providers";
import { GitGridMark, Wordmark } from "@/components/wordmark";

const NAV_ITEMS = [
  { label: "Today", href: "/today", icon: Compass },
  { label: "Habits", href: "/habits", icon: CheckSquare },
  { label: "Feels", href: "/feel", icon: Grid },
  { label: "Journal", href: "/journal", icon: BookOpen },
  { label: "Zen", href: "/zen", icon: MessageSquare },
  { label: "Calories", href: "/physical", icon: Utensils },
  { label: "Reviews", href: "/reviews", icon: LineChart },
];

export default function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/signin");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <span className="font-mono text-xs text-muted">Loading workspace...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-bg text-ink">
      {/* Desktop Flat Ungrouped Hairline Rail */}
      <aside
        className={`hidden md:flex md:flex-col md:justify-between md:shrink-0 border-r border-line bg-surface sticky top-0 h-screen overflow-y-auto transition-[width] duration-150 ${
          collapsed ? "md:w-14" : "md:w-56"
        }`}
      >
        <div>
          <div
            className={`flex h-14 items-center border-b border-line ${
              collapsed ? "justify-center px-2" : "justify-between px-4"
            }`}
          >
            {collapsed ? (
              <Link href="/today" title="gitConsistent">
                <GitGridMark className="h-[18px] w-[18px] text-ink" />
              </Link>
            ) : (
              <Wordmark href="/today" className="text-base" />
            )}

            {!collapsed && (
              <div className="flex items-center gap-0.5">
                <ThemeSwitchButton />
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  className="btn-icon"
                  title="Collapse sidebar"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {collapsed && (
            <div className="flex flex-col items-center gap-1 py-2 border-b border-line">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="btn-icon"
                title="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
              <ThemeSwitchButton />
            </div>
          )}

          <div className={collapsed ? "p-2" : "p-3"}>
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              title="Quick actions (Cmd+K)"
              className={`w-full flex items-center border border-line-strong bg-bg rounded-sm text-xs text-muted hover:text-ink cursor-pointer mb-3 ${
                collapsed ? "justify-center p-2" : "justify-between px-3 py-2"
              }`}
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5 shrink-0" />
                {!collapsed && <span>Quick actions</span>}
              </span>
              {!collapsed && <span className="font-mono text-[10px] text-faint">⌘K</span>}
            </button>

            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    className={`flex items-center rounded-sm font-display text-sm no-underline transition-colors ${
                      collapsed ? "justify-center p-2.5" : "gap-2.5 px-3 py-2"
                    } ${
                      active
                        ? "bg-surface-2 text-ink font-semibold border border-line-strong"
                        : "text-muted hover:text-ink hover:bg-surface-2/50 border border-transparent"
                    }`}
                  >
                    <item.icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-pass" : "text-muted"
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="border-t border-line p-3">
          {!collapsed && (
            <div className="px-2 mb-2">
              <div className="font-display text-xs font-semibold text-ink truncate">
                {user.display_name}
              </div>
              <div className="font-mono text-[10px] text-faint truncate">{user.email}</div>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            className={`w-full flex items-center rounded-sm py-1.5 text-xs font-display text-muted hover:text-ink hover:bg-surface-2 cursor-pointer border-0 bg-transparent ${
              collapsed ? "justify-center px-0" : "gap-2 px-2 text-left"
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface px-4">
        <Wordmark href="/today" className="text-base" />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="btn-icon"
            aria-label="Open command palette"
          >
            <Search className="h-4 w-4" />
          </button>
          <ThemeSwitchButton />
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="btn-icon"
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="md:hidden border-b border-line bg-surface p-4 space-y-1.5">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 py-2 font-display text-sm text-ink no-underline"
            >
              <item.icon className="h-4 w-4 text-muted" />
              <span>{item.label}</span>
            </Link>
          ))}
        </div>
      )}

      {/* Flush Full-Viewport Stage */}
      <main className="flex-1 min-w-0 w-full min-h-screen flex flex-col bg-bg">
        {children}
      </main>

      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
    </div>
  );
}
