"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { MotionConfig } from "framer-motion";

export type ThemeMode = "light" | "dark";
export type BuiltinThemeId = "amber" | "rose" | "sakura" | "sage" | "lavender";
export type PaperTone = "ivory" | "blush" | "linen" | "mist";

export interface CustomTheme {
  id: string;
  name: string;
  accent: string; // #rrggbb
  paperTone: PaperTone;
}

export const THEME_PALETTES: Array<{
  id: BuiltinThemeId;
  labelId: string;
  labelEn: string;
  swatch: string;
}> = [
  { id: "amber", labelId: "Amber", labelEn: "Amber", swatch: "#c88f2e" },
  { id: "rose", labelId: "Mawar", labelEn: "Rose", swatch: "#c26d7a" },
  { id: "sakura", labelId: "Sakura 🌸", labelEn: "Sakura 🌸", swatch: "#d86e88" },
  { id: "sage", labelId: "Sage", labelEn: "Sage", swatch: "#5e8268" },
  { id: "lavender", labelId: "Lavender", labelEn: "Lavender", swatch: "#7e649c" },
];

export const PAPER_TONE_PRESETS: Record<
  PaperTone,
  {
    labelId: string;
    labelEn: string;
    light: { bg: string; sidebar: string; paper: string; cream: string; card: string; border: string };
    dark: { bg: string; sidebar: string; paper: string; cream: string; card: string; border: string };
  }
> = {
  ivory: {
    labelId: "Gading Hangat",
    labelEn: "Warm Ivory",
    light: { bg: "#f3ece2", sidebar: "#ede4d7", paper: "#fcf9f4", cream: "#f7f0e5", card: "#f6ede2", border: "#e2d5c4" },
    dark: { bg: "#1b1613", sidebar: "#221b17", paper: "#2a221d", cream: "#332923", card: "#332923", border: "#43372f" },
  },
  blush: {
    labelId: "Merona Lembut",
    labelEn: "Soft Blush",
    light: { bg: "#f5ecee", sidebar: "#eee2e5", paper: "#fdf9fa", cream: "#f7eef0", card: "#f5eaed", border: "#e4d4d8" },
    dark: { bg: "#1d1618", sidebar: "#251c1f", paper: "#2c2225", cream: "#362a2e", card: "#362a2e", border: "#49383d" },
  },
  linen: {
    labelId: "Linen Tenang",
    labelEn: "Calm Linen",
    light: { bg: "#edf1ec", sidebar: "#e3e9e2", paper: "#f9fbf9", cream: "#eef3ed", card: "#ecf1eb", border: "#d4ddd3" },
    dark: { bg: "#161b17", sidebar: "#1c231e", paper: "#232b25", cream: "#2b352d", card: "#2b352d", border: "#39453c" },
  },
  mist: {
    labelId: "Kabut Malam",
    labelEn: "Twilight Mist",
    light: { bg: "#eff0f6", sidebar: "#e4e6f0", paper: "#fafafe", cream: "#eff1f8", card: "#eceef6", border: "#d4d7e6" },
    dark: { bg: "#151721", sidebar: "#1b1e2b", paper: "#232736", cream: "#2c3144", card: "#2c3144", border: "#3d445c" },
  },
};

const MODE_KEY = "ririn_theme_mode";
const PALETTE_KEY = "ririn_theme_palette";
const CUSTOM_KEY = "ririn_custom_themes";

const CUSTOM_CSS_VARS = [
  "--background",
  "--sidebar",
  "--paper",
  "--paper-cream",
  "--card",
  "--border",
  "--primary",
  "--primary-hover",
  "--ring",
];

function adjustHexBrightness(hex: string, amount: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + amount));
  const b = Math.min(255, Math.max(0, (num & 255) + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

const BUILTIN_THEME_COLOR: Record<BuiltinThemeId, { light: string; dark: string }> = {
  amber: { light: "#f3ece2", dark: "#1b1613" },
  rose: { light: "#f5ecee", dark: "#1d1618" },
  sakura: { light: "#f9eef1", dark: "#1d1518" },
  sage: { light: "#edf1ec", dark: "#161b17" },
  lavender: { light: "#f0edf5", dark: "#18161e" },
};

function syncBrowserThemeColor(hex: string) {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  meta.content = hex;
}

function applyThemeToDocument(
  mode: ThemeMode,
  paletteId: string,
  customThemes: CustomTheme[]
) {
  const root = document.documentElement;
  root.dataset.mode = mode;
  root.classList.toggle("dark", mode === "dark");

  const custom = customThemes.find((t) => t.id === paletteId);
  if (custom) {
    root.dataset.theme = "custom";
    const tone = PAPER_TONE_PRESETS[custom.paperTone] ?? PAPER_TONE_PRESETS.ivory;
    const surfaces = mode === "dark" ? tone.dark : tone.light;
    const primary = mode === "dark" ? adjustHexBrightness(custom.accent, 28) : custom.accent;
    const primaryHover = mode === "dark" ? adjustHexBrightness(custom.accent, 42) : adjustHexBrightness(custom.accent, -18);

    root.style.setProperty("--background", surfaces.bg);
    root.style.setProperty("--sidebar", surfaces.sidebar);
    root.style.setProperty("--paper", surfaces.paper);
    root.style.setProperty("--paper-cream", surfaces.cream);
    root.style.setProperty("--card", surfaces.card);
    root.style.setProperty("--border", surfaces.border);
    root.style.setProperty("--primary", primary);
    root.style.setProperty("--primary-hover", primaryHover);
    root.style.setProperty("--ring", primary);
    syncBrowserThemeColor(surfaces.bg);
  } else {
    root.dataset.theme = paletteId;
    for (const v of CUSTOM_CSS_VARS) {
      root.style.removeProperty(v);
    }
    const preset =
      BUILTIN_THEME_COLOR[paletteId as BuiltinThemeId] ?? BUILTIN_THEME_COLOR.amber;
    syncBrowserThemeColor(preset[mode]);
  }
}

interface ThemeContextValue {
  mode: ThemeMode;
  palette: string;
  customThemes: CustomTheme[];
  activeThemeName: string;
  toggleMode: () => void;
  setMode: (next: ThemeMode) => void;
  setPalette: (next: string) => void;
  createCustomTheme: (input: Omit<CustomTheme, "id">) => CustomTheme;
  deleteCustomTheme: (id: string) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("light");
  const [palette, setPaletteState] = useState<string>("amber");
  const [customThemes, setCustomThemes] = useState<CustomTheme[]>([]);

  useEffect(() => {
    try {
      const savedMode = localStorage.getItem(MODE_KEY);
      const savedPalette = localStorage.getItem(PALETTE_KEY) || "amber";
      const rawCustom = localStorage.getItem(CUSTOM_KEY);
      let parsedCustom: CustomTheme[] = [];
      if (rawCustom) {
        const arr = JSON.parse(rawCustom);
        if (Array.isArray(arr)) {
          parsedCustom = arr.filter(
            (t): t is CustomTheme =>
              t &&
              typeof t.id === "string" &&
              typeof t.name === "string" &&
              typeof t.accent === "string" &&
              t.paperTone in PAPER_TONE_PRESETS
          );
        }
      }

      const nextMode: ThemeMode =
        savedMode === "dark" || savedMode === "light" ? savedMode : "light";
      const isValidBuiltin = THEME_PALETTES.some((p) => p.id === savedPalette);
      const isValidCustom = parsedCustom.some((c) => c.id === savedPalette);
      const nextPalette = isValidBuiltin || isValidCustom ? savedPalette : "amber";

      applyThemeToDocument(nextMode, nextPalette, parsedCustom);

      queueMicrotask(() => {
        setModeState(nextMode);
        setCustomThemes(parsedCustom);
        setPaletteState(nextPalette);
      });
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setMode = useCallback(
    (next: ThemeMode) => {
      setModeState(next);
      applyThemeToDocument(next, palette, customThemes);
      try {
        localStorage.setItem(MODE_KEY, next);
      } catch {
        // Ignore
      }
    },
    [customThemes, palette]
  );

  const setPalette = useCallback(
    (next: string) => {
      setPaletteState(next);
      applyThemeToDocument(mode, next, customThemes);
      try {
        localStorage.setItem(PALETTE_KEY, next);
      } catch {
        // Ignore
      }
    },
    [customThemes, mode]
  );

  const toggleMode = useCallback(() => {
    setMode(mode === "dark" ? "light" : "dark");
  }, [mode, setMode]);

  const createCustomTheme = useCallback(
    (input: Omit<CustomTheme, "id">) => {
      const created: CustomTheme = {
        id: `custom_${Date.now()}`,
        name: input.name.trim().slice(0, 28) || "Custom",
        accent: /^#[0-9a-fA-F]{6}$/.test(input.accent) ? input.accent : "#c88f2e",
        paperTone: input.paperTone in PAPER_TONE_PRESETS ? input.paperTone : "ivory",
      };
      const nextList = [...customThemes, created];
      setCustomThemes(nextList);
      setPaletteState(created.id);
      applyThemeToDocument(mode, created.id, nextList);
      try {
        localStorage.setItem(CUSTOM_KEY, JSON.stringify(nextList));
        localStorage.setItem(PALETTE_KEY, created.id);
      } catch {
        // Ignore
      }
      return created;
    },
    [customThemes, mode]
  );

  const deleteCustomTheme = useCallback(
    (id: string) => {
      const nextList = customThemes.filter((t) => t.id !== id);
      const nextPalette = palette === id ? "amber" : palette;
      setCustomThemes(nextList);
      setPaletteState(nextPalette);
      applyThemeToDocument(mode, nextPalette, nextList);
      try {
        localStorage.setItem(CUSTOM_KEY, JSON.stringify(nextList));
        localStorage.setItem(PALETTE_KEY, nextPalette);
      } catch {
        // Ignore
      }
    },
    [customThemes, mode, palette]
  );

  const activeBuiltin = THEME_PALETTES.find((t) => t.id === palette);
  const activeCustom = customThemes.find((t) => t.id === palette);
  const activeThemeName = activeCustom?.name ?? activeBuiltin?.labelEn ?? "Amber";

  return (
    <ThemeContext.Provider
      value={{
        mode,
        palette,
        customThemes,
        activeThemeName,
        toggleMode,
        setMode,
        setPalette,
        createCustomTheme,
        deleteCustomTheme,
      }}
    >
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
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
