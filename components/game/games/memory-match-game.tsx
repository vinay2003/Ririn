"use client";

import React, { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, RotateCcw, Sparkles } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import {
  buildMemoryDeck,
  isBoardComplete,
  type MemoryCardTile,
  type MemoryDifficulty,
} from "@/lib/game-rules/memory-match";
import { logGameSessionSummaryAction } from "@/lib/actions/rooms";
import {
  GameFrame,
  GameResultsModal,
  TurnIndicator,
  playGameSound,
  readSoundPref,
  useGameRoom,
  writeSoundPref,
  type GameResultSummary,
} from "@/components/game/engine";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MemoryMatchGame({
  galleryPhotos = [],
}: {
  galleryPhotos?: Array<{ id: string; url: string; caption?: string }>;
}) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const profile = useCoupleProfile();

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [difficulty, setDifficulty] = useState<MemoryDifficulty>("easy");
  const [usePhotos, setUsePhotos] = useState(false);
  const [deck, setDeck] = useState<MemoryCardTile[]>(() =>
    buildMemoryDeck("easy")
  );
  const [openIndices, setOpenIndices] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [moves, setMoves] = useState(0);
  const [turn, setTurn] = useState<"vinay" | "ririn">("vinay");
  const [scores, setScores] = useState({ vinay: 0, ririn: 0 });
  const [result, setResult] = useState<GameResultSummary | null>(null);
  const [resultOpen, setResultOpen] = useState(false);

  const timerRef = useRef<number | null>(null);
  const room = useGameRoom({ channelKey: "memory-match", currentPerson });

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const canUsePhotos =
    galleryPhotos.length >=
    (difficulty === "easy" ? 6 : difficulty === "medium" ? 8 : 10);

  const resetBoard = (nextDiff = difficulty, nextUsePhotos = usePhotos) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setDifficulty(nextDiff);
    setUsePhotos(nextUsePhotos);
    setDeck(buildMemoryDeck(nextDiff, nextUsePhotos ? galleryPhotos : []));
    setOpenIndices([]);
    setLocked(false);
    setMoves(0);
    setTurn("vinay");
    setScores({ vinay: 0, ririn: 0 });
    setResultOpen(false);
  };

  const handleFlip = (idx: number) => {
    if (locked) return;
    const card = deck[idx];
    if (!card || card.flipped || card.matched) return;

    playGameSound("flip", soundEnabled);
    const nextDeck = deck.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    const nextOpen = [...openIndices, idx];
    setDeck(nextDeck);
    setOpenIndices(nextOpen);

    if (nextOpen.length < 2) return;

    setMoves((m) => m + 1);
    setLocked(true);
    const [aIdx, bIdx] = nextOpen;
    const a = nextDeck[aIdx];
    const b = nextDeck[bIdx];

    if (a.pairId === b.pairId) {
      playGameSound("done", soundEnabled);
      timerRef.current = window.setTimeout(() => {
        const matchedDeck = nextDeck.map((c, i) =>
          i === aIdx || i === bIdx ? { ...c, matched: true } : c
        );
        const nextScores = {
          ...scores,
          [turn]: scores[turn] + 1,
        };
        setDeck(matchedDeck);
        setScores(nextScores);
        setOpenIndices([]);
        setLocked(false);

        if (isBoardComplete(matchedDeck)) {
          const winnerKey =
            nextScores.vinay === nextScores.ririn
              ? "draw"
              : nextScores.vinay > nextScores.ririn
              ? "vinay"
              : "ririn";
          setResult({
            gameSlug: "memory-match",
            titleEn: "Memory Match",
            titleId: "Cocokkan Memori",
            winnerKey,
            vinayScore: nextScores.vinay,
            ririnScore: nextScores.ririn,
            roundsPlayed: moves + 1,
            highlightNote: isId
              ? `Selesai dalam ${moves + 1} langkah!`
              : `Completed in ${moves + 1} moves!`,
          });
          setResultOpen(true);
          playGameSound("win", soundEnabled);
          void logGameSessionSummaryAction({
            gameSlug: "memory-match",
            winnerKey: winnerKey === "draw" ? undefined : winnerKey,
            summary: `Cleared ${difficulty} board in ${moves + 1} moves`,
          });
        }
      }, 420);
    } else {
      timerRef.current = window.setTimeout(() => {
        setDeck(
          nextDeck.map((c, i) =>
            i === aIdx || i === bIdx ? { ...c, flipped: false } : c
          )
        );
        setOpenIndices([]);
        setTurn((t) => (t === "vinay" ? "ririn" : "vinay"));
        setLocked(false);
      }, 850);
    }
  };

  return (
    <GameFrame
      title={isId ? "Cocokkan Memori" : "Memory Match"}
      emoji="🃏"
      subtitle={`${moves} ${isId ? "langkah" : "moves"} · 🤍 ${scores.vinay} · 💛 ${scores.ririn}`}
      rules={
        isId
          ? "Buka 2 kartu tiap giliran. Kalau cocok, kamu dapat poin & jalan lagi! Bisa pakai foto Galeri kita juga."
          : "Flip 2 tiles per turn. Matching pairs score a point and let you go again! Switch to Our Photos for extra sweetness."
      }
      soundEnabled={soundEnabled}
      onToggleSound={() => {
        const next = !soundEnabled;
        setSoundEnabled(next);
        writeSoundPref(next);
      }}
      reactions={room.reactions}
      onSendReaction={room.sendReaction}
    >
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TurnIndicator
            activeKey={turn}
            isMyTurn={true}
            name={turn === "ririn" ? profile.wifeName : profile.husbandName}
          />

          <div className="flex flex-wrap items-center gap-1.5">
            {(["easy", "medium", "hard"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => resetBoard(d, d === "hard" && galleryPhotos.length < 10 ? false : usePhotos)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize cursor-pointer",
                  difficulty === d
                    ? "border-ink-fixed bg-ink-fixed text-cream-fixed"
                    : "border-border bg-paper-cream text-muted-foreground"
                )}
              >
                {d}
              </button>
            ))}

            {canUsePhotos && (
              <button
                type="button"
                onClick={() => resetBoard(difficulty, !usePhotos)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer",
                  usePhotos
                    ? "border-amber-gold bg-amber-gold/20 text-foreground"
                    : "border-border bg-paper-cream text-muted-foreground"
                )}
              >
                <ImageIcon className="h-3 w-3" />
                {isId ? "Foto Kita" : "Our Photos"}
              </button>
            )}
          </div>
        </div>

        {/* Responsive Card Grid */}
        <div
          className={cn(
            "grid flex-1 content-center gap-2 sm:gap-2.5",
            difficulty === "hard" ? "grid-cols-5" : "grid-cols-4"
          )}
        >
          {deck.map((tile, idx) => (
            <button
              key={tile.uid}
              type="button"
              onClick={() => handleFlip(idx)}
              disabled={locked || tile.matched}
              aria-label={tile.flipped || tile.matched ? tile.label : "Hidden card"}
              className={cn(
                "relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl border-2 text-2xl transition-all duration-200 cursor-pointer active:scale-95 sm:text-3xl",
                tile.matched
                  ? "border-emerald-500/60 bg-emerald-500/12"
                  : tile.flipped
                  ? "border-amber-gold bg-paper"
                  : "border-border bg-gradient-to-br from-ink-fixed to-[#3d312a] text-[#ffe3a3] hover:border-amber-gold/70"
              )}
            >
              {tile.flipped || tile.matched ? (
                tile.imageUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={tile.imageUrl}
                    alt={tile.label}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{tile.emoji}</span>
                )
              ) : (
                <Sparkles className="h-5 w-5 opacity-75" />
              )}
            </button>
          ))}
        </div>

        <div className="flex justify-center">
          <Button type="button" variant="outline" size="sm" onClick={() => resetBoard()}>
            <RotateCcw className="h-3.5 w-3.5" />
            {isId ? "Acak Ulang" : "Shuffle Again"}
          </Button>
        </div>
      </div>

      <GameResultsModal
        result={result}
        open={resultOpen}
        onOpenChange={setResultOpen}
        onRematch={() => resetBoard()}
      />
    </GameFrame>
  );
}
