"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type ThemeMode = "light" | "dark";
export type ThemePalette = "amber" | "rose" | "sage" | "lavender";

export const THEME_PALETTES: Array<{
  id: ThemePalette;
  labelId: string;
  labelEn: string;
  swatch: string;
}> = [
  { id: "amber", labelId: "Amber", labelEn: "Amber", swatch: "#c88f2e" },
  { id: "rose", labelId: "Mawar", labelEn: "Rose", swatch: "#c26d7a" },
  { id: "sage", labelId: "Sage", labelEn: "Sage", swatch: "#5e8268" },
  { id: "lavender", labelId: "Lavender", labelEn: "Lavender", swatch: "#7e649c" },
];

const MODE_KEY = "ririn_theme_mode";
const PALETTE_KEY = "ririn_theme_palette";

interface ThemeContextValue {
  mode: ThemeMode;
  palette: ThemePalette;
  toggleMode: () => void;
  setMode: (next: ThemeMode) => void;
  setPalette: (next: ThemePalette) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("light");
  const [palette, setPaletteState] = useState<ThemePalette>("amber");

  // Hydrate saved preferences from localStorage safely on client mount
  useEffect(() => {
    try {
      const savedMode = localStorage.getItem(MODE_KEY);
      const savedPalette = localStorage.getItem(PALETTE_KEY);
      const nextMode: ThemeMode =
        savedMode === "dark" || savedMode === "light" ? savedMode : "light";
      const nextPalette: ThemePalette =
        savedPalette === "rose" ||
        savedPalette === "sage" ||
        savedPalette === "lavender" ||
        savedPalette === "amber"
          ? savedPalette
          : "amber";

      document.documentElement.dataset.mode = nextMode;
      document.documentElement.dataset.theme = nextPalette;
      document.documentElement.classList.toggle("dark", nextMode === "dark");

      // Sync React state asynchronously to satisfy React 19 lint rule
      queueMicrotask(() => {
        setModeState(nextMode);
        setPaletteState(nextPalette);
      });
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const applyMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    document.documentElement.dataset.mode = next;
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem(MODE_KEY, next);
    } catch {
      // Ignore
    }
  }, []);

  const applyPalette = useCallback((next: ThemePalette) => {
    setPaletteState(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(PALETTE_KEY, next);
    } catch {
      // Ignore
    }
  }, []);

  const toggleMode = useCallback(() => {
    applyMode(mode === "dark" ? "light" : "dark");
  }, [applyMode, mode]);

  return (
    <ThemeContext.Provider
      value={{
        mode,
        palette,
        toggleMode,
        setMode: applyMode,
        setPalette: applyPalette,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
