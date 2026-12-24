"use client";

import React from "react";
import Link from "next/link";
import { Clock, Lock, Play, Sparkles, Users, Wifi } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { getCategoryMeta, type GameCatalogItem } from "@/lib/game-catalog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function GamePreviewDialog({
  game,
  onClose,
}: {
  game: GameCatalogItem | null;
  onClose: () => void;
}) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const cat = game ? getCategoryMeta(game.category) : null;

  return (
    <Dialog open={Boolean(game)} onOpenChange={(o) => !o && onClose()}>
      {game && (
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              {cat && (
                <Badge variant={cat.badgeVariant}>
                  {cat.emoji} {isId ? cat.titleId : cat.titleEn}
                </Badge>
              )}
              {game.status === "playable" ? (
                <Badge variant="online">{isId ? "Siap Dimainkan" : "Playable Now"}</Badge>
              ) : (
                <Badge variant="secondary">
                  <Lock className="h-3 w-3" />
                  {game.plannedPhase ?? "Upcoming"}
                </Badge>
              )}
            </div>
            <DialogTitle className="flex items-center gap-2.5 text-2xl">
              <span className="text-3xl">{game.emoji}</span>
              <span>{isId ? game.titleId : game.titleEn}</span>
            </DialogTitle>
            <DialogDescription>
              {isId ? game.taglineId : game.taglineEn}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-border bg-paper-cream/70 p-3 text-center text-xs">
              <div>
                <Users className="mx-auto mb-1 h-4 w-4 text-amber-gold" />
                <p className="font-semibold text-foreground">
                  {game.minPlayers === game.maxPlayers
                    ? `${game.minPlayers} ${isId ? "Pemain" : "Players"}`
                    : `${game.minPlayers}–${game.maxPlayers}P`}
                </p>
              </div>
              <div>
                <Clock className="mx-auto mb-1 h-4 w-4 text-amber-gold" />
                <p className="font-semibold text-foreground">~{game.avgMinutes} min</p>
              </div>
              <div>
                <Wifi className="mx-auto mb-1 h-4 w-4 text-amber-gold" />
                <p className="font-semibold text-foreground">
                  {game.supportsOnline ? "Online" : "Local"}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 rounded-2xl border border-border bg-card/70 p-3.5">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-gold">
                <Sparkles className="h-3.5 w-3.5" />
                {isId ? "Cara Bermain" : "How to Play"}
              </p>
              <p className="text-sm leading-relaxed text-foreground/90">
                {isId ? game.rulesId : game.rulesEn}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {game.supportsSolo && <Badge variant="outline">Solo</Badge>}
              {game.supportsLocal && (
                <Badge variant="outline">{isId ? "Lokal" : "Pass & Play"}</Badge>
              )}
              {game.supportsOnline && <Badge variant="online">Live Online</Badge>}
            </div>

            {game.status !== "playable" && (
              <p className="rounded-xl border border-dashed border-amber-gold/45 bg-amber-gold/10 px-3 py-2 text-xs leading-relaxed text-foreground/85">
                {isId
                  ? `Game bonus ini masuk roadmap ${game.plannedPhase ?? "berikutnya"}. Semua 24 game utama sudah live & terbuka saat kalian berdua online!`
                  : `Bonus game scheduled for ${game.plannedPhase ?? "an upcoming wave"}. All 24 core games are live and unlock when both of you are online!`}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {isId ? "Tutup" : "Close"}
            </Button>
            {game.status === "playable" && game.href ? (
              <Button asChild>
                <Link href={game.href} onClick={onClose}>
                  <Play className="h-4 w-4 fill-current" />
                  {isId ? "Main Sekarang" : "Play Now"}
                </Link>
              </Button>
            ) : (
              <Button asChild>
                <Link href="/play/truth-or-dare" onClick={onClose}>
                  <Play className="h-4 w-4 fill-current" />
                  {isId ? "Main Truth or Dare" : "Play Truth or Dare"}
                </Link>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
