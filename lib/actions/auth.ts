"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { LANG_COOKIE_NAME } from "@/lib/i18n";
import { getServerLanguage } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import type { Language } from "@/lib/types";

// Username -> internal Supabase Auth email mapping (never shown to users)
const USERNAME_TO_EMAIL: Record<string, string> = {
  "ririn is my wife": "husband@untukririn.app",
  "vinay is my husband": "wife@untukririn.app",
};

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export interface LoginState {
  error?: string;
}

export async function loginAction(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const lang = await getServerLanguage();
  const dict = t(lang);

  if (!isSupabaseConfigured()) {
    return { error: dict.login.errorConfig };
  }

  const parsed = loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: dict.login.errorEmpty };
  }

  const normalizedUser = parsed.data.username.toLowerCase().replace(/\s+/g, " ");
  const internalEmail = USERNAME_TO_EMAIL[normalizedUser];

  if (!internalEmail) {
    return { error: dict.login.errorInvalid };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: internalEmail,
    password: parsed.data.password,
  });

  if (error) {
    console.error("[auth] signInWithPassword failed:", error.code, error.message);
    const msg = (error.message ?? "").toLowerCase();
    if (
      error.code === "invalid_credentials" ||
      msg.includes("invalid login credentials")
    ) {
      return { error: dict.login.errorInvalid };
    }
    if (msg.includes("invalid api key") || msg.includes("fetch failed")) {
      return { error: dict.login.errorConfig };
    }
    return { error: dict.login.errorInvalid };
  }

  redirect("/");
}

export async function logoutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}

export async function setLanguageAction(lang: Language): Promise<void> {
  const valid = lang === "en" ? "en" : "id";
  const cookieStore = await cookies();
  cookieStore.set(LANG_COOKIE_NAME, valid, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}
