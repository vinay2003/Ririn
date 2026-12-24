"use client";

import React from "react";
import Link from "next/link";
import { Clock, Lock, Play, Users, Wifi } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { getCategoryMeta, type GameCatalogItem } from "@/lib/game-catalog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface GameCardProps {
  game: GameCatalogItem;
  onPreview: (game: GameCatalogItem) => void;
}

export function GameCard({ game, onPreview }: GameCardProps) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const cat = getCategoryMeta(game.category);
  const isPlayable = game.status === "playable" && Boolean(game.href);

  const inner = (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-3xl border bg-card text-card-foreground transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg",
        isPlayable ? "border-amber-gold/65 ring-1 ring-amber-gold/25" : "border-border"
      )}
    >
      {/* Dynamic Category Cover Artwork */}
      <div
        className={cn(
          "relative flex h-28 items-center justify-between overflow-hidden bg-gradient-to-br px-5",
          cat?.gradientLight ?? "from-paper-cream to-card"
        )}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-5 -top-5 h-24 w-24 rounded-full opacity-20 blur-xl"
          style={{ backgroundColor: cat?.accentHex ?? "#c88f2e" }}
        />

        <span
          aria-hidden="true"
          className="relative text-5xl drop-shadow-sm transition-transform duration-300 group-hover:scale-110"
        >
          {game.emoji}
        </span>

        <div className="relative flex flex-col items-end gap-1.5">
          <span className="rounded-full bg-ink-fixed/85 px-2 py-0.5 text-[10px] font-bold text-cream-fixed tabular-nums">
            #{String(game.number).padStart(2, "0")}
          </span>
          {isPlayable ? (
            <Badge variant="online">
              <Play className="h-2.5 w-2.5 fill-current" />
              {isId ? "Siap Main" : "Play Live"}
            </Badge>
          ) : (
            <Badge variant="secondary">
              <Lock className="h-2.5 w-2.5" />
              {game.plannedPhase ?? "Soon"}
            </Badge>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            {cat && (
              <Badge variant={cat.badgeVariant}>
                {cat.emoji} {isId ? cat.titleId : cat.titleEn}
              </Badge>
            )}
          </div>
          <h3 className="font-serif text-lg font-bold leading-snug text-foreground">
            {isId ? game.titleId : game.titleEn}
          </h3>
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {isId ? game.taglineId : game.taglineEn}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-[10.5px] font-medium text-muted-foreground">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3 text-amber-gold" />
              {game.minPlayers === game.maxPlayers
                ? `${game.minPlayers}P`
                : `${game.minPlayers}–${game.maxPlayers}P`}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3 text-amber-gold" />
              ~{game.avgMinutes}m
            </span>
            {game.supportsOnline && (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                <Wifi className="h-3 w-3" />
                Live
              </span>
            )}
          </div>

          <span
            className={cn(
              "font-semibold",
              isPlayable ? "text-amber-gold" : "text-muted-foreground"
            )}
          >
            {isPlayable
              ? isId
                ? "Main →"
                : "Play →"
              : isId
              ? "Aturan →"
              : "Rules →"}
          </span>
        </div>
      </div>
    </article>
  );

  if (isPlayable && game.href) {
    return (
      <Link href={game.href} className="block h-full focus-visible:outline-none">
        {inner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onPreview(game)}
      className="block h-full w-full text-left cursor-pointer focus-visible:outline-none"
    >
      {inner}
    </button>
  );
}
