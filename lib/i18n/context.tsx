"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useTransition,
  useCallback,
} from "react";
import type { Language } from "@/lib/types";
import { t, type Dictionary, LANG_COOKIE_NAME } from "./index";
import { setLanguageAction } from "@/lib/actions/auth";

const ALL_LANGUAGES: readonly Language[] = ["id", "en", "tl"];

interface LanguageContextValue {
  lang: Language;
  dict: Dictionary;
  allowedLanguages: readonly Language[];
  setLanguage: (next: Language) => void;
  isSwitching: boolean;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  initialLang,
  allowedLanguages = ALL_LANGUAGES,
  children,
}: {
  initialLang: Language;
  allowedLanguages?: readonly Language[];
  children: React.ReactNode;
}) {
  const safeInitial: Language = allowedLanguages.includes(initialLang)
    ? initialLang
    : allowedLanguages[0] ?? "en";

  const [lang, setLang] = useState<Language>(safeInitial);
  const [isPending, startTransition] = useTransition();
  const activeLang: Language = allowedLanguages.includes(lang)
    ? lang
    : allowedLanguages[0] ?? "en";

  // Keep cookie + <html lang> synced when a couple restricts allowed languages
  useEffect(() => {
    if (document.documentElement.lang !== activeLang) {
      document.documentElement.lang = activeLang;
    }
    if (!allowedLanguages.includes(initialLang)) {
      document.cookie = `${LANG_COOKIE_NAME}=${activeLang}; path=/; max-age=31536000; samesite=lax`;
    }
  }, [activeLang, allowedLanguages, initialLang]);

  const setLanguage = useCallback(
    (next: Language) => {
      if (next === activeLang || !allowedLanguages.includes(next)) return;
      setLang(next);
      // Set cookie client-side immediately as well for instant consistency
      document.cookie = `${LANG_COOKIE_NAME}=${next}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = next;
      startTransition(async () => {
        await setLanguageAction(next);
      });
    },
    [activeLang, allowedLanguages]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang: activeLang,
        dict: t(activeLang),
        allowedLanguages,
        setLanguage,
        isSwitching: isPending,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}
