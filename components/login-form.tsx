"use client";

import React, { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { loginAction, type LoginState } from "@/lib/actions/auth";
import { useLanguage } from "@/lib/i18n/context";
import { FloatingParticles } from "@/components/floating-particles";
import { HeroEnvelopeSvg, YellowHeartSvg } from "@/components/illustrations";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: LoginState = {};

export function LoginForm({ nextPath = "/" }: { nextPath?: string }) {
  const { dict } = useLanguage();
  const [state, formAction, isPending] = useActionState(loginAction, INITIAL_STATE);
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");

  return (
    <main className="candle-glow relative flex min-h-[100dvh] flex-col items-center justify-center overflow-y-auto px-4 py-10 pt-safe pb-safe">
      <FloatingParticles />

      {/* Top right Indonesia / India language switcher */}
      <div className="absolute right-4 top-4 z-20 pt-safe sm:right-6 sm:top-6">
        <LanguageSwitcher variant="full" darkSurface />
      </div>

      {/* Locked Hardcover Diary */}
      <div className="relative z-10 w-full max-w-[440px]">
        {/* Stacked cotton paper edge peeking behind cover */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-2.5 bottom-3 top-3 w-3.5 rounded-r-2xl border border-[#c9b79f] bg-gradient-to-r from-[#f6ede0] to-[#e4d2ba]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-1 bottom-1.5 top-1.5 w-2 rounded-r-2xl border border-[#ddd0bd] bg-paper"
        />
        {/* Golden silk ribbon peeking from bottom */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-5 right-12 h-10 w-5 bg-gradient-to-b from-[#a8721d] to-[#d49b35] shadow-md [clip-path:polygon(0_0,100%_0,100%_100%,50%_75%,0_100%)]"
        />

        <section className="relative overflow-hidden rounded-[1.75rem] rounded-l-lg border border-[#5f483a] bg-[linear-gradient(145deg,#3e3028_0%,#2b221d_55%,#3b2c24_100%)] p-6 text-cream-fixed shadow-[0_34px_75px_-22px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,235,190,0.2)] sm:p-9">
          {/* Spine stitching */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-black/45 via-white/[0.05] to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-4 left-6 border-l border-dashed border-amber-gold/35"
          />

          <div className="relative rounded-2xl border border-amber-gold/40 bg-paper p-6 text-foreground shadow-inner sm:p-7">
            <div className="flex flex-col items-center text-center">
              <HeroEnvelopeSvg className="mb-1 h-16 w-24" />

              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-gold/35 bg-card px-3 py-1 text-[11px] font-medium text-muted-foreground">
                <Lock className="h-3 w-3 text-amber-gold" />
                {dict.login.badge}
              </span>

              <h1 className="mt-3 font-serif text-2xl font-semibold leading-snug text-foreground">
                {dict.login.title}
              </h1>

              <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {dict.login.subtitle}
              </p>
            </div>

            <form action={formAction} className="mt-6 space-y-4">
              <input type="hidden" name="next" value={nextPath} />
              <div className="space-y-1.5">
                <Label htmlFor="username">{dict.login.usernameLabel}</Label>
                <Input
                  id="username"
                  name="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  placeholder={dict.login.usernamePlaceholder}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">{dict.login.passwordLabel}</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    placeholder={dict.login.passwordPlaceholder}
                    className="pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-1.5 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-card hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {state.error && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-gold/45 bg-card px-4 py-2.5 text-center text-sm text-foreground"
                >
                  {state.error}
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={isPending}
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {dict.login.submitting}
                  </>
                ) : (
                  dict.login.submit
                )}
              </Button>
            </form>

            <div className="mt-5 flex items-center justify-center gap-1.5 font-hand text-lg text-muted-foreground">
              <YellowHeartSvg className="h-4 w-4" />
              <span>{dict.login.footnote}</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
