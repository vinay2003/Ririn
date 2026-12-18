import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./types";
import { LANG_COOKIE_NAME, detectLanguage, normalizeLanguage } from "@/lib/i18n";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  // Auto-detect language on first visit and persist in cookie
  const existingLang = normalizeLanguage(request.cookies.get(LANG_COOKIE_NAME)?.value);
  const detectedLang =
    existingLang ??
    detectLanguage(
      request.headers.get("x-vercel-ip-country"),
      request.headers.get("accept-language")
    );

  const attachLangCookie = (res: NextResponse) => {
    if (!existingLang) {
      res.cookies.set(LANG_COOKIE_NAME, detectedLang, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });
    }
    return res;
  };

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  const isLoginRoute = request.nextUrl.pathname === "/login";

  if (!supabaseUrl || !supabaseKey) {
    // Allow visiting /login to show a helpful config notice instead of crashing
    if (!isLoginRoute) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return attachLangCookie(NextResponse.redirect(url));
    }
    return attachLangCookie(supabaseResponse);
  }

  const supabase = createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, {
            ...options,
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
          })
        );
      },
    },
  });

  // Always refresh session via getUser() (validates JWT with Supabase Auth server)
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isLoginRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie.name, cookie.value, cookie);
    });
    return attachLangCookie(redirectResponse);
  }

  if (user && isLoginRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie.name, cookie.value, cookie);
    });
    return attachLangCookie(redirectResponse);
  }

  return attachLangCookie(supabaseResponse);
}
