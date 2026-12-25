"use client";

import React from "react";
import type { Language } from "@/lib/types";
import { useLanguage } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

export function IndonesiaFlagSvg({ className = "h-4 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 16"
      className={cn("shrink-0 rounded-[3px] shadow-xs ring-1 ring-black/10", className)}
      aria-hidden="true"
    >
      <rect width="24" height="8" fill="#CE1126" />
      <rect y="8" width="24" height="8" fill="#FFFFFF" />
    </svg>
  );
}

export function IndiaFlagSvg({ className = "h-4 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 16"
      className={cn("shrink-0 rounded-[3px] shadow-xs ring-1 ring-black/10", className)}
      aria-hidden="true"
    >
      <rect width="24" height="5.34" fill="#FF9933" />
      <rect y="5.34" width="24" height="5.32" fill="#FFFFFF" />
      <rect y="10.66" width="24" height="5.34" fill="#138808" />
      <circle cx="12" cy="8" r="1.85" fill="none" stroke="#000080" strokeWidth="0.6" />
      <circle cx="12" cy="8" r="0.45" fill="#000080" />
    </svg>
  );
}

export function PhilippinesFlagSvg({ className = "h-4 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 16"
      className={cn("shrink-0 rounded-[3px] shadow-xs ring-1 ring-black/10", className)}
      aria-hidden="true"
    >
      <rect width="24" height="8" fill="#0038A8" />
      <rect y="8" width="24" height="8" fill="#CE1126" />
      <polygon points="0,0 10.5,8 0,16" fill="#FFFFFF" />
      <circle cx="3.6" cy="8" r="1.45" fill="#FCD116" />
      <circle cx="1.2" cy="2.6" r="0.5" fill="#FCD116" />
      <circle cx="1.2" cy="13.4" r="0.5" fill="#FCD116" />
      <circle cx="8.1" cy="8" r="0.5" fill="#FCD116" />
    </svg>
  );
}

const LANG_META: Record<
  Language,
  { code: string; country: string; native: string; title: string }
> = {
  id: {
    code: "ID",
    country: "Indonesia",
    native: "Bahasa",
    title: "Indonesia · Bahasa",
  },
  en: {
    code: "EN",
    country: "India",
    native: "English",
    title: "India · English",
  },
  tl: {
    code: "TL",
    country: "Pilipinas",
    native: "Filipino",
    title: "Pilipinas · Filipino (Tagalog)",
  },
};

function renderFlag(code: Language, className: string) {
  if (code === "id") return <IndonesiaFlagSvg className={className} />;
  if (code === "en") return <IndiaFlagSvg className={className} />;
  return <PhilippinesFlagSvg className={className} />;
}

export function LanguageSwitcher({
  variant = "full",
  darkSurface = false,
}: {
  variant?: "full" | "compact";
  darkSurface?: boolean;
}) {
  const { lang, allowedLanguages, setLanguage } = useLanguage();
  const options = allowedLanguages.length > 0 ? allowedLanguages : (["id", "en"] as const);
  const currentIdx = Math.max(0, options.indexOf(lang));
  const nextLang = options[(currentIdx + 1) % options.length];
  const currentMeta = LANG_META[lang];
  const nextMeta = LANG_META[nextLang];

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={() => setLanguage(nextLang)}
        aria-label={`Switch to ${nextMeta.title}`}
        title={currentMeta.title}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/80 bg-paper/85 px-2 text-xs font-semibold text-foreground cursor-pointer"
      >
        {renderFlag(lang, "h-3.5 w-5")}
        <span>{currentMeta.code}</span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Language"
      className={cn(
        "grid gap-1 rounded-xl border p-1",
        options.length === 3 ? "grid-cols-3" : "grid-cols-2",
        darkSurface
          ? "border-amber-gold/30 bg-[#1c1614]/80 backdrop-blur-md"
          : "border-border bg-paper/80"
      )}
    >
      {options.map((code) => {
        const meta = LANG_META[code];
        const active = lang === code;
        const isTwo = options.length === 2;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLanguage(code)}
            aria-pressed={active}
            title={meta.title}
            className={cn(
              "flex min-h-[40px] items-center justify-center rounded-lg px-2 py-1 transition-colors cursor-pointer",
              isTwo
                ? "gap-1.5 text-left"
                : "flex-col gap-0.5 text-center sm:flex-row sm:gap-1.5 sm:text-left",
              active
                ? darkSurface
                  ? "bg-amber-gold text-[#1b1410] shadow-sm"
                  : "bg-ink-fixed text-cream-fixed shadow-sm"
                : darkSurface
                ? "text-[#faf6f0]/75 hover:text-[#faf6f0]"
                : "text-muted-foreground hover:bg-card hover:text-foreground"
            )}
          >
            {renderFlag(code, "h-3.5 w-5")}
            <span className="flex flex-col leading-none">
              <span className={cn("font-semibold", isTwo ? "text-[11px]" : "text-[10px]")}>
                {isTwo ? meta.native : meta.code}
              </span>
              <span
                className={cn(
                  "mt-0.5 text-[8.5px]",
                  isTwo ? "inline" : "hidden sm:inline",
                  active ? "opacity-85" : "opacity-70"
                )}
              >
                {isTwo ? meta.code : meta.native}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
