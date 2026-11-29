"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useState } from "react";
import { ThemeSwitchButton, useAuth } from "@/components/providers";
import { Wordmark } from "@/components/wordmark";
import { API_BASE, apiFetch, type UserProfile } from "@/lib/api";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="currentColor"
        d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.27-.96 2.34-2.04 3.06v2.54h3.3c1.93-1.78 3.04-4.4 3.04-7.52 0-.54-.05-1.07-.15-1.58z"
      />
      <path
        fill="currentColor"
        d="M12.17 21c2.75 0 5.06-.91 6.75-2.47l-3.3-2.54c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H3.06v2.62A10.18 10.18 0 0 0 12.17 21z"
      />
      <path
        fill="currentColor"
        d="M6.47 12.77a6.1 6.1 0 0 1 0-3.89V6.26H3.06a10.18 10.18 0 0 0 0 9.13l3.41-2.62z"
      />
      <path
        fill="currentColor"
        d="M12.17 6.68c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.22 3.64 14.92 2.65 12.17 2.65A10.18 10.18 0 0 0 3.06 6.26l3.41 2.62c.8-2.41 3.05-4.2 5.7-4.2z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2.02c-3.2.7-3.88-1.38-3.88-1.38-.52-1.33-1.28-1.68-1.28-1.68-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a10.96 10.96 0 0 1 5.78 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.59.24 2.76.12 3.05.74.81 1.18 1.83 1.18 3.09 0 4.41-2.7 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z"
      />
    </svg>
  );
}

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.",
  github_not_configured:
    "GitHub OAuth is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to .env.",
  google_oauth_failed: "Google sign-in was cancelled or could not be verified.",
  github_oauth_failed: "GitHub sign-in was cancelled or could not be verified.",
  github_missing_verified_email:
    "Your GitHub account needs a verified email address to sign in.",
};

function SignInContent() {
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
  const oauthErrorParam = searchParams.get("error");

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { user, setSession } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user) {
      router.replace("/today");
    }
  }, [user, router]);

  useEffect(() => {
    if (oauthErrorParam) {
      setError(
        OAUTH_ERROR_MESSAGES[oauthErrorParam] ||
          "Could not complete OAuth sign-in. Please check your credentials or use email.",
      );
    }
  }, [oauthErrorParam]);

  const { data: providers } = useQuery({
    queryKey: ["auth-providers"],
    queryFn: () =>
      apiFetch<{
        google_enabled: boolean;
        github_enabled: boolean;
        google_callback_url: string;
        github_callback_url: string;
      }>("/auth/providers"),
  });

  const handleOAuthClick = (provider: "google" | "github") => {
    setError(null);
    if (provider === "google" && providers && !providers.google_enabled) {
      setError(
        `Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env (Callback URL: ${providers.google_callback_url}).`,
      );
      return;
    }
    if (provider === "github" && providers && !providers.github_enabled) {
      setError(
        `Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to .env (Callback URL: ${providers.github_callback_url}).`,
      );
      return;
    }
    window.location.href = `${API_BASE}/auth/oauth/${provider}/authorize`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
      const body =
        mode === "login"
          ? { email, password }
          : { email, password, display_name: displayName || email.split("@")[0] };
      const res = await apiFetch<{ access_token: string; user: UserProfile }>(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setSession(res.access_token, res.user);
      router.push("/today");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-bg">
      <header className="border-b border-line">
        <div className="wrap flex h-16 items-center justify-between">
          <Wordmark href="/" className="text-lg" />
          <ThemeSwitchButton />
        </div>
      </header>

      <main className="wrap flex flex-1 items-center justify-center py-14">
        <div className="w-full max-w-md panel space-y-5">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-[-0.028em] text-ink m-0">
              {mode === "login" ? (
                <>
                  Sign in to <span className="accent-italic">git</span>Consistent
                </>
              ) : (
                <>
                  Create your <span className="accent-italic">account</span>
                </>
              )}
            </h1>
            <p className="mt-1.5 text-sm text-muted mb-0">
              {mode === "login"
                ? "Continue with Google, GitHub, or your email address."
                : "Start tracking your habits, mood, journal, and meals."}
            </p>
          </div>

          {/* Google & GitHub OAuth 2.0 Buttons */}
          <div className="grid sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleOAuthClick("google")}
              className="btn-ghost w-full justify-center py-2.5"
            >
              <GoogleIcon />
              <span>Google</span>
            </button>
            <button
              type="button"
              onClick={() => handleOAuthClick("github")}
              className="btn-ghost w-full justify-center py-2.5"
            >
              <GitHubIcon />
              <span>GitHub</span>
            </button>
          </div>

          <div className="relative flex items-center">
            <div className="flex-1 border-t border-line" />
            <span className="px-3 font-mono text-[10px] uppercase tracking-wider text-faint">
              or continue with email
            </span>
            <div className="flex-1 border-t border-line" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "register" && (
              <div>
                <label className="block font-display text-xs font-medium text-muted mb-1.5">
                  Name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Rohan Sharma"
                  className="input-editorial"
                />
              </div>
            )}

            <div>
              <label className="block font-display text-xs font-medium text-muted mb-1.5">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-editorial"
              />
            </div>

            <div>
              <label className="block font-display text-xs font-medium text-muted mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="input-editorial"
              />
            </div>

            {error && (
              <div className="border border-fail/40 bg-fail/10 px-3.5 py-2.5 text-xs text-fail rounded-sm leading-relaxed">
                {error}
              </div>
            )}

            <button type="submit" disabled={busy} className="btn-primary w-full py-2.5">
              {busy
                ? "Please wait..."
                : mode === "login"
                  ? "Sign in"
                  : "Create account"}
            </button>
          </form>

          <div className="flex items-center justify-between border-t border-line pt-4 text-xs text-muted">
            <span>
              {mode === "login" ? "New to gitConsistent?" : "Already have an account?"}
            </span>
            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError(null);
              }}
              className="cursor-pointer border-0 bg-transparent p-0 font-display font-medium text-ink hover:text-accent"
            >
              {mode === "login" ? "Create account" : "Sign in"}
            </button>
          </div>
        </div>
      </main>

      <footer className="border-t border-line py-4">
        <div className="wrap flex items-center justify-between font-mono text-[11px] text-faint">
          <span>gitConsistent</span>
          <span>Ctrl+Alt+T for dark / light mode</span>
        </div>
      </footer>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg" />}>
      <SignInContent />
    </Suspense>
  );
}
