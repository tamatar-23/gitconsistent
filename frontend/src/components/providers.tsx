"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Moon, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  apiFetch,
  getStoredToken,
  setStoredToken,
  type UserProfile,
} from "@/lib/api";

type ThemeMode = "carbon" | "paper";

interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "carbon",
  toggleTheme: () => {},
});

export function useThemeMode() {
  return useContext(ThemeContext);
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  setSession: (token: string, user: UserProfile) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  setSession: () => {},
  logout: () => {},
  refreshUser: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function ThemeSwitchButton() {
  const { theme, toggleTheme } = useThemeMode();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="btn-icon"
      title={`Switch to ${theme === "carbon" ? "Warm Paper" : "Matte Carbon"} (Ctrl+Alt+T)`}
      aria-label="Switch color theme"
    >
      {theme === "carbon" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const [theme, setTheme] = useState<ThemeMode>("carbon");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const applyTheme = useCallback((next: ThemeMode) => {
    setTheme(next);
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "paper" ? "carbon" : "paper";
      if (typeof document !== "undefined") {
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("theme", next);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    if (saved === "paper" || saved === "carbon") {
      applyTheme(saved);
    } else {
      applyTheme("carbon");
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && (e.code === "KeyT" || e.key.toLowerCase() === "t")) {
        e.preventDefault();
        toggleTheme();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [applyTheme, toggleTheme]);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<UserProfile>("/auth/me");
      setUser(me);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const setSession = useCallback(
    (token: string, nextUser: UserProfile) => {
      setStoredToken(token);
      setUser(nextUser);
      queryClient.clear();
    },
    [queryClient],
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    queryClient.clear();
    router.push("/");
  }, [queryClient, router]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeContext.Provider value={{ theme, toggleTheme }}>
        <AuthContext.Provider value={{ user, loading, setSession, logout, refreshUser }}>
          {children}
        </AuthContext.Provider>
      </ThemeContext.Provider>
    </QueryClientProvider>
  );
}
