"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { BarChart3, Flame, Play, Sparkles, Trophy } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile } from "@/components/avatar-context";
import { computeStatsDashboard } from "@/lib/game-stats";
import type { GameHistoryRow } from "@/lib/types";
import { formatRelativeAge } from "@/lib/geo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PlaySubnav } from "./play-subnav";
import { cn } from "@/lib/utils";

const StatsCharts = dynamic(() => import("./stats-charts"), {
  ssr: false,
  loading: () => (
    <div className="grid gap-4 lg:grid-cols-2" aria-hidden="true">
      <Card className="h-[310px] animate-pulse bg-card/70 p-5" />
      <Card className="h-[310px] animate-pulse bg-card/70 p-5" />
      <Card className="h-[330px] animate-pulse bg-card/70 p-5" />
      <Card className="h-[330px] animate-pulse bg-card/70 p-5" />
    </div>
  ),
});

type RangeOption = 7 | 30 | 90 | "all";

const RANGES: Array<{ value: RangeOption; label: string }> = [
  { value: 7, label: "7D" },
  { value: 30, label: "30D" },
  { value: 90, label: "90D" },
  { value: "all", label: "All" },
];

export function StatsDashboardView({ rows }: { rows: GameHistoryRow[] }) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const profile = useCoupleProfile();
  const [range, setRange] = useState<RangeOption>(30);

  const stats = useMemo(() => computeStatsDashboard(rows, range), [rows, range]);

  return (
    <div className="pane-scroll page-scroll-pad h-full min-h-0 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-7xl space-y-5">
        <PlaySubnav />

        {/* Header + Timeframe Switcher */}
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-gold">
              <BarChart3 className="h-3.5 w-3.5" />
              {isId ? "Data Asli Berdua" : "Real Couple Analytics"}
            </p>
            <h1 className="mt-0.5 font-serif text-2xl font-bold text-foreground sm:text-3xl">
              {isId ? "Statistik & Grafik Game 📊" : "Gaming Stats & Graphs 📊"}
            </h1>
          </div>

          <div className="inline-flex rounded-full border border-border bg-paper-cream p-1">
            {RANGES.map((r) => (
              <button
                key={String(r.value)}
                type="button"
                onClick={() => setRange(r.value)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold cursor-pointer",
                  range === r.value
                    ? "bg-ink-fixed text-cream-fixed"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </header>

        {/* Top KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card className="p-4">
            <p className="text-[11px] font-semibold text-muted-foreground">
              {isId ? "Total Ronde" : "Rounds Played"}
            </p>
            <p className="mt-1 font-serif text-3xl font-bold text-foreground tabular-nums">
              {stats.totalRounds}
            </p>
          </Card>

          <Card className="p-4">
            <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
              <Flame className="h-3.5 w-3.5 text-amber-gold" />
              {isId ? "Streak Harian" : "Current Streak"}
            </p>
            <p className="mt-1 font-serif text-3xl font-bold text-foreground tabular-nums">
              {stats.currentStreak}d
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                (best {stats.longestStreak}d)
              </span>
            </p>
          </Card>

          <Card className="p-4">
            <p className="text-[11px] font-semibold text-muted-foreground">
              {isId ? "Tingkat Selesai" : "Completion Rate"}
            </p>
            <p className="mt-1 font-serif text-3xl font-bold text-foreground tabular-nums">
              {stats.completionRate}%
            </p>
            <Progress value={stats.completionRate} className="mt-2 h-1.5" />
          </Card>

          <Card className="p-4">
            <p className="text-[11px] font-semibold text-muted-foreground">
              {isId ? "Kategori Favorit" : "Favorite Category"}
            </p>
            <p className="mt-1 font-serif text-2xl font-bold capitalize text-foreground">
              {stats.favoriteCategory
                ? stats.favoriteCategory.replace("_", " ")
                : "—"}
            </p>
          </Card>
        </div>

        {/* Empty State (Zero Fake Data!) */}
        {stats.totalRounds === 0 ? (
          <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <span className="text-5xl">📈</span>
            <h2 className="font-serif text-xl font-bold text-foreground">
              {isId
                ? "Belum ada data di rentang waktu ini"
                : "No matches recorded in this timeframe yet"}
            </h2>
            <p className="max-w-md text-sm text-muted-foreground">
              {isId
                ? "Kami tidak menampilkan angka palsu. Mainkan 1 game untuk langsung melihat grafik asli kalian berdua!"
                : "We never show fake analytics. Finish any game round together to unlock your live graphs!"}
            </p>
            <Button asChild className="mt-1">
              <Link href="/play/explore">
                <Play className="h-4 w-4 fill-current" />
                {isId ? "Mulai Main Sekarang" : "Play a Game Now"}
              </Link>
            </Button>
          </Card>
        ) : (
          <StatsCharts
            stats={stats}
            isId={isId}
            husbandName={profile.husbandName}
            wifeName={profile.wifeName}
          />
        )}

        {/* Achievement Progress */}
        <section className="space-y-3">
          <h2 className="inline-flex items-center gap-2 font-serif text-xl font-bold text-foreground">
            <Trophy className="h-5 w-5 text-amber-gold" />
            {isId ? "Progres Pencapaian" : "Achievement Progress"}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {stats.achievements.map((a) => (
              <Card
                key={a.key}
                className={cn(
                  "space-y-2 p-4",
                  a.unlocked && "border-amber-gold/70 bg-amber-gold/10"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{a.icon}</span>
                  {a.unlocked ? (
                    <Badge variant="online">
                      <Sparkles className="h-2.5 w-2.5" />
                      {isId ? "Terbuka" : "Unlocked"}
                    </Badge>
                  ) : (
                    <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                      {a.current}/{a.target}
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-foreground">
                  {isId ? a.titleId : a.titleEn}
                </p>
                <Progress value={Math.round((a.current / a.target) * 100)} className="h-1.5" />
              </Card>
            ))}
          </div>
        </section>

        {/* Recent History */}
        {stats.recentMatches.length > 0 && (
          <Card className="p-4 sm:p-5 space-y-3">
            <h2 className="font-serif text-lg font-bold text-foreground">
              {isId ? "Riwayat Ronde Terbaru" : "Recent Match History"}
            </h2>
            <div className="space-y-2">
              {stats.recentMatches.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-paper px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">
                      {m.playerKey === "ririn"
                        ? `💛 ${profile.wifeName}`
                        : `🤍 ${profile.husbandName}`}{" "}
                      · {m.gameTitle}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {m.promptText}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={m.outcome === "done" ? "online" : "secondary"}>
                      {m.outcome}
                    </Badge>
                    <span className="text-[10.5px] text-muted-foreground">
                      {formatRelativeAge(m.createdAt, lang)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
