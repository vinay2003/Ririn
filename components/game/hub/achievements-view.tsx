"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Lock, Play, Sparkles, Trophy } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { computeStatsDashboard } from "@/lib/game-stats";
import type { GameHistoryRow } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PlaySubnav } from "./play-subnav";
import { cn } from "@/lib/utils";

export function AchievementsView({ rows }: { rows: GameHistoryRow[] }) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const stats = useMemo(() => computeStatsDashboard(rows, "all"), [rows]);
  const unlockedCount = stats.achievements.filter((a) => a.unlocked).length;
  const pct = Math.round(
    (unlockedCount / Math.max(1, stats.achievements.length)) * 100
  );

  return (
    <div className="pane-scroll page-scroll-pad h-full min-h-0 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-5xl space-y-5">
        <PlaySubnav />

        <header className="rounded-[2rem] border border-amber-gold/45 bg-gradient-to-br from-paper-cream via-card to-paper p-6 paper-shadow">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-gold">
                <Trophy className="h-3.5 w-3.5" />
                {isId ? "Pencapaian Berdua" : "Couple Achievements"}
              </p>
              <h1 className="mt-1 font-serif text-3xl font-bold text-foreground">
                {unlockedCount} / {stats.achievements.length}{" "}
                {isId ? "Terbuka 🏆" : "Unlocked 🏆"}
              </h1>
            </div>
            <Button asChild size="sm">
              <Link href="/play/explore">
                <Play className="h-3.5 w-3.5 fill-current" />
                {isId ? "Main Sekarang" : "Play Now"}
              </Link>
            </Button>
          </div>
          <Progress value={pct} className="mt-4" />
        </header>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {stats.achievements.map((a) => (
            <Card
              key={a.key}
              className={cn(
                "flex flex-col justify-between gap-3 p-5 transition-all",
                a.unlocked
                  ? "border-amber-gold/70 bg-gradient-to-br from-amber-gold/15 via-card to-paper"
                  : "opacity-85"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-4xl">{a.icon}</span>
                {a.unlocked ? (
                  <Badge variant="online">
                    <Sparkles className="h-3 w-3" />
                    {isId ? "Terbuka" : "Unlocked"}
                  </Badge>
                ) : (
                  <Badge variant="secondary">
                    <Lock className="h-3 w-3" />
                    {a.current}/{a.target}
                  </Badge>
                )}
              </div>

              <div className="space-y-1">
                <h2 className="font-serif text-lg font-bold text-foreground">
                  {isId ? a.titleId : a.titleEn}
                </h2>
                <Progress
                  value={Math.round((a.current / Math.max(1, a.target)) * 100)}
                  className="h-2"
                />
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
