import type { Language } from "@/lib/types";
import { id, type Dictionary } from "./id";
import { en } from "./en";

export type { Dictionary };

export const LANG_COOKIE_NAME = "ririn_lang";

export function normalizeLanguage(value?: string | null): Language | null {
  if (!value) return null;
  const lower = value.toLowerCase().trim();
  if (lower === "id" || lower.startsWith("id-") || lower.startsWith("id_")) return "id";
  if (lower === "en" || lower.startsWith("en-") || lower.startsWith("en_")) return "en";
  return null;
}

/**
 * First-visit auto-detection:
 * - Vercel country header `x-vercel-ip-country`: "ID" -> Indonesian, everything else -> English
 * - Fallback to Accept-Language when country header is missing (e.g. local dev)
 */
export function detectLanguage(
  countryHeader?: string | null,
  acceptLanguageHeader?: string | null
): Language {
  if (countryHeader && countryHeader.trim().length > 0) {
    return countryHeader.trim().toUpperCase() === "ID" ? "id" : "en";
  }
  if (acceptLanguageHeader) {
    const primary = acceptLanguageHeader.split(",")[0]?.trim() ?? "";
    if (primary.toLowerCase().startsWith("id")) return "id";
    if (primary.toLowerCase().startsWith("en")) return "en";
  }
  return "id";
}

export function getDictionary(lang: Language): Dictionary {
  return lang === "en" ? en : id;
}

/**
 * Typed translation helper: returns the dictionary or resolves a nested value cleanly.
 * Usage: const dict = t(lang); dict.hero.headline
 */
export function t(lang: Language): Dictionary {
  return getDictionary(lang);
}
