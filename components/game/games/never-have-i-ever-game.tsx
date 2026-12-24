"use client";

import React, { useState } from "react";
import { Heart, RotateCcw } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import { NEVER_HAVE_I_EVER_PROMPTS } from "@/lib/game-data/wave1-packs";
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

export function NeverHaveIEverGame() {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const profile = useCoupleProfile();
  const partnerName =
    currentPerson === "vinay" ? profile.wifeName : profile.husbandName;

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [index, setIndex] = useState(0);
  const [vinayHearts, setVinayHearts] = useState(5);
  const [ririnHearts, setRirinHearts] = useState(5);
  const [vinayAns, setVinayAns] = useState<"have" | "never" | null>(null);
  const [ririnAns, setRirinAns] = useState<"have" | "never" | null>(null);
  const [result, setResult] = useState<GameResultSummary | null>(null);
  const [resultOpen, setResultOpen] = useState(false);

  const room = useGameRoom({
    channelKey: "never-have-i-ever",
    currentPerson,
  });

  const prompt = NEVER_HAVE_I_EVER_PROMPTS[index];
  const bothAnswered = vinayAns !== null && ririnAns !== null;

  const advance = (vNext: number, rNext: number) => {
    const done = vNext <= 0 || rNext <= 0 || index + 1 >= NEVER_HAVE_I_EVER_PROMPTS.length;
    if (done) {
      const winnerKey =
        vNext === rNext ? "draw" : vNext > rNext ? "vinay" : "ririn";
      setResult({
        gameSlug: "never-have-i-ever",
        titleEn: "Never Have I Ever",
        titleId: "Belum Pernah / Pernah",
        winnerKey,
        vinayScore: vNext,
        ririnScore: rNext,
        roundsPlayed: index + 1,
        highlightNote: isId
          ? "Sisa hati terbanyak jadi pemenang! 💛"
          : "Most hearts remaining wins! 💛",
      });
      setResultOpen(true);
      playGameSound("win", soundEnabled);
      void logGameSessionSummaryAction({
        gameSlug: "never-have-i-ever",
        winnerKey: winnerKey === "draw" ? undefined : winnerKey,
        summary: `Final hearts: ${profile.husbandName} ${vNext} - ${profile.wifeName} ${rNext}`,
      });
      return;
    }
    setIndex((i) => i + 1);
    setVinayAns(null);
    setRirinAns(null);
  };

  const handleNext = () => {
    const vNext = Math.max(0, vinayHearts - (vinayAns === "have" ? 1 : 0));
    const rNext = Math.max(0, ririnHearts - (ririnAns === "have" ? 1 : 0));
    setVinayHearts(vNext);
    setRirinHearts(rNext);
    advance(vNext, rNext);
  };

  const handleRestart = () => {
    setIndex(0);
    setVinayHearts(5);
    setRirinHearts(5);
    setVinayAns(null);
    setRirinAns(null);
    setResultOpen(false);
  };

  return (
    <GameFrame
      title={isId ? "Belum Pernah / Pernah" : "Never Have I Ever"}
      emoji="🙈"
      subtitle={`${index + 1}/${NEVER_HAVE_I_EVER_PROMPTS.length}`}
      rules={
        isId
          ? "Mulai dengan 5 hati. Tekan 'Pernah' kalau sudah pernah — hati berkurang 1 dan ceritakan kisah lucunya!"
          : "Start with 5 hearts each. Tap 'I Have' if you've done it — lose 1 heart & share the funny story!"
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
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between gap-5">
        {/* Hearts Bar */}
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              { label: `🤍 ${profile.husbandName}`, hearts: vinayHearts },
              { label: `💛 ${profile.wifeName}`, hearts: ririnHearts },
            ] as const
          ).map((p) => (
            <div
              key={p.label}
              className="rounded-2xl border border-border bg-paper-cream/75 p-3 text-center"
            >
              <p className="text-xs font-bold text-foreground">{p.label}</p>
              <div className="mt-1.5 flex justify-center gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Heart
                    key={i}
                    className={cn(
                      "h-4 w-4 transition-all",
                      i < p.hearts
                        ? "fill-rose-500 text-rose-500"
                        : "text-muted-foreground/30"
                    )}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Prompt */}
        <div className="rounded-3xl border border-amber-gold/45 bg-gradient-to-br from-paper-cream via-paper to-card p-6 text-center shadow-sm sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-gold">
            {isId ? "Aku Belum Pernah..." : "Never Have I Ever..."}
          </p>
          <p className="mt-3 font-serif text-2xl font-bold leading-relaxed text-foreground sm:text-3xl">
            “{isId ? prompt.textId : prompt.textEn}”
          </p>
        </div>

        {/* Controls per partner */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              { label: `🤍 ${profile.husbandName}`, val: vinayAns, set: setVinayAns },
              { label: `💛 ${profile.wifeName}`, val: ririnAns, set: setRirinAns },
            ] as const
          ).map((p) => (
            <div
              key={p.label}
              className="space-y-2 rounded-2xl border border-border bg-card/70 p-3 text-center"
            >
              <p className="text-xs font-bold text-foreground">{p.label}</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    p.set("have");
                    playGameSound("pop", soundEnabled);
                  }}
                  className={cn(
                    "min-h-[42px] rounded-full border text-xs font-semibold cursor-pointer",
                    p.val === "have"
                      ? "border-rose-500 bg-rose-600 text-white"
                      : "border-border bg-paper text-foreground"
                  )}
                >
                  {isId ? "Pernah 😅" : "I Have 😅"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    p.set("never");
                    playGameSound("pop", soundEnabled);
                  }}
                  className={cn(
                    "min-h-[42px] rounded-full border text-xs font-semibold cursor-pointer",
                    p.val === "never"
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-border bg-paper text-foreground"
                  )}
                >
                  {isId ? "Belum 😇" : "Never 😇"}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleRestart}>
            <RotateCcw className="h-3.5 w-3.5" />
            {isId ? "Ulang" : "Restart"}
          </Button>
          <Button type="button" disabled={!bothAnswered} onClick={handleNext}>
            {index + 1 >= NEVER_HAVE_I_EVER_PROMPTS.length
              ? isId
                ? "Lihat Hasil"
                : "Finish"
              : isId
              ? "Ronde Berikutnya →"
              : "Next Round →"}
          </Button>
        </div>
      </div>

      <GameResultsModal
        result={result}
        open={resultOpen}
        onOpenChange={setResultOpen}
        onRematch={handleRestart}
      />
    </GameFrame>
  );
}
