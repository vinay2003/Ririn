"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { LANG_COOKIE_NAME, t } from "@/lib/i18n";
import { getServerLanguage } from "@/lib/i18n/server";
import {
  checkLoginRateLimit,
  clearLoginAttempts,
  recordFailedLogin,
} from "@/lib/rate-limit";
import { getCoupleProfileFromEmail, resolveAllowedLanguage } from "@/lib/author";
import { getSafeRedirectPath, logSecurityEvent } from "@/lib/security";
import type { Language } from "@/lib/types";

// Username -> internal Supabase Auth email mapping (never shown to users)
const USERNAME_TO_EMAIL: Record<string, string> = {
  // Couple #1: Vinay & Ririn
  "ririn is my wife": "husband@untukririn.app",
  "vinay is my husband": "wife@untukririn.app",
  // Couple #2: Vin & May (Table Tennis Duo — isolated couple workspace)
  "may is my wife": "vin@untukmay.app",
  "vin is my husband": "may@untukmay.app",
};

const RATE_COOKIE_NAME = "ririn_auth_cd";

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(10),
    confirmPassword: z.string().min(10),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "PASSWORD_MISMATCH",
  });

export interface LoginState {
  error?: string;
}

async function getClientRateKey(normalizedUser: string): Promise<string> {
  const headerStore = await headers();
  const ip =
    headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headerStore.get("x-real-ip")?.trim() ||
    "unknown";
  return `${ip}:${normalizedUser || "empty"}`;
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
  // Vin & May never use Indonesian — fall back to English if /login was on ID
  const isVinMayAttempt =
    normalizedUser === "may is my wife" || normalizedUser === "vin is my husband";
  const effectiveDict = isVinMayAttempt && lang === "id" ? t("en") : dict;

  const rateKey = await getClientRateKey(normalizedUser);
  const cookieStore = await cookies();

  // Enforce both in-memory server backoff and httpOnly cooldown cookie
  const cookieUntil = Number(cookieStore.get(RATE_COOKIE_NAME)?.value ?? 0);
  const cookieWaitSec =
    cookieUntil > Date.now()
      ? Math.max(1, Math.ceil((cookieUntil - Date.now()) / 1000))
      : 0;
  const memCheck = checkLoginRateLimit(rateKey);
  const waitSec = Math.max(cookieWaitSec, memCheck.retryAfterSec);

  if (waitSec > 0) {
    logSecurityEvent("auth.rate_limited", { retryAfterSec: waitSec });
    return {
      error: effectiveDict.login.errorRateLimited.replace("{seconds}", String(waitSec)),
    };
  }

  const handleFailure = (reason: string) => {
    const { retryAfterSec } = recordFailedLogin(rateKey);
    logSecurityEvent("auth.login_failed", { reason, retryAfterSec });
    if (retryAfterSec > 0) {
      cookieStore.set(RATE_COOKIE_NAME, String(Date.now() + retryAfterSec * 1000), {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: retryAfterSec,
      });
      return {
        error: effectiveDict.login.errorRateLimited.replace(
          "{seconds}",
          String(retryAfterSec)
        ),
      };
    }
    return { error: effectiveDict.login.errorInvalid };
  };

  const internalEmail = USERNAME_TO_EMAIL[normalizedUser];
  if (!internalEmail) {
    return handleFailure("unknown_username");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: internalEmail,
    password: parsed.data.password,
  });

  if (error) {
    const msg = (error.message ?? "").toLowerCase();
    if (msg.includes("invalid api key") || msg.includes("fetch failed")) {
      return { error: effectiveDict.login.errorConfig };
    }
    if (msg.includes("email not confirmed")) {
      return {
        error:
          "This account email is not confirmed yet. Enable Auto Confirm User in Supabase Authentication -> Users.",
      };
    }
    return handleFailure(error.code ?? "invalid_credentials");
  }

  logSecurityEvent("auth.login_ok", { email: internalEmail });
  clearLoginAttempts(rateKey);
  cookieStore.delete(RATE_COOKIE_NAME);
  const rawNext = formData.get("next");
  redirect(getSafeRedirectPath(typeof rawNext === "string" ? rawNext : null));
}

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ ok?: boolean; error?: string }> {
  const lang = await getServerLanguage();
  const dict = t(lang);

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    if (issue?.message === "PASSWORD_MISMATCH") {
      return { error: dict.settings.passwordMismatch };
    }
    return { error: dict.settings.passwordTooShort };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) {
    return { error: "Unauthorized" };
  }

  // Rate-limit password change re-verification attempts per user
  const pwRateKey = `pwchange:${user.id}`;
  const pwRate = checkLoginRateLimit(pwRateKey);
  if (pwRate.retryAfterSec > 0) {
    logSecurityEvent("auth.rate_limited", { scope: "password_change", retryAfterSec: pwRate.retryAfterSec });
    return {
      error: dict.login.errorRateLimited.replace(
        "{seconds}",
        String(pwRate.retryAfterSec)
      ),
    };
  }

  // Re-verify current password before allowing update
  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });
  if (verifyErr) {
    recordFailedLogin(pwRateKey);
    logSecurityEvent("auth.password_change_failed", { email: user.email });
    return { error: dict.settings.currentPasswordWrong };
  }

  const { error: updateErr } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });
  if (updateErr) {
    return { error: updateErr.message };
  }

  clearLoginAttempts(pwRateKey);
  logSecurityEvent("auth.password_changed", { email: user.email });
  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user?.email) {
      logSecurityEvent("auth.logout", { email: user.email });
    }
    await supabase.auth.signOut();
  }
  redirect("/login");
}

export async function setLanguageAction(lang: Language): Promise<void> {
  let valid: Language = lang === "en" ? "en" : lang === "tl" ? "tl" : "id";
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user?.email) {
        const profile = getCoupleProfileFromEmail(user.email);
        valid = resolveAllowedLanguage(
          valid,
          profile.allowedLanguages,
          profile.defaultLanguage
        );
      }
    } catch {
      // Fall back to requested valid language on login page / transient errors
    }
  }
  const cookieStore = await cookies();
  cookieStore.set(LANG_COOKIE_NAME, valid, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}
