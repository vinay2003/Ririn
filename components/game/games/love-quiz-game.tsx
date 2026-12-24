"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, Sparkles, XCircle } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCurrentPerson } from "@/components/avatar-context";
import { LOVE_QUIZ_QUESTIONS } from "@/lib/game-data/wave1-packs";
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
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export function LoveQuizGame() {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [pack, setPack] = useState<"all" | "japan" | "love" | "food">("all");
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [result, setResult] = useState<GameResultSummary | null>(null);
  const [resultOpen, setResultOpen] = useState(false);

  const room = useGameRoom({ channelKey: "love-quiz", currentPerson });

  const questions = useMemo(
    () =>
      pack === "all"
        ? LOVE_QUIZ_QUESTIONS
        : LOVE_QUIZ_QUESTIONS.filter((q) => q.pack === pack),
    [pack]
  );
  const current = questions[index] ?? questions[0];
  const options = isId ? current.optionsId : current.optionsEn;

  const handleAnswer = (optIdx: number) => {
    if (picked !== null) return;
    setPicked(optIdx);
    const isCorrect = optIdx === current.correctIndex;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      setScore((s) => s + 15);
      playGameSound("done", soundEnabled);
    } else {
      playGameSound("error", soundEnabled);
    }
  };

  const handleNext = () => {
    if (index + 1 >= questions.length) {
      const pct = Math.round((correctCount / questions.length) * 100);
      setResult({
        gameSlug: "love-quiz",
        titleEn: "Love Quiz",
        titleId: "Kuis Cinta",
        winnerKey: "coop",
        vinayScore: score,
        ririnScore: score,
        roundsPlayed: questions.length,
        highlightNote: `${correctCount}/${questions.length} (${pct}%)`,
      });
      setResultOpen(true);
      playGameSound("win", soundEnabled);
      void logGameSessionSummaryAction({
        gameSlug: "love-quiz",
        summary: `Scored ${correctCount}/${questions.length} (${pack} pack)`,
      });
      return;
    }
    setIndex((i) => i + 1);
    setPicked(null);
  };

  const handleRestart = (nextPack = pack) => {
    setPack(nextPack);
    setIndex(0);
    setPicked(null);
    setScore(0);
    setCorrectCount(0);
    setResultOpen(false);
  };

  return (
    <GameFrame
      title={isId ? "Kuis Cinta" : "Love Quiz"}
      emoji="💌"
      subtitle={`${index + 1}/${questions.length} · ${score} pts`}
      rules={
        isId
          ? "Pilih tema (Semua, Jepang, Makanan, Cinta) lalu jawab bersama untuk skor dan tips manis!"
          : "Choose a themed pack and answer together for points and cute couple tips!"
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
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: isId ? "Semua" : "All" },
                { id: "japan", label: "🇯🇵 Japan" },
                { id: "food", label: "🍜 Food" },
                { id: "love", label: "💛 Love" },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleRestart(p.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer",
                  pack === p.id
                    ? "border-ink-fixed bg-ink-fixed text-cream-fixed"
                    : "border-border bg-paper-cream text-muted-foreground"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <span className="text-xs font-bold text-amber-gold tabular-nums">
            {correctCount}/{questions.length} ✓
          </span>
        </div>

        <Progress value={Math.round(((index + 1) / questions.length) * 100)} />

        <div className="rounded-3xl border border-amber-gold/40 bg-paper-cream/70 p-5 text-center sm:p-7">
          <h2 className="font-serif text-xl font-bold leading-snug text-foreground sm:text-2xl">
            {isId ? current.questionId : current.questionEn}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {options.map((opt, idx) => {
            const isCorrect = idx === current.correctIndex;
            const isPicked = picked === idx;
            return (
              <button
                key={opt}
                type="button"
                disabled={picked !== null}
                onClick={() => handleAnswer(idx)}
                className={cn(
                  "flex min-h-[56px] items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3 text-left text-sm font-semibold transition-all cursor-pointer",
                  picked === null
                    ? "border-border bg-paper hover:border-amber-gold/75"
                    : isCorrect
                    ? "border-emerald-500 bg-emerald-500/15 text-foreground"
                    : isPicked
                    ? "border-rose-500 bg-rose-500/15 text-foreground"
                    : "border-border/60 bg-paper/60 opacity-65"
                )}
              >
                <span>{opt}</span>
                {picked !== null && isCorrect && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                )}
                {picked !== null && isPicked && !isCorrect && (
                  <XCircle className="h-5 w-5 shrink-0 text-rose-500" />
                )}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div className="flex items-start gap-2 rounded-2xl border border-amber-gold/40 bg-amber-gold/12 px-4 py-3 text-xs leading-relaxed text-foreground">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-gold" />
            <span>{isId ? current.tipId : current.tipEn}</span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <Button type="button" variant="outline" size="sm" onClick={() => handleRestart()}>
            <RotateCcw className="h-3.5 w-3.5" />
            {isId ? "Ulang" : "Restart"}
          </Button>
          <Button type="button" disabled={picked === null} onClick={handleNext}>
            {index + 1 >= questions.length
              ? isId
                ? "Lihat Skor"
                : "See Score"
              : isId
              ? "Lanjut →"
              : "Next →"}
          </Button>
        </div>
      </div>

      <GameResultsModal
        result={result}
        open={resultOpen}
        onOpenChange={setResultOpen}
        onRematch={() => handleRestart()}
      />
    </GameFrame>
  );
}
