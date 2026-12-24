"use client";

import React from "react";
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

const LANG_ORDER = ["id", "en", "tl"] as const;

export function LanguageSwitcher({
  variant = "full",
  darkSurface = false,
}: {
  variant?: "full" | "compact";
  darkSurface?: boolean;
}) {
  const { lang, setLanguage } = useLanguage();

  if (variant === "compact") {
    const nextLang = LANG_ORDER[(LANG_ORDER.indexOf(lang) + 1) % LANG_ORDER.length];
    const meta =
      lang === "id"
        ? { code: "ID", title: "Indonesia · Bahasa", next: "India · English" }
        : lang === "en"
        ? { code: "EN", title: "India · English", next: "Pilipinas · Filipino" }
        : { code: "TL", title: "Pilipinas · Filipino (Tagalog)", next: "Indonesia · Bahasa" };

    return (
      <button
        type="button"
        onClick={() => setLanguage(nextLang)}
        aria-label={`Switch to ${meta.next}`}
        title={meta.title}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/80 bg-paper/85 px-2 text-xs font-semibold text-foreground cursor-pointer"
      >
        {lang === "id" ? (
          <IndonesiaFlagSvg className="h-3.5 w-5" />
        ) : lang === "en" ? (
          <IndiaFlagSvg className="h-3.5 w-5" />
        ) : (
          <PhilippinesFlagSvg className="h-3.5 w-5" />
        )}
        <span>{meta.code}</span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Language"
      className={cn(
        "grid grid-cols-3 gap-1 rounded-xl border p-1",
        darkSurface
          ? "border-amber-gold/30 bg-[#1c1614]/80 backdrop-blur-md"
          : "border-border bg-paper/80"
      )}
    >
      <button
        type="button"
        onClick={() => setLanguage("id")}
        aria-pressed={lang === "id"}
        title="Indonesia · Bahasa"
        className={cn(
          "flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 text-center transition-colors cursor-pointer sm:flex-row sm:gap-1.5 sm:text-left",
          lang === "id"
            ? darkSurface
              ? "bg-amber-gold text-[#1b1410] shadow-sm"
              : "bg-espresso text-ivory shadow-sm"
            : darkSurface
            ? "text-[#faf6f0]/75 hover:text-[#faf6f0]"
            : "text-muted-foreground hover:bg-card hover:text-foreground"
        )}
      >
        <IndonesiaFlagSvg className="h-3.5 w-5" />
        <span className="flex flex-col leading-none">
          <span className="text-[10px] font-semibold">ID</span>
          <span
            className={cn(
              "mt-0.5 hidden text-[8.5px] sm:inline",
              lang === "id" ? "opacity-85" : "opacity-70"
            )}
          >
            Bahasa
          </span>
        </span>
      </button>

      <button
        type="button"
        onClick={() => setLanguage("en")}
        aria-pressed={lang === "en"}
        title="India · English"
        className={cn(
          "flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 text-center transition-colors cursor-pointer sm:flex-row sm:gap-1.5 sm:text-left",
          lang === "en"
            ? darkSurface
              ? "bg-amber-gold text-espresso shadow-sm"
              : "bg-espresso text-ivory shadow-sm"
            : darkSurface
            ? "text-ivory/75 hover:text-ivory"
            : "text-muted-foreground hover:bg-card hover:text-foreground"
        )}
      >
        <IndiaFlagSvg className="h-3.5 w-5" />
        <span className="flex flex-col leading-none">
          <span className="text-[10px] font-semibold">EN</span>
          <span
            className={cn(
              "mt-0.5 hidden text-[8.5px] sm:inline",
              lang === "en" ? "opacity-85" : "opacity-70"
            )}
          >
            English
          </span>
        </span>
      </button>

      <button
        type="button"
        onClick={() => setLanguage("tl")}
        aria-pressed={lang === "tl"}
        title="Pilipinas · Filipino (Tagalog)"
        className={cn(
          "flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 text-center transition-colors cursor-pointer sm:flex-row sm:gap-1.5 sm:text-left",
          lang === "tl"
            ? darkSurface
              ? "bg-amber-gold text-espresso shadow-sm"
              : "bg-espresso text-ivory shadow-sm"
            : darkSurface
            ? "text-ivory/75 hover:text-ivory"
            : "text-muted-foreground hover:bg-card hover:text-foreground"
        )}
      >
        <PhilippinesFlagSvg className="h-3.5 w-5" />
        <span className="flex flex-col leading-none">
          <span className="text-[10px] font-semibold">TL</span>
          <span
            className={cn(
              "mt-0.5 hidden text-[8.5px] sm:inline",
              lang === "tl" ? "opacity-85" : "opacity-70"
            )}
          >
            Filipino
          </span>
        </span>
      </button>
    </div>
  );
}
