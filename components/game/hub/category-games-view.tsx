"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import {
  getCategoryMeta,
  type GameCatalogItem,
  type GameCategorySlug,
} from "@/lib/game-catalog";
import { Badge } from "@/components/ui/badge";
import { GameCard } from "@/components/game/game-card";
import { GamePreviewDialog } from "@/components/game/game-preview-dialog";
import { PlaySubnav } from "./play-subnav";

export function CategoryGamesView({
  slug,
  games,
}: {
  slug: GameCategorySlug;
  games: GameCatalogItem[];
}) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const cat = getCategoryMeta(slug)!;
  const [previewGame, setPreviewGame] = useState<GameCatalogItem | null>(null);

  return (
    <div className="pane-scroll page-scroll-pad h-full min-h-0 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-7xl space-y-5">
        <PlaySubnav />

        <section
          className={`rounded-[2rem] border border-border bg-gradient-to-br p-5 paper-shadow sm:p-7 ${cat.gradientLight}`}
        >
          <Link
            href="/play"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isId ? "Kembali ke Hub Game" : "Back to Games Hub"}
          </Link>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-4xl">{cat.emoji}</span>
                <h1 className="font-serif text-3xl font-bold text-foreground">
                  {isId ? cat.titleId : cat.titleEn}
                </h1>
              </div>
              <p className="text-sm text-muted-foreground">
                {isId ? cat.subtitleId : cat.subtitleEn}
              </p>
            </div>
            <Badge variant={cat.badgeVariant}>
              {games.length} {isId ? "game" : "games"}
            </Badge>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {games.map((game) => (
            <GameCard key={game.slug} game={game} onPreview={setPreviewGame} />
          ))}
        </div>
      </div>

      <GamePreviewDialog game={previewGame} onClose={() => setPreviewGame(null)} />
    </div>
  );
}
