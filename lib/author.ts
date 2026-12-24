export type CouplePerson = "vinay" | "ririn";
export type CoupleKey = "vinay-ririn" | "vin-may";
export type AppLanguage = "id" | "en" | "tl";

export interface CoupleProfile {
  key: CoupleKey;
  title: string;
  shortTitle: string;
  husbandName: string;
  wifeName: string;
  anniversaryIso: string;
  displayDate: string;
  hobby?: string;
  hobbyEmoji?: string;
  storagePrefix: string; // "" for legacy Couple #1, "couples/vin-may/" for Couple #2
  channelPrefix: string;
  allowedLanguages: readonly AppLanguage[];
  defaultLanguage: AppLanguage;
}

export const COUPLE_PROFILES: Record<CoupleKey, CoupleProfile> = {
  "vinay-ririn": {
    key: "vinay-ririn",
    title: "Untuk Ririn, Istriku Tersayang 💛",
    shortTitle: "Untuk Ririn",
    husbandName: "Vinay",
    wifeName: "Ririn",
    anniversaryIso: "2026-11-16",
    displayDate: "16 Nov 2026",
    storagePrefix: "",
    channelPrefix: "untuk-ririn",
    allowedLanguages: ["id", "en"],
    defaultLanguage: "id",
  },
  "vin-may": {
    key: "vin-may",
    title: "For May, My Favorite Doubles Partner 🏓",
    shortTitle: "Vin & May",
    husbandName: "Vin",
    wifeName: "May",
    anniversaryIso: "2007-05-01",
    displayDate: "1 May 2007",
    hobby: "Table Tennis",
    hobbyEmoji: "🏓",
    storagePrefix: "couples/vin-may/",
    channelPrefix: "vin-may",
    allowedLanguages: ["en", "tl"],
    defaultLanguage: "en",
  },
};

export function resolveAllowedLanguage(
  lang: AppLanguage,
  allowed: readonly AppLanguage[],
  fallback: AppLanguage = allowed[0] ?? "en"
): AppLanguage {
  return allowed.includes(lang) ? lang : fallback;
}

export function resolveCoupleKeyFromEmail(email?: string | null): CoupleKey {
  const normalized = (email ?? "").toLowerCase().trim();
  if (normalized === "vin@untukmay.app" || normalized === "may@untukmay.app") {
    return "vin-may";
  }
  return "vinay-ririn";
}

export function getCoupleProfileFromEmail(email?: string | null): CoupleProfile {
  return COUPLE_PROFILES[resolveCoupleKeyFromEmail(email)];
}

export function resolvePersonFromEmail(email?: string | null): CouplePerson {
  const normalized = (email ?? "").toLowerCase().trim();
  return normalized === "wife@untukririn.app" || normalized === "may@untukmay.app"
    ? "ririn"
    : "vinay";
}

export function getDisplayNameForSlot(
  slot: CouplePerson,
  coupleKey: CoupleKey = "vinay-ririn"
): string {
  const profile = COUPLE_PROFILES[coupleKey];
  return slot === "ririn" ? profile.wifeName : profile.husbandName;
}

export function getCoupleStoragePrefix(
  emailOrCoupleKey: string | null | undefined,
  folder: string
): string {
  const coupleKey: CoupleKey =
    emailOrCoupleKey === "vin-may" || emailOrCoupleKey === "vinay-ririn"
      ? emailOrCoupleKey
      : resolveCoupleKeyFromEmail(emailOrCoupleKey);
  const cleanFolder = folder.replace(/^\/+|\/+$/g, "");
  return `${COUPLE_PROFILES[coupleKey].storagePrefix}${cleanFolder}/`;
}

export function getAuthorDisplayName(
  createdBy: string | null | undefined,
  vinayId: string | null,
  ririnId: string | null
): CouplePerson | null {
  if (!createdBy) return null;
  if (ririnId && createdBy === ririnId) return "ririn";
  if (vinayId && createdBy === vinayId) return "vinay";
  return null;
}
