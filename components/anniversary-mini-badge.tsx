"use client";

import React from "react";
import { Heart } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile } from "@/components/avatar-context";
import { getMilestoneCountdown } from "@/lib/couple-config";

export function AnniversaryMiniBadge() {
  const { lang } = useLanguage();
  const profile = useCoupleProfile();
  const info = getMilestoneCountdown(new Date(), profile.anniversaryIso);
  const label = info.isUpcomingWedding
    ? lang === "id"
      ? `${info.daysFromAnniversary}h menuju ${profile.displayDate}`
      : lang === "tl"
      ? `${info.daysFromAnniversary}d bago ang ${profile.displayDate}`
      : `${info.daysFromAnniversary}d to ${profile.displayDate}`
    : lang === "id"
    ? `Hari ${info.daysFromAnniversary} · ${info.daysUntilNextMonthly}h ke bulanan`
    : lang === "tl"
    ? `Araw ${info.daysFromAnniversary} · ${info.daysUntilNextMonthly}d sa buwanan`
    : `Day ${info.daysFromAnniversary} · ${info.daysUntilNextMonthly}d to monthly`;

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/35 bg-primary/10 px-3 py-1.5 text-[11px] font-medium text-foreground">
      <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
        <Heart className="h-3 w-3 shrink-0 fill-primary text-primary" />
        <span className="truncate tabular-nums">{label}</span>
      </span>
      <span className="shrink-0 rounded-full bg-paper/90 px-1.5 py-0.5 text-[9.5px] font-semibold text-primary tabular-nums">
        {info.yearProgressPct}%
      </span>
    </div>
  );
}
