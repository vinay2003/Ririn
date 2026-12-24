"use client";

import React from "react";
import Link from "next/link";
import { BookHeart, Compass, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile } from "@/components/avatar-context";
import type { GameResultSummary } from "./types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function GameResultsModal({
  result,
  open,
  onOpenChange,
  onRematch,
}: {
  result: GameResultSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRematch: () => void;
}) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const profile = useCoupleProfile();

  if (!result) return null;

  const heading =
    result.winnerKey === "coop"
      ? isId
        ? "Keren Berdua! 💛"
        : "Amazing Teamwork! 💛"
      : result.winnerKey === "draw"
      ? isId
        ? "Seri! Sama-Sama Hebat 🤝"
        : "It's a Draw! 🤝"
      : result.winnerKey === "ririn"
      ? isId
        ? `${profile.wifeName} Menang! 👑`
        : `${profile.wifeName} Wins! 👑`
      : isId
      ? `${profile.husbandName} Menang! 👑`
      : `${profile.husbandName} Wins! 👑`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md text-center">
        <DialogHeader className="items-center text-center pr-0">
          <div className="mb-1 flex h-14 w-14 items-center justify-center rounded-full border border-amber-gold/50 bg-amber-gold/20">
            <Trophy className="h-7 w-7 text-amber-gold" />
          </div>
          <DialogTitle className="font-serif text-2xl">{heading}</DialogTitle>
          <DialogDescription>
            {isId ? result.titleId : result.titleEn} · {result.roundsPlayed}{" "}
            {isId ? "ronde" : result.roundsPlayed === 1 ? "round" : "rounds"}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 py-1">
          <div className="rounded-2xl border border-border bg-paper-cream/80 p-3.5">
            <p className="text-xs font-semibold text-muted-foreground">🤍 {profile.husbandName}</p>
            <p className="mt-1 font-serif text-3xl font-bold text-foreground tabular-nums">
              {result.vinayScore}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-gold/50 bg-amber-gold/12 p-3.5">
            <p className="text-xs font-semibold text-muted-foreground">💛 {profile.wifeName}</p>
            <p className="mt-1 font-serif text-3xl font-bold text-foreground tabular-nums">
              {result.ririnScore}
            </p>
          </div>
        </div>

        {result.highlightNote && (
          <p className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-secondary/70 px-3 py-2 text-xs text-foreground">
            <Sparkles className="h-3.5 w-3.5 text-amber-gold" />
            {result.highlightNote}
          </p>
        )}

        <div className="flex flex-col gap-2 pt-2">
          <Button type="button" onClick={onRematch} className="w-full">
            <RotateCcw className="h-4 w-4" />
            {isId ? "Main Lagi (Rematch)" : "Rematch"}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button asChild variant="outline">
              <Link href="/diary">
                <BookHeart className="h-4 w-4" />
                {isId ? "Ke Diary" : "Save Note"}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/play/explore">
                <Compass className="h-4 w-4" />
                {isId ? "Game Lain" : "More Games"}
              </Link>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
