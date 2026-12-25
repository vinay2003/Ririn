"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
  useCallback,
} from "react";
import type { Language } from "@/lib/types";
import type { Dictionary } from "./id";
import { LANG_COOKIE_NAME } from "./constants";
import { setLanguageAction } from "@/lib/actions/auth";

const ALL_LANGUAGES: readonly Language[] = ["id", "en", "tl"];

const dictCache = new Map<Language, Dictionary>();

async function loadDictionary(target: Language): Promise<Dictionary> {
  const cached = dictCache.get(target);
  if (cached) return cached;

  let loaded: Dictionary;
  if (target === "en") {
    loaded = (await import("./en")).en;
  } else if (target === "tl") {
    loaded = (await import("./tl")).tl;
  } else {
    loaded = (await import("./id")).id;
  }
  dictCache.set(target, loaded);
  return loaded;
}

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
  initialDict,
  allowedLanguages = ALL_LANGUAGES,
  children,
}: {
  initialLang: Language;
  initialDict: Dictionary;
  allowedLanguages?: readonly Language[];
  children: React.ReactNode;
}) {
  const safeInitial: Language = allowedLanguages.includes(initialLang)
    ? initialLang
    : allowedLanguages[0] ?? "en";

  const [state, setState] = useState<{ lang: Language; dict: Dictionary }>(() => {
    dictCache.set(safeInitial, initialDict);
    return { lang: safeInitial, dict: initialDict };
  });
  const [isPending, startTransition] = useTransition();
  const prevInitialRef = useRef(safeInitial);

  useEffect(() => {
    if (prevInitialRef.current !== safeInitial) {
      prevInitialRef.current = safeInitial;
      dictCache.set(safeInitial, initialDict);
      setState({ lang: safeInitial, dict: initialDict });
    }
  }, [safeInitial, initialDict]);

  const activeLang: Language = allowedLanguages.includes(state.lang)
    ? state.lang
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
      // Set cookie client-side immediately as well for instant consistency
      document.cookie = `${LANG_COOKIE_NAME}=${next}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = next;
      startTransition(async () => {
        const [nextDict] = await Promise.all([
          loadDictionary(next),
          setLanguageAction(next),
        ]);
        setState({ lang: next, dict: nextDict });
      });
    },
    [activeLang, allowedLanguages]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang: activeLang,
        dict: state.dict,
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
