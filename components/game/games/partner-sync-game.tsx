"use client";

import React, { useState } from "react";
import { Check, RotateCcw, Sparkles } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import {
  COMPATIBILITY_ITEMS,
  PARTNER_TRIVIA_PROMPTS,
} from "@/lib/game-data/wave2-packs";
import { logGameSessionSummaryAction } from "@/lib/actions/rooms";
import {
  GameFrame,
  playGameSound,
  readSoundPref,
  useGameRoom,
  writeSoundPref,
} from "@/components/game/engine";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

type Variant =
  | "know-your-partner"
  | "guess-my-answer"
  | "compatibility-challenge";

export function PartnerSyncGame({ variant }: { variant: Variant }) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const profile = useCoupleProfile();
  const partnerName =
    currentPerson === "vinay" ? profile.wifeName : profile.husbandName;

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [idx, setIdx] = useState(0);
  const [step, setStep] = useState<"a" | "b" | "reveal">("a");
  const [answerA, setAnswerA] = useState("");
  const [answerB, setAnswerB] = useState("");
  const [score, setScore] = useState(0);
  const [ratingsA, setRatingsA] = useState<number[]>(() =>
    COMPATIBILITY_ITEMS.map(() => 4)
  );
  const [ratingsB, setRatingsB] = useState<number[]>(() =>
    COMPATIBILITY_ITEMS.map(() => 4)
  );

  const room = useGameRoom({ channelKey: variant, currentPerson });

  const meta =
    variant === "compatibility-challenge"
      ? {
          emoji: "💞",
          title: isId ? "Tes Kecocokan" : "Love Compatibility",
          rules: isId
            ? "Nilai 6 kebiasaan dari 1–5 untuk kedua pasangan — persentase asli dihitung dari selisih jawaban!"
            : "Rate 6 habits from 1–5 for both partners to calculate your real overlap percentage!",
        }
      : variant === "know-your-partner"
      ? {
          emoji: "🧠",
          title: isId ? "Seberapa Kenal Pasangan?" : "How Well Do You Know Me?",
          rules: isId
            ? "Pasangan A menulis jawaban rahasia, lalu Pasangan B menebak!"
            : "Partner A writes the true answer secretly, then Partner B tries to guess it!",
        }
      : {
          emoji: "🔮",
          title: isId ? "Tebak Jawabanku" : "Guess My Answer",
          rules: isId
            ? "Keduanya tulis jawaban lalu bandingkan bersamaan!"
            : "Enter both answers and reveal side-by-side to score matches!",
        };

  if (variant === "compatibility-challenge") {
    const overlapPct = Math.round(
      (COMPATIBILITY_ITEMS.reduce((sum, _, i) => {
        const diff = Math.abs(ratingsA[i] - ratingsB[i]);
        return sum + (4 - diff) / 4;
      }, 0) /
        COMPATIBILITY_ITEMS.length) *
        100
    );

    return (
      <GameFrame
        title={meta.title}
        emoji={meta.emoji}
        rules={meta.rules}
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
        <div className="mx-auto w-full max-w-2xl space-y-4">
          {step !== "reveal" ? (
            <>
              <div className="text-center">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-gold">
                  {step === "a" ? `🤍 ${profile.husbandName} (1–5)` : `💛 ${profile.wifeName} (1–5)`}
                </p>
              </div>
              <div className="space-y-3">
                {COMPATIBILITY_ITEMS.map((item, i) => {
                  const arr = step === "a" ? ratingsA : ratingsB;
                  const setter = step === "a" ? setRatingsA : setRatingsB;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-border bg-paper-cream/75 p-3.5"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>{isId ? item.statementId : item.statementEn}</span>
                        <span className="font-mono text-amber-gold">{arr[i]}/5</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        step={1}
                        value={arr[i]}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setter((prev) => prev.map((x, j) => (j === i ? v : x)));
                        }}
                        className="mt-2 w-full accent-amber-gold"
                      />
                    </div>
                  );
                })}
              </div>
              <Button
                type="button"
                className="w-full"
                onClick={() => {
                  if (step === "a") setStep("b");
                  else {
                    setStep("reveal");
                    playGameSound("win", soundEnabled);
                    void logGameSessionSummaryAction({
                      gameSlug: variant,
                      summary: `Compatibility overlap: ${overlapPct}%`,
                    });
                  }
                }}
              >
                {step === "a"
                  ? isId
                    ? `Lanjut ke ${profile.wifeName} →`
                    : `Pass to ${profile.wifeName} →`
                  : isId
                  ? "Lihat Hasil Kecocokan ✨"
                  : "Reveal Overlap % ✨"}
              </Button>
            </>
          ) : (
            <div className="space-y-4 text-center">
              <div className="rounded-3xl border border-amber-gold/55 bg-amber-gold/15 p-6">
                <Sparkles className="mx-auto h-6 w-6 text-amber-gold" />
                <p className="mt-1 font-serif text-5xl font-bold text-foreground">
                  {overlapPct}%
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {isId ? "Skor Kecocokan Asli dari Jawaban Kalian" : "Real Overlap Score from Your Ratings"}
                </p>
              </div>
              <div className="space-y-2.5 text-left">
                {COMPATIBILITY_ITEMS.map((item, i) => {
                  const pct = Math.round(((4 - Math.abs(ratingsA[i] - ratingsB[i])) / 4) * 100);
                  return (
                    <div key={item.id} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>{isId ? item.dimensionId : item.dimensionEn}</span>
                        <span className="tabular-nums text-muted-foreground">
                          🤍 {ratingsA[i]} · 💛 {ratingsB[i]} ({pct}%)
                        </span>
                      </div>
                      <Progress value={pct} />
                    </div>
                  );
                })}
              </div>
              <Button type="button" variant="outline" onClick={() => setStep("a")}>
                <RotateCcw className="h-4 w-4" />
                {isId ? "Ulang Tes" : "Retake"}
              </Button>
            </div>
          )}
        </div>
      </GameFrame>
    );
  }

  // Trivia & Guess My Answer
  const prompt = PARTNER_TRIVIA_PROMPTS[idx % PARTNER_TRIVIA_PROMPTS.length];

  return (
    <GameFrame
      title={meta.title}
      emoji={meta.emoji}
      subtitle={`${idx + 1}/${PARTNER_TRIVIA_PROMPTS.length} · ${score} pts`}
      rules={meta.rules}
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
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4">
        <div className="rounded-3xl border border-amber-gold/45 bg-paper-cream/80 p-6 text-center">
          <p className="font-serif text-2xl font-bold text-foreground">
            {isId ? prompt.idText : prompt.en}
          </p>
        </div>

        {step !== "reveal" ? (
          <div className="space-y-3">
            <p className="text-center text-xs font-bold text-amber-gold">
              {step === "a"
                ? isId
                  ? `🤍 Jawaban Rahasia ${profile.husbandName}`
                  : `🤍 ${profile.husbandName}'s Answer (Secret)`
                : isId
                ? `💛 Tebakan / Jawaban ${profile.wifeName}`
                : `💛 ${profile.wifeName}'s Guess / Answer`}
            </p>
            <input
              type={step === "a" ? "password" : "text"}
              value={step === "a" ? answerA : answerB}
              onChange={(e) =>
                step === "a" ? setAnswerA(e.target.value) : setAnswerB(e.target.value)
              }
              placeholder={isId ? "Tulis jawabanmu..." : "Write answer..."}
              className="min-h-[44px] w-full rounded-full border border-input bg-paper px-4 text-[16px] sm:text-sm"
            />
            <Button
              type="button"
              className="w-full"
              disabled={step === "a" ? !answerA.trim() : !answerB.trim()}
              onClick={() => {
                if (step === "a") setStep("b");
                else {
                  setStep("reveal");
                  playGameSound("done", soundEnabled);
                }
              }}
            >
              {step === "a"
                ? isId
                  ? "Kunci & Serahkan →"
                  : "Lock & Pass →"
                : isId
                ? "Buka Jawaban!"
                : "Reveal Both!"}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-2xl border border-border bg-paper p-4">
                <p className="text-[11px] font-semibold text-muted-foreground">🤍 {profile.husbandName}</p>
                <p className="mt-1 font-serif text-lg font-bold">{answerA}</p>
              </div>
              <div className="rounded-2xl border border-amber-gold/50 bg-amber-gold/15 p-4">
                <p className="text-[11px] font-semibold text-muted-foreground">💛 {profile.wifeName}</p>
                <p className="mt-1 font-serif text-lg font-bold">{answerB}</p>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                onClick={() => {
                  setScore((s) => s + 20);
                  setIdx((i) => i + 1);
                  setAnswerA("");
                  setAnswerB("");
                  setStep("a");
                  void logGameSessionSummaryAction({
                    gameSlug: variant,
                    summary: "Matched partner answer (+20)",
                  });
                }}
              >
                <Check className="h-4 w-4" />
                {isId ? "Cocok! (+20)" : "Match! (+20)"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIdx((i) => i + 1);
                  setAnswerA("");
                  setAnswerB("");
                  setStep("a");
                }}
              >
                {isId ? "Lanjut →" : "Next →"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </GameFrame>
  );
}
