"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React from "react";
import { CroppedBreathingFooter } from "@/components/cropped-breathing-footer";
import { FourPillarBento } from "@/components/landing/four-pillar-bento";
import { InteractiveTutorial } from "@/components/landing/interactive-tutorial";
import { ThemeSwitchButton, useAuth } from "@/components/providers";
import { Wordmark } from "@/components/wordmark";

export default function ProductionLandingPage() {
  const { user } = useAuth();
  const router = useRouter();

  const primaryHref = user ? "/today" : "/signin?mode=register";

  return (
    <div className="min-h-screen flex flex-col bg-bg text-ink">
      {/* Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-bg">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <Wordmark href="/" className="text-lg" />

          <nav className="hidden md:flex items-center gap-7 text-sm font-display font-medium text-muted">
            <a href="#how-it-works" className="no-underline text-muted hover:text-ink">
              How it works
            </a>
            <a href="#features" className="no-underline text-muted hover:text-ink">
              Features
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeSwitchButton />
            {!user && (
              <Link href="/signin" className="btn-ghost hidden sm:inline-flex">
                Sign in
              </Link>
            )}
            <Link href={primaryHref} className="btn-primary">
              <span>{user ? "Open workspace" : "Get started"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="py-16 md:py-24">
          <div className="wrap">
            <div className="grid lg:grid-cols-12 gap-10 items-end">
              <div className="lg:col-span-8">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted mb-4">
                  HABITS · FEELS · JOURNAL · ZEN · CALORIES
                </p>
                <h1 className="h1-editorial">
                  Stay consistent, one <span className="accent-italic">day</span> at a time.
                </h1>
                <p className="text-base md:text-lg text-muted max-w-2xl leading-relaxed mb-8">
                  Track daily habits on a GitHub-style contribution graph, check in on how you feel across 64 emotions, write or dictate in a private journal, talk things through with Zen, and log everyday meals in plain English.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <Link href={primaryHref} className="btn-primary">
                    <span>{user ? "Go to Today" : "Start for free"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a href="#how-it-works" className="btn-ghost">
                    See how it works
                  </a>
                  {!user && (
                    <Link href="/signin" className="btn-ghost sm:hidden">
                      Sign in
                    </Link>
                  )}
                </div>
              </div>

              <div className="lg:col-span-4 border border-line bg-surface rounded-md p-5 space-y-3">
                <div className="flex items-center justify-between font-mono text-[10px] text-muted">
                  <span>WHAT IS INCLUDED</span>
                  <span className="text-pass">GOOGLE &amp; GITHUB SIGN-IN</span>
                </div>
                <div className="divide-y divide-line border-t border-line text-xs">
                  <div className="py-2.5 flex justify-between">
                    <span className="text-muted">Habits</span>
                    <span className="font-mono text-ink">52-week graph &amp; streaks</span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-muted">Feels &amp; Journal</span>
                    <span className="font-mono text-ink">64 moods &amp; voice notes</span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-muted">Zen</span>
                    <span className="font-mono text-ink">Private AI reflection</span>
                  </div>
                  <div className="pt-2.5 flex justify-between">
                    <span className="text-muted">Calories &amp; Reviews</span>
                    <span className="font-mono text-ink">1-line meals &amp; insights</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive 5-Step Product Tour */}
        <InteractiveTutorial />

        {/* 120fps Hover-Flex Feature Cards */}
        <FourPillarBento onNavigate={(href) => router.push(user ? "/today" : href)} />

        {/* Practical Details Row */}
        <section className="border-t border-line py-16 md:py-20">
          <div className="wrap">
            <div className="grid md:grid-cols-3 border border-line rounded-md overflow-hidden bg-surface divide-y md:divide-y-0 md:divide-x divide-line">
              {[
                {
                  tag: "FAST KEYBOARD WORKFLOW",
                  title: "Cmd+K from anywhere",
                  body: "Jump between pages, log how you feel, or record a meal in seconds without touching your mouse. Press Ctrl+Alt+T anytime to switch between Dark and Light mode.",
                },
                {
                  tag: "BUILT FOR REAL MEALS",
                  title: "Indian & home-cooked food ready",
                  body: "Log meals the way you actually eat: idli, dosa, poha, roti, dal tadka, paneer bhurji, biryani, or chai, with automatic calorie and macro estimates.",
                },
                {
                  tag: "PRIVATE & FAST",
                  title: "Google, GitHub, or Email",
                  body: "Sign in with Google, GitHub, or email. Your habits, journal entries, and conversations are stored in PostgreSQL with semantic search across your notes.",
                },
              ].map((item) => (
                <div key={item.tag} className="p-6">
                  <div className="font-mono text-[10px] tracking-wider text-pass mb-2">
                    {item.tag}
                  </div>
                  <h3 className="font-display text-base font-semibold text-ink mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-xs text-muted leading-relaxed m-0">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Monumental 22% Bottom-Cropped Breathing gitConsistent Footer */}
      <CroppedBreathingFooter />
    </div>
  );
}
