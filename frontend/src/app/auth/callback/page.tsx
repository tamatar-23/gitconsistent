"use client";

import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/components/providers";
import { apiFetch, setStoredToken, type UserProfile } from "@/lib/api";

export default function OAuthCallbackPage() {
  const { setSession } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    const params = new URLSearchParams(hash);
    const token = params.get("token");

    if (!token) {
      router.replace("/signin?error=missing_oauth_token");
      return;
    }

    setStoredToken(token);
    apiFetch<UserProfile>("/auth/me")
      .then((user) => {
        setSession(token, user);
        router.replace("/today");
      })
      .catch(() => {
        setStoredToken(null);
        setError("Could not complete sign-in. Please try again.");
      });
  }, [router, setSession]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg text-ink px-4">
      <div className="panel max-w-sm w-full text-center space-y-2">
        <div className="font-display text-base font-semibold">
          {error ? "Sign-in failed" : "Completing sign-in..."}
        </div>
        <p className="text-xs text-muted m-0">
          {error || "Verifying your account and loading your workspace."}
        </p>
      </div>
    </div>
  );
}
