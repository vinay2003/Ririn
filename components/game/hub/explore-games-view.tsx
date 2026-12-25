"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import {
  GAME_CATEGORIES,
  filterGameCatalog,
  type GameAvailability,
  type GameCatalogItem,
  type GameCategorySlug,
  type GameModeFilter,
} from "@/lib/game-catalog";
import { Button } from "@/components/ui/button";
import { GameCard } from "@/components/game/game-card";
import { GamePreviewDialog } from "@/components/game/game-preview-dialog";
import { PlaySubnav } from "./play-subnav";
import { cn } from "@/lib/utils";

export function ExploreGamesView() {
  const { lang } = useLanguage();
  const isId = lang === "id";

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | GameCategorySlug>("all");
  const [mode, setMode] = useState<GameModeFilter>("all");
  const [status, setStatus] = useState<"all" | GameAvailability>("all");
  const [sort, setSort] = useState<"number" | "shortest">("number");
  const [previewGame, setPreviewGame] = useState<GameCatalogItem | null>(null);

  const filtered = useMemo(
    () => filterGameCatalog({ query, category, mode, status, sort }),
    [category, mode, query, sort, status]
  );

  const hasFilters =
    Boolean(query.trim()) ||
    category !== "all" ||
    mode !== "all" ||
    status !== "all" ||
    sort !== "number";

  const resetAll = () => {
    setQuery("");
    setCategory("all");
    setMode("all");
    setStatus("all");
    setSort("number");
  };

  return (
    <div className="pane-scroll page-scroll-pad h-full min-h-0 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-7xl space-y-5">
        <PlaySubnav />

        {/* Header */}
        <header className="space-y-1">
          <h1 className="font-serif text-2xl font-bold text-foreground sm:text-3xl">
            {isId ? "Jelajah Semua Game 🎮" : "Explore All Games 🎮"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isId
              ? `Menampilkan ${filtered.length} game untuk pasangan`
              : `Showing ${filtered.length} curated couple games`}
          </p>
        </header>

        {/* Search & Filter Toolbar */}
        <div className="space-y-3 rounded-3xl border border-border bg-card/90 p-3.5 sm:p-4">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isId ? "Cari game (mis. memory, quiz, draw)..." : "Search games (e.g. memory, quiz, draw)..."
                }
                className="min-h-[42px] w-full rounded-full border border-input bg-paper pl-10 pr-4 text-[16px] text-foreground placeholder:text-muted-foreground focus:border-amber-gold focus:outline-none sm:text-sm"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as "number" | "shortest")}
                aria-label="Sort games"
                className="min-h-[42px] rounded-full border border-input bg-paper px-3.5 text-[16px] font-semibold text-foreground sm:text-xs"
              >
                <option value="number">{isId ? "Urutan Katalog" : "Catalog Order"}</option>
                <option value="shortest">{isId ? "Tercepat Dulu" : "Shortest First"}</option>
              </select>

              {hasFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetAll}
                  className="min-h-[42px]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {isId ? "Reset" : "Reset"}
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", ...GAME_CATEGORIES.map((c) => c.slug)] as const).map((slug) => {
              const cat = GAME_CATEGORIES.find((c) => c.slug === slug);
              const active = category === slug;
              return (
                <button
                  key={slug}
                  type="button"
                  onClick={() => setCategory(slug)}
                  className={cn(
                    "min-h-[32px] rounded-full border px-3 text-[11px] font-semibold transition-colors cursor-pointer",
                    active
                      ? "border-amber-gold bg-amber-gold/20 text-foreground"
                      : "border-border bg-paper text-muted-foreground hover:text-foreground"
                  )}
                >
                  {slug === "all"
                    ? isId
                      ? "Semua"
                      : "All"
                    : `${cat?.emoji} ${isId ? cat?.titleId : cat?.titleEn}`}
                </button>
              );
            })}

            <span className="mx-1 hidden h-4 w-px bg-border sm:inline-block" />

            {(["all", "solo", "local", "online"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  "min-h-[32px] rounded-full border px-2.5 text-[11px] font-medium capitalize transition-colors cursor-pointer",
                  mode === m
                    ? "border-ink-fixed bg-ink-fixed text-cream-fixed"
                    : "border-border bg-paper text-muted-foreground hover:text-foreground"
                )}
              >
                {m === "all" ? (isId ? "Semua Mode" : "Any Mode") : m}
              </button>
            ))}

            <button
              type="button"
              onClick={() =>
                setStatus((s) => (s === "playable" ? "all" : "playable"))
              }
              className={cn(
                "min-h-[32px] rounded-full border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer",
                status === "playable"
                  ? "border-status-online bg-status-online/20 text-emerald-700 dark:text-emerald-300"
                  : "border-border bg-paper text-muted-foreground hover:text-foreground"
              )}
            >
              ● {isId ? "Siap Main" : "Playable Now"}
            </button>
          </div>
        </div>

        {/* Results Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-16 text-center">
            <p className="text-4xl">🎲</p>
            <p className="mt-2 font-serif text-lg font-semibold text-foreground">
              {isId ? "Tidak ada game yang cocok" : "No games match your filters"}
            </p>
            <Button type="button" variant="outline" onClick={resetAll} className="mt-4">
              {isId ? "Reset Filter" : "Reset Filters"}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((game) => (
              <GameCard key={game.slug} game={game} onPreview={setPreviewGame} />
            ))}
          </div>
        )}
      </div>

      <GamePreviewDialog game={previewGame} onClose={() => setPreviewGame(null)} />
    </div>
  );
}
