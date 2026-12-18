import { cookies, headers } from "next/headers";
import type { Language } from "@/lib/types";
import {
  LANG_COOKIE_NAME,
  detectLanguage,
  normalizeLanguage,
} from "./index";

export async function getServerLanguage(): Promise<Language> {
  const cookieStore = await cookies();
  const saved = normalizeLanguage(cookieStore.get(LANG_COOKIE_NAME)?.value);
  if (saved) return saved;

  const headerStore = await headers();
  const country = headerStore.get("x-vercel-ip-country");
  const acceptLang = headerStore.get("accept-language");
  return detectLanguage(country, acceptLang);
}
