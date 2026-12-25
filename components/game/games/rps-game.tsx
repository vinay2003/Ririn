"use client";

import React, { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import { pickSecureInt, resolveRps, type RpsMove } from "@/lib/game-rules/board-games";
import { logGameSessionSummaryAction } from "@/lib/actions/rooms";
import {
  GameFrame,
  GameResultsModal,
  playGameSound,
  readSoundPref,
  useGameRoom,
  writeSoundPref,
  type GameResultSummary,
} from "@/components/game/engine";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MOVES: Array<{ id: RpsMove; classic: string; love: string; labelEn: string; labelId: string }> = [
  { id: "rock", classic: "✊", love: "💛", labelEn: "Rock", labelId: "Batu" },
  { id: "paper", classic: "✋", love: "🫂", labelEn: "Paper", labelId: "Kertas" },
  { id: "scissors", classic: "✌️", love: "😘", labelEn: "Scissors", labelId: "Gunting" },
];

export function RpsGame() {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const profile = useCoupleProfile();
  const partnerName = currentPerson === "vinay" ? profile.wifeName : profile.husbandName;

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [loveEdition, setLoveEdition] = useState(true);
  const [myScore, setMyScore] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [rounds, setRounds] = useState(0);
  const [lastRound, setLastRound] = useState<{
    me: RpsMove;
    opp: RpsMove;
    outcome: "a" | "b" | "draw";
  } | null>(null);
  const [result, setResult] = useState<GameResultSummary | null>(null);
  const [resultOpen, setResultOpen] = useState(false);

  const room = useGameRoom({ channelKey: "rock-paper-scissors", currentPerson });

  const handlePick = (move: RpsMove) => {
    if (resultOpen) return;
    const pool: RpsMove[] = ["rock", "paper", "scissors"];
    const opp = pool[pickSecureInt(0, pool.length - 1)];
    const outcome = resolveRps(move, opp);
    const nextMe = myScore + (outcome === "a" ? 1 : 0);
    const nextOpp = botScore + (outcome === "b" ? 1 : 0);
    const nextRounds = rounds + 1;

    setLastRound({ me: move, opp, outcome });
    setMyScore(nextMe);
    setBotScore(nextOpp);
    setRounds(nextRounds);
    playGameSound(outcome === "a" ? "done" : outcome === "draw" ? "pop" : "error", soundEnabled);

    if (nextMe >= 3 || nextOpp >= 3) {
      const winnerKey =
        nextMe > nextOpp
          ? currentPerson
          : currentPerson === "vinay"
          ? "ririn"
          : "vinay";
      setResult({
        gameSlug: "rock-paper-scissors",
        titleEn: "Rock Paper Scissors",
        titleId: "Batu Gunting Kertas",
        winnerKey,
        vinayScore: currentPerson === "vinay" ? nextMe : nextOpp,
        ririnScore: currentPerson === "ririn" ? nextMe : nextOpp,
        roundsPlayed: nextRounds,
      });
      setResultOpen(true);
      playGameSound("win", soundEnabled);
      void logGameSessionSummaryAction({
        gameSlug: "rock-paper-scissors",
        winnerKey,
        summary: `Best-of-5 ended ${nextMe}-${nextOpp}`,
      });
    }
  };

  const reset = () => {
    setMyScore(0);
    setBotScore(0);
    setRounds(0);
    setLastRound(null);
    setResultOpen(false);
  };

  const getIcon = (move: RpsMove) => {
    const item = MOVES.find((m) => m.id === move)!;
    return loveEdition ? item.love : item.classic;
  };

  return (
    <GameFrame
      title={isId ? "Batu Gunting Kertas" : "Rock Paper Scissors"}
      emoji={loveEdition ? "💛" : "✌️"}
      subtitle={`Best of 5 · ${isId ? "Kamu" : "You"} ${myScore} – ${botScore} ${partnerName}/Bot`}
      rules={
        isId
          ? "Pertama mencapai 3 poin menang! Aktifkan Edisi Cinta untuk simbol 💛 🫂 😘."
          : "First to 3 wins! Toggle Love Edition for 💛 🫂 😘 icons."
      }
      partnerOnline={room.partnerOnline}
      partnerName={partnerName}
      soundEnabled={soundEnabled}
      onToggleSound={() => {
        const next = !soundEnabled;
        setSoundEnabled(next);
        writeSoundPref(next);
      }}
      reactions={room.reactions}
      onSendReaction={room.sendReaction}
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-between gap-5 py-2">
        <button
          type="button"
          onClick={() => setLoveEdition((v) => !v)}
          className={cn(
            "rounded-full border px-4 py-1.5 text-xs font-semibold cursor-pointer",
            loveEdition
              ? "border-amber-gold bg-amber-gold/20 text-foreground"
              : "border-border bg-paper-cream text-muted-foreground"
          )}
        >
          {loveEdition ? "💛 Love Edition ON" : "✊ Classic Mode"}
        </button>

        {/* Battle Arena */}
        <div className="grid w-full grid-cols-3 items-center gap-2 rounded-3xl border border-border bg-paper-cream/75 p-6 text-center">
          <div>
            <p className="text-[11px] font-semibold text-muted-foreground">
              {isId ? "Kamu" : "You"}
            </p>
            <p className="mt-2 text-5xl">{lastRound ? getIcon(lastRound.me) : "❔"}</p>
          </div>
          <div className="font-serif text-lg font-bold text-amber-gold">
            {lastRound
              ? lastRound.outcome === "draw"
                ? isId
                  ? "Seri!"
                  : "Draw!"
                : lastRound.outcome === "a"
                ? isId
                  ? "Menang!"
                  : "Win!"
                : isId
                ? "Kalah!"
                : "Lose!"
              : "VS"}
          </div>
          <div>
            <p className="text-[11px] font-semibold text-muted-foreground">
              Bot
            </p>
            <p className="mt-2 text-5xl">{lastRound ? getIcon(lastRound.opp) : "❔"}</p>
          </div>
        </div>

        {/* 3 Giant Thumb Throw Buttons */}
        <div className="grid w-full grid-cols-3 gap-2.5">
          {MOVES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handlePick(m.id)}
              className="flex min-h-[100px] flex-col items-center justify-center gap-1.5 rounded-3xl border-2 border-border bg-card p-3 transition-all hover:-translate-y-0.5 hover:border-amber-gold active:scale-95 cursor-pointer"
            >
              <span className="text-4xl">{loveEdition ? m.love : m.classic}</span>
              <span className="text-xs font-semibold text-foreground">
                {isId ? m.labelId : m.labelEn}
              </span>
            </button>
          ))}
        </div>

        <Button type="button" variant="outline" size="sm" onClick={reset}>
          <RotateCcw className="h-3.5 w-3.5" />
          {isId ? "Ulang" : "Reset"}
        </Button>
      </div>

      <GameResultsModal
        result={result}
        open={resultOpen}
        onOpenChange={setResultOpen}
        onRematch={reset}
      />
    </GameFrame>
  );
}
