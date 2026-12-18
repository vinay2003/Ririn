"use client";

import React, { createContext, useContext, useState, useTransition, useCallback } from "react";
import type { Language } from "@/lib/types";
import { t, type Dictionary, LANG_COOKIE_NAME } from "./index";
import { setLanguageAction } from "@/lib/actions/auth";

interface LanguageContextValue {
  lang: Language;
  dict: Dictionary;
  setLanguage: (next: Language) => void;
  isSwitching: boolean;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  initialLang,
  children,
}: {
  initialLang: Language;
  children: React.ReactNode;
}) {
  const [lang, setLang] = useState<Language>(initialLang);
  const [isPending, startTransition] = useTransition();

  const setLanguage = useCallback(
    (next: Language) => {
      if (next === lang) return;
      setLang(next);
      // Set cookie client-side immediately as well for instant consistency
      document.cookie = `${LANG_COOKIE_NAME}=${next}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = next;
      startTransition(async () => {
        await setLanguageAction(next);
      });
    },
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        dict: t(lang),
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
