"use client";

import type React from "react";
import { createContext, useContext, useEffect, useSyncExternalStore } from "react";

type ThemeMode = "light" | "dark" | "auto";
type ResolvedTheme = "light" | "dark";

type ThemeContextType = {
  theme: ResolvedTheme; // Resolved theme actually active ("light" or "dark")
  themeMode: ThemeMode; // The configured preference ("light", "dark", or "auto")
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_EVENT = "dxcode:theme-change";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function readThemeMode(): ThemeMode {
  try {
    const saved =
      localStorage.getItem("theme-mode") ||
      localStorage.getItem("theme");

    return saved === "dark" || saved === "auto"
      ? saved
      : "light";
  } catch {
    return "light";
  }
}

function subscribeTheme(callback: () => void) {
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function subscribeSystemTheme(callback: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function readSystemTheme(): ResolvedTheme {
  return window.matchMedia(DARK_QUERY).matches
    ? "dark"
    : "light";
}

function serverTheme(): "light" {
  return "light";
}

let volatileMode: ThemeMode | undefined;

function getMode(): ThemeMode {
  return volatileMode ?? readThemeMode();
}

export const ThemeProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const storedMode = useSyncExternalStore<ThemeMode | null>(
    subscribeTheme,
    getMode,
    () => null,
  );

  const themeMode = storedMode ?? "light";

  const systemTheme = useSyncExternalStore(
    subscribeSystemTheme,
    readSystemTheme,
    serverTheme,
  );

  const theme = themeMode === "auto"
    ? systemTheme
    : themeMode;

  useEffect(() => {
    if (storedMode === null) return;

    document.documentElement.classList.toggle(
      "dark",
      theme === "dark",
    );

    document.documentElement.setAttribute(
      "data-color-scheme",
      theme,
    );

    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Storage may be unavailable.
    }
  }, [theme, storedMode]);

  const setThemeMode = (mode: ThemeMode) => {
    try {
      localStorage.setItem("theme-mode", mode);
      volatileMode = undefined;
    } catch {
      volatileMode = mode;
    }

    window.dispatchEvent(new Event(THEME_EVENT));
  };

  const toggleTheme = () => {
    setThemeMode(theme === "light" ? "dark" : "light");
  };

  return (
    <ThemeContext.Provider
      value={{ theme, themeMode, setThemeMode, toggleTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
