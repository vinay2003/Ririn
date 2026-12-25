import type { Language } from "@/lib/types";
import { id, type Dictionary } from "./id";
import { en } from "./en";
import { tl } from "./tl";

export type { Dictionary };
export { LANG_COOKIE_NAME } from "./constants";

export function normalizeLanguage(value?: string | null): Language | null {
  if (!value) return null;
  const lower = value.toLowerCase().trim();
  if (lower === "id" || lower.startsWith("id-") || lower.startsWith("id_")) return "id";
  if (lower === "en" || lower.startsWith("en-") || lower.startsWith("en_")) return "en";
  if (
    lower === "tl" ||
    lower.startsWith("tl-") ||
    lower.startsWith("tl_") ||
    lower === "fil" ||
    lower.startsWith("fil-") ||
    lower.startsWith("fil_")
  ) {
    return "tl";
  }
  return null;
}

/**
 * First-visit auto-detection:
 * - Vercel country header `x-vercel-ip-country`:
 *   "ID" -> Indonesian, "PH" -> Filipino (Tagalog), everything else -> English
 * - Fallback to Accept-Language when country header is missing (e.g. local dev)
 */
export function detectLanguage(
  countryHeader?: string | null,
  acceptLanguageHeader?: string | null
): Language {
  if (countryHeader && countryHeader.trim().length > 0) {
    const cc = countryHeader.trim().toUpperCase();
    if (cc === "ID") return "id";
    if (cc === "PH") return "tl";
    return "en";
  }
  if (acceptLanguageHeader) {
    const primary = acceptLanguageHeader.split(",")[0]?.trim().toLowerCase() ?? "";
    if (primary.startsWith("id")) return "id";
    if (primary.startsWith("tl") || primary.startsWith("fil")) return "tl";
    if (primary.startsWith("en")) return "en";
  }
  return "id";
}

export function getDictionary(lang: Language): Dictionary {
  if (lang === "en") return en;
  if (lang === "tl") return tl;
  return id;
}

/**
 * Typed translation helper: returns the dictionary or resolves a nested value cleanly.
 * Usage: const dict = t(lang); dict.hero.headline
 */
export function t(lang: Language): Dictionary {
  return getDictionary(lang);
}
