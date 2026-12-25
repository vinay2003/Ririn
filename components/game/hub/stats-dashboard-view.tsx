"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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

  const tooltipStyle = {
    backgroundColor: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: "14px",
    fontSize: "12px",
    color: "var(--foreground)",
  };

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
          <>
            {/* Row 1: Line Over Time + Cumulative Activity Area */}
            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="p-4 sm:p-5">
                <h2 className="mb-3 font-serif text-lg font-bold text-foreground">
                  {isId ? "Ronde per Hari" : "Games Played Over Time"}
                </h2>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.overTime}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line
                        type="monotone"
                        dataKey="count"
                        stroke="#c88f2e"
                        strokeWidth={3}
                        dot={{ r: 4, fill: "#c88f2e" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-4 sm:p-5">
                <h2 className="mb-3 font-serif text-lg font-bold text-foreground">
                  {isId ? "Tren Aktivitas Kumulatif" : "Cumulative Activity Trend"}
                </h2>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={stats.overTime}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Area
                        type="monotone"
                        dataKey="cumulative"
                        stroke="#c26d7a"
                        fill="#c26d7a"
                        fillOpacity={0.22}
                        strokeWidth={2.5}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>

            {/* Row 2: Most Played Bar + Category Donut */}
            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="p-4 sm:p-5">
                <h2 className="mb-3 font-serif text-lg font-bold text-foreground">
                  {isId ? "Game Paling Sering Dimainkan" : "Most Played Games"}
                </h2>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.mostPlayed} layout="vertical" margin={{ left: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                      <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="value" fill="#635699" radius={[0, 8, 8, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-4 sm:p-5">
                <h2 className="mb-3 font-serif text-lg font-bold text-foreground">
                  {isId ? "Distribusi Kategori" : "Category Distribution"}
                </h2>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.categoryDist}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={56}
                        outerRadius={92}
                        paddingAngle={3}
                      >
                        {stats.categoryDist.map((entry) => (
                          <Cell key={entry.name} fill={entry.color ?? "#c88f2e"} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap justify-center gap-3 text-xs">
                  {stats.categoryDist.map((c) => (
                    <span key={c.name} className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: c.color }}
                      />
                      {c.name} ({c.value})
                    </span>
                  ))}
                </div>
              </Card>
            </div>

            {/* Row 3: Weekly Activity + Player Comparison + Truth/Dare Split */}
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="p-4 sm:p-5">
                <h2 className="mb-3 font-serif text-base font-bold text-foreground">
                  {isId ? "Aktivitas per Hari" : "Weekly Activity"}
                </h2>
                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.weekdayActivity}>
                      <XAxis dataKey="day" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" fill="#4d7d60" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-4 sm:p-5">
                <h2 className="mb-3 font-serif text-base font-bold text-foreground">
                  {isId
                    ? `${profile.husbandName} vs ${profile.wifeName}`
                    : `${profile.husbandName} vs ${profile.wifeName}`}
                </h2>
                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.playerCompare}>
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="done" name="Completed" fill="#c88f2e" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="skipped" name="Skipped" fill="#b8a596" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-4 sm:p-5">
                <h2 className="mb-3 font-serif text-base font-bold text-foreground">
                  {isId ? "Truth vs Dare" : "Truth vs Dare Balance"}
                </h2>
                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.kindDist}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={40}
                        outerRadius={70}
                      >
                        {stats.kindDist.map((entry) => (
                          <Cell key={entry.name} fill={entry.color ?? "#c88f2e"} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </>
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
                      {m.playerKey === "ririn" ? "💛 Ririn" : "🤍 Vinay"} · {m.gameTitle}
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
