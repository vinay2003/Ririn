"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Compass, Gamepad2, Play, Sparkles, Wifi } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/i18n/context";
import { useCurrentPerson } from "@/components/avatar-context";
import {
  GAME_CATALOG,
  GAME_CATEGORIES,
  type GameCatalogItem,
} from "@/lib/game-catalog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { GameCard } from "@/components/game/game-card";
import { GamePreviewDialog } from "@/components/game/game-preview-dialog";
import { PlaySubnav } from "./play-subnav";

interface RealGameStats {
  totalCompleted: number;
  vinayCompleted: number;
  ririnCompleted: number;
}

export function GamingHubView({ stats }: { stats: RealGameStats }) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const partnerKey = currentPerson === "vinay" ? "ririn" : "vinay";
  const partnerName = partnerKey === "ririn" ? "Ririn" : "Vinay";

  const [partnerOnline, setPartnerOnline] = useState(false);
  const [previewGame, setPreviewGame] = useState<GameCatalogItem | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel("untuk-ririn-play-room", {
      config: { presence: { key: currentPerson } },
    });
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        setPartnerOnline(Boolean(state[partnerKey]?.length));
      })
      .subscribe(async (st) => {
        if (st === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });
    return () => {
      void channel.unsubscribe();
    };
  }, [currentPerson, partnerKey]);

  const coreCount = 24;
  const playableCount = GAME_CATALOG.filter((g) => g.status === "playable").length;
  const progressPct = Math.round((playableCount / coreCount) * 100);
  const featured = GAME_CATALOG.slice(0, 8);

  return (
    <div className="pane-scroll h-full min-h-0 overflow-y-auto px-3 py-4 pb-28 sm:px-6 sm:py-5 lg:pb-20">
      <div className="mx-auto max-w-7xl space-y-5">
        {/* Top Sub-Navigation */}
        <PlaySubnav />

        {/* Lounge Hero: Featured Live Game */}
        <section className="relative overflow-hidden rounded-[2rem] border border-amber-gold/45 bg-gradient-to-br from-paper-cream via-card to-cat-romantic/15 p-5 paper-shadow sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-amber-gold/15 blur-3xl"
          />

          <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-center">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default">
                  <Gamepad2 className="h-3 w-3" />
                  {isId ? "Ruang Game Berdua" : "Couple Games Lounge"}
                </Badge>
                <Badge variant={partnerOnline ? "online" : "waiting"}>
                  <Wifi className="h-3 w-3" />
                  {partnerOnline
                    ? isId
                      ? `${partnerName} Online 💛`
                      : `${partnerName} is Online 💛`
                    : isId
                    ? `Menunggu ${partnerName}`
                    : `Waiting for ${partnerName}`}
                </Badge>
              </div>

              <h1 className="font-serif text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">
                {isId
                  ? "Main Bareng, Ketawa & Makin Dekat 💛"
                  : "Play Together, Laugh & Stay Close 💛"}
              </h1>

              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {isId
                  ? "Katalog 24+ game romantis, seru, kompetitif & kencan malam untuk kalian berdua. Truth or Dare Dish sudah live dan siap dimainkan sekarang!"
                  : "Your 24+ game hub across Romantic, Fun, Competitive & Date Night. Truth or Dare Dish is live right now with synced spinning turns!"}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Button asChild size="lg">
                  <Link href="/play/truth-or-dare">
                    <Play className="h-4 w-4 fill-current" />
                    {isId ? "Main Truth or Dare Live" : "Play Truth or Dare Live"}
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/play/explore">
                    <Compass className="h-4 w-4" />
                    {isId ? "Jelajah Semua Game" : "Explore All Games"}
                  </Link>
                </Button>
              </div>
            </div>

            {/* Real-Data Couple Score Card (Zero Fake Analytics!) */}
            <Card elevated className="space-y-3 p-4 sm:p-5">
              <p className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-amber-gold">
                <Sparkles className="h-3.5 w-3.5" />
                {isId ? "Catatan Asli Berdua" : "Our Real Match Stats"}
              </p>

              {stats.totalCompleted === 0 ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {isId
                    ? "Belum ada ronde tersimpan. Yuk mainkan ronde pertama Truth or Dare Dish!"
                    : "No saved rounds yet. Play your first Truth or Dare Dish round to start tracking real stats!"}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-2xl border border-border bg-paper/80 p-2.5">
                    <p className="font-serif text-xl font-bold text-foreground tabular-nums">
                      {stats.totalCompleted}
                    </p>
                    <p className="text-[10px] font-medium text-muted-foreground">
                      {isId ? "Ronde" : "Rounds"}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border bg-paper/80 p-2.5">
                    <p className="font-serif text-xl font-bold text-foreground tabular-nums">
                      {stats.vinayCompleted}
                    </p>
                    <p className="text-[10px] font-medium text-muted-foreground">
                      🤍 Vinay
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border bg-paper/80 p-2.5">
                    <p className="font-serif text-xl font-bold text-foreground tabular-nums">
                      {stats.ririnCompleted}
                    </p>
                    <p className="text-[10px] font-medium text-muted-foreground">
                      💛 Ririn
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-1.5 border-t border-border/70 pt-3">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-muted-foreground">
                    {isId ? "Progres Platform" : "Platform Rollout"}
                  </span>
                  <span className="text-foreground tabular-nums">
                    {playableCount} / {coreCount} live
                  </span>
                </div>
                <Progress value={progressPct} />
              </div>
            </Card>
          </div>
        </section>

        {/* 4 Category Shelves */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-bold text-foreground sm:text-2xl">
              {isId ? "Kategori Game" : "Browse by Category"}
            </h2>
            <Link
              href="/play/explore"
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-gold hover:underline"
            >
              {isId ? "Lihat semua" : "View all"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {GAME_CATEGORIES.map((cat) => {
              const count = GAME_CATALOG.filter((g) => g.category === cat.slug).length;
              return (
                <Link
                  key={cat.slug}
                  href={`/play/categories/${cat.slug}`}
                  className="group block focus-visible:outline-none"
                >
                  <div
                    className={`flex h-full flex-col justify-between gap-3 rounded-3xl border border-border bg-gradient-to-br p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-gold/60 hover:shadow-md ${cat.gradientLight}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-3xl transition-transform duration-300 group-hover:scale-110">
                        {cat.emoji}
                      </span>
                      <Badge variant={cat.badgeVariant}>
                        {count} {isId ? "game" : "games"}
                      </Badge>
                    </div>
                    <div>
                      <h3 className="font-serif text-lg font-bold text-foreground">
                        {isId ? cat.titleId : cat.titleEn}
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {isId ? cat.subtitleId : cat.subtitleEn}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* First Wave Spotlight Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-bold text-foreground sm:text-2xl">
                {isId ? "Pilihan Utama (Gelombang 1)" : "Featured & Wave 1 Games"}
              </h2>
              <p className="text-xs text-muted-foreground">
                {isId
                  ? "Ketuk game untuk main live atau lihat aturan & preview."
                  : "Tap Truth or Dare to play live, or preview upcoming games' rules."}
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/play/explore">
                {isId ? "Jelajah 26" : "Explore 26"}
              </Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((game) => (
              <GameCard key={game.slug} game={game} onPreview={setPreviewGame} />
            ))}
          </div>
        </section>
      </div>

      <GamePreviewDialog game={previewGame} onClose={() => setPreviewGame(null)} />
    </div>
  );
}
