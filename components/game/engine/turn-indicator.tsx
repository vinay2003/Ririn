"use client";

import React from "react";
import { useLanguage } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

export function TurnIndicator({
  activeKey,
  isMyTurn,
  name,
  avatar,
  labelOverride,
}: {
  activeKey: "vinay" | "ririn";
  isMyTurn: boolean;
  name: string;
  avatar?: string;
  labelOverride?: string;
}) {
  const { lang } = useLanguage();
  const isId = lang === "id";

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition-all",
        isMyTurn
          ? "border-amber-gold bg-amber-gold/20 text-foreground ring-2 ring-amber-gold/25"
          : "border-border bg-paper-cream text-muted-foreground"
      )}
    >
      {avatar ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={avatar}
          alt={name}
          className={cn(
            "h-5 w-5 rounded-full border object-cover object-top",
            activeKey === "ririn" ? "border-amber-gold" : "border-ink-fixed"
          )}
        />
      ) : (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-card text-[10px] font-bold">
          {name[0]}
        </span>
      )}
      <span>
        {labelOverride ??
          (isMyTurn
            ? isId
              ? `Giliran Kamu (${name})`
              : `Your Turn (${name})`
            : isId
            ? `Giliran ${name}...`
            : `${name}'s Turn...`)}
      </span>
    </div>
  );
}
