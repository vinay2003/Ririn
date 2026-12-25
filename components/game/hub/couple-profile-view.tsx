"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { BarChart3, CalendarCheck, Flame, Sparkles, Trophy } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useAvatars, useCoupleProfile } from "@/components/avatar-context";
import { useStickers } from "@/components/sticker-context";
import { getDaysTogetherInfo } from "@/lib/couple-config";
import { computeStatsDashboard } from "@/lib/game-stats";
import type { GameHistoryRow } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PlaySubnav } from "./play-subnav";

export function CoupleProfileView({ rows }: { rows: GameHistoryRow[] }) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const avatars = useAvatars();
  const profile = useCoupleProfile();
  const { stickers, openMaker } = useStickers();

  const stats = useMemo(() => computeStatsDashboard(rows, "all"), [rows]);
  const daysInfo = useMemo(
    () =>
      getDaysTogetherInfo(
        new Date(),
        profile.anniversaryIso,
        profile.displayDate
      ),
    [profile.anniversaryIso, profile.displayDate]
  );
  const unlockedCount = stats.achievements.filter((a) => a.unlocked).length;

  return (
    <div className="pane-scroll page-scroll-pad h-full min-h-0 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-5xl space-y-5">
        <PlaySubnav />

        {/* Couple Hero Card */}
        <section className="rounded-[2rem] border border-amber-gold/45 bg-gradient-to-br from-paper-cream via-card to-cat-romantic/15 p-6 text-center paper-shadow sm:p-8">
          <div className="flex items-center justify-center -space-x-3">
            {avatars.vinay ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={avatars.vinay}
                alt={profile.husbandName}
                className="h-20 w-20 rounded-full border-4 border-paper object-cover object-top shadow-md"
              />
            ) : (
              <span className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-paper bg-card font-serif text-2xl font-bold shadow-md">
                {profile.husbandName[0]}
              </span>
            )}
            {avatars.ririn ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={avatars.ririn}
                alt={profile.wifeName}
                className="h-20 w-20 rounded-full border-4 border-amber-gold object-cover object-top shadow-md"
              />
            ) : (
              <span className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-amber-gold bg-card font-serif text-2xl font-bold shadow-md">
                {profile.wifeName[0]}
              </span>
            )}
          </div>

          <h1 className="mt-4 font-serif text-3xl font-bold text-foreground">
            {profile.husbandName} &amp; {profile.wifeName}{" "}
            {profile.hobbyEmoji ?? "💛"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isId ? daysInfo.labelId : daysInfo.labelEn} · {profile.displayDate}
          </p>

          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Badge variant="default">
              <Flame className="h-3 w-3" />
              {stats.currentStreak}d {isId ? "Streak" : "Streak"}
            </Badge>
            <Badge variant="romantic">
              <Trophy className="h-3 w-3" />
              {unlockedCount}/{stats.achievements.length} {isId ? "Lencana" : "Badges"}
            </Badge>
            <Badge variant="fun">
              <Sparkles className="h-3 w-3" />
              {stickers.length} {isId ? "Stiker Kustom" : "Stickers"}
            </Badge>
          </div>
        </section>

        {/* Real Stat Highlights */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card className="p-4 text-center">
            <p className="font-serif text-3xl font-bold text-foreground tabular-nums">
              {stats.totalRounds}
            </p>
            <p className="text-[11px] font-medium text-muted-foreground">
              {isId ? "Total Ronde" : "Total Rounds"}
            </p>
          </Card>
          <Card className="p-4 text-center">
            <p className="font-serif text-3xl font-bold text-foreground tabular-nums">
              {stats.longestStreak}d
            </p>
            <p className="text-[11px] font-medium text-muted-foreground">
              {isId ? "Streak Terpanjang" : "Longest Streak"}
            </p>
          </Card>
          <Card className="p-4 text-center">
            <p className="font-serif text-3xl font-bold text-foreground tabular-nums">
              {stats.completionRate}%
            </p>
            <p className="text-[11px] font-medium text-muted-foreground">
              {isId ? "Tingkat Selesai" : "Completion"}
            </p>
          </Card>
          <Card className="p-4 text-center">
            <p className="font-serif text-2xl font-bold capitalize text-foreground">
              {stats.favoriteCategory ? stats.favoriteCategory.replace("_", " ") : "—"}
            </p>
            <p className="text-[11px] font-medium text-muted-foreground">
              {isId ? "Favorit" : "Top Category"}
            </p>
          </Card>
        </div>

        {/* Achievement Snapshot */}
        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 font-serif text-lg font-bold text-foreground">
              <Trophy className="h-5 w-5 text-amber-gold" />
              {isId ? "Progres Lencana" : "Achievement Snapshot"}
            </h2>
            <Link
              href="/play/achievements"
              className="text-xs font-semibold text-amber-gold hover:underline"
            >
              {isId ? "Lihat semua →" : "View all →"}
            </Link>
          </div>
          <Progress
            value={Math.round((unlockedCount / Math.max(1, stats.achievements.length)) * 100)}
          />
          <div className="flex flex-wrap gap-2 pt-1">
            {stats.achievements.map((a) => (
              <span
                key={a.key}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  a.unlocked
                    ? "border-amber-gold/60 bg-amber-gold/18 text-foreground"
                    : "border-border bg-paper text-muted-foreground opacity-70"
                }`}
              >
                <span>{a.icon}</span>
                <span>{isId ? a.titleId : a.titleEn}</span>
              </span>
            ))}
          </div>
        </Card>

        {/* Quick Actions */}
        <div className="grid gap-2.5 sm:grid-cols-3">
          <Button asChild variant="outline" size="lg">
            <Link href="/play/daily">
              <CalendarCheck className="h-4 w-4 text-amber-gold" />
              {isId ? "Tantangan Harian" : "Daily Challenge"}
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/play/stats">
              <BarChart3 className="h-4 w-4 text-amber-gold" />
              {isId ? "Grafik Statistik" : "Stats & Graphs"}
            </Link>
          </Button>
          <Button type="button" variant="soft" size="lg" onClick={() => openMaker("photo")}>
            <Sparkles className="h-4 w-4 text-amber-gold" />
            {isId ? "Studio Stiker" : "Sticker Studio"}
          </Button>
        </div>
      </div>
    </div>
  );
}
