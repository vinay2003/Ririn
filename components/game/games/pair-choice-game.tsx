"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Lock, RotateCcw, SkipForward, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useAvatars, useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import {
  MOST_LIKELY_PROMPTS,
  THIS_OR_THAT_PROMPTS,
  WOULD_YOU_RATHER_PROMPTS,
} from "@/lib/game-data/wave1-packs";
import { logGameSessionSummaryAction } from "@/lib/actions/rooms";
import {
  CountdownTimer,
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

type ChoiceGameKind = "would-you-rather" | "this-or-that" | "most-likely-to";

export function PairChoiceGame({ variant }: { variant: ChoiceGameKind }) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const avatars = useAvatars();
  const profile = useCoupleProfile();
  const partnerKey = currentPerson === "vinay" ? "ririn" : "vinay";
  const partnerName =
    partnerKey === "ririn" ? profile.wifeName : profile.husbandName;

  const isSpeed = variant === "this-or-that";
  const isLikely = variant === "most-likely-to";

  const prompts =
    variant === "would-you-rather"
      ? WOULD_YOU_RATHER_PROMPTS
      : variant === "this-or-that"
      ? THIS_OR_THAT_PROMPTS
      : MOST_LIKELY_PROMPTS;

  const meta =
    variant === "would-you-rather"
      ? {
          emoji: "⚖️",
          titleEn: "Would You Rather?",
          titleId: "Lebih Pilih Mana?",
          rulesEn: "Pick A or B secretly each round. Flip simultaneously to score match points together!",
          rulesId: "Pilih A atau B diam-diam tiap ronde. Buka bersamaan untuk skor kecocokan!",
        }
      : variant === "this-or-that"
      ? {
          emoji: "⚡",
          titleEn: "This or That",
          titleId: "Ini atau Itu",
          rulesEn: "Lightning 5-second picks! Build a Match Combo streak across 15 fun prompts.",
          rulesId: "Pilihan kilat 5 detik! Kumpulkan combo kecocokan dari 15 kartu seru.",
        }
      : {
          emoji: "🤭",
          titleEn: "Who Is More Likely To?",
          titleId: "Siapa yang Paling Mungkin?",
          rulesEn: `Secretly vote ${profile.husbandName} or ${profile.wifeName} on each funny prompt and reveal together!`,
          rulesId: `Pilih diam-diam ${profile.husbandName} atau ${profile.wifeName} di tiap kartu lalu buka bersamaan!`,
        };

  const [playMode, setPlayMode] = useState<"online" | "local">("local");
  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [index, setIndex] = useState(0);
  const [myPick, setMyPick] = useState<"a" | "b" | null>(null);
  const [partnerPick, setPartnerPick] = useState<"a" | "b" | null>(null);
  const [localTurn, setLocalTurn] = useState<"vinay" | "ririn">("vinay");
  const [matches, setMatches] = useState(0);
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(5);
  const [result, setResult] = useState<GameResultSummary | null>(null);
  const [resultOpen, setResultOpen] = useState(false);

  const handleRoomEvent = useCallback(
    (event: string, data: Record<string, unknown>) => {
      if (event === "pick" && (data.choice === "a" || data.choice === "b")) {
        setPartnerPick(data.choice);
      } else if (event === "next" && typeof data.index === "number") {
        setIndex(data.index);
        setMyPick(null);
        setPartnerPick(null);
        setTimeLeft(5);
      } else if (event === "restart") {
        setIndex(0);
        setMyPick(null);
        setPartnerPick(null);
        setMatches(0);
        setCombo(0);
        setScore(0);
        setTimeLeft(5);
        setResultOpen(false);
      }
    },
    []
  );

  const room = useGameRoom({
    channelKey: variant,
    currentPerson,
    onEvent: handleRoomEvent,
  });

  const revealed = myPick !== null && partnerPick !== null;
  const currentPrompt = prompts[index];

  // Speed countdown for This or That
  useEffect(() => {
    if (!isSpeed || revealed || resultOpen) return;
    if (timeLeft <= 0) return;
    const id = window.setTimeout(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [isSpeed, revealed, resultOpen, timeLeft]);

  const handleSelect = (choice: "a" | "b") => {
    playGameSound("pop", soundEnabled);
    if (playMode === "local") {
      if (localTurn === "vinay") {
        setMyPick(choice);
        setLocalTurn("ririn");
      } else {
        setPartnerPick(choice);
        if (myPick !== null) {
          const isMatch = myPick === choice;
          if (isMatch) {
            setMatches((m) => m + 1);
            setCombo((c) => c + 1);
            setScore((s) => s + 15 + combo * 5);
            playGameSound("done", soundEnabled);
          } else {
            setCombo(0);
            setScore((s) => s + 5);
          }
        }
      }
    } else {
      setMyPick(choice);
      room.sendEvent("pick", { choice });
      if (partnerPick !== null) {
        const isMatch = choice === partnerPick;
        if (isMatch) {
          setMatches((m) => m + 1);
          setCombo((c) => c + 1);
          setScore((s) => s + 15 + combo * 5);
          playGameSound("done", soundEnabled);
        } else {
          setCombo(0);
          setScore((s) => s + 5);
        }
      }
    }
  };

  const handleNext = async () => {
    if (index + 1 >= prompts.length) {
      const pct = Math.round((matches / prompts.length) * 100);
      const summary: GameResultSummary = {
        gameSlug: variant,
        titleEn: meta.titleEn,
        titleId: meta.titleId,
        winnerKey: "coop",
        vinayScore: score,
        ririnScore: score,
        roundsPlayed: prompts.length,
        highlightNote: isId
          ? `Kecocokan ${pct}% (${matches}/${prompts.length} sama!)`
          : `${pct}% match rate (${matches}/${prompts.length} matched!)`,
      };
      setResult(summary);
      setResultOpen(true);
      playGameSound("win", soundEnabled);
      void logGameSessionSummaryAction({
        gameSlug: variant,
        summary: `${matches}/${prompts.length} matched (${pct}%)`,
      });
      return;
    }
    const nextIdx = index + 1;
    setIndex(nextIdx);
    setMyPick(null);
    setPartnerPick(null);
    setLocalTurn("vinay");
    setTimeLeft(5);
    if (playMode === "online") room.sendEvent("next", { index: nextIdx });
  };

  const handleRestart = () => {
    setIndex(0);
    setMyPick(null);
    setPartnerPick(null);
    setLocalTurn("vinay");
    setMatches(0);
    setCombo(0);
    setScore(0);
    setTimeLeft(5);
    setResultOpen(false);
    if (playMode === "online") room.sendEvent("restart");
    toast.success(isId ? "Mulai ulang! 💛" : "Fresh game started! 💛");
  };

  const optionALabel = isLikely
    ? `🤍 ${profile.husbandName}`
    : isId
    ? (currentPrompt as (typeof WOULD_YOU_RATHER_PROMPTS)[number]).aId
    : (currentPrompt as (typeof WOULD_YOU_RATHER_PROMPTS)[number]).aEn;

  const optionBLabel = isLikely
    ? `💛 ${profile.wifeName}`
    : isId
    ? (currentPrompt as (typeof WOULD_YOU_RATHER_PROMPTS)[number]).bId
    : (currentPrompt as (typeof WOULD_YOU_RATHER_PROMPTS)[number]).bEn;

  const promptHeading = isLikely
    ? isId
      ? (currentPrompt as (typeof MOST_LIKELY_PROMPTS)[number]).textId
      : (currentPrompt as (typeof MOST_LIKELY_PROMPTS)[number]).textEn
    : variant === "would-you-rather"
    ? isId
      ? "Lebih pilih mana?"
      : "Would you rather..."
    : isId
    ? "Pilih cepat dalam 5 detik!"
    : "Quick pick in 5 seconds!";

  const isMatch = revealed && myPick === partnerPick;

  return (
    <GameFrame
      title={isId ? meta.titleId : meta.titleEn}
      emoji={meta.emoji}
      subtitle={`${index + 1}/${prompts.length} · ${score} pts${combo >= 2 ? ` · 🔥${combo}` : ""}`}
      rules={isId ? meta.rulesId : meta.rulesEn}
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
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between gap-4">
        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-full border border-border bg-paper-cream p-1">
            {(["local", "online"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setPlayMode(m);
                  setMyPick(null);
                  setPartnerPick(null);
                  setLocalTurn("vinay");
                }}
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer",
                  playMode === m
                    ? "bg-ink-fixed text-cream-fixed"
                    : "text-muted-foreground"
                )}
              >
                {m === "local"
                  ? isId
                    ? "1 HP Berdua"
                    : "Pass & Play"
                  : isId
                  ? "Live Online"
                  : "Online Live"}
              </button>
            ))}
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-amber-gold/15 px-3 py-1 text-[11px] font-semibold text-foreground tabular-nums">
            <Sparkles className="h-3 w-3 text-amber-gold" />
            {matches} {isId ? "sama" : "matched"}
          </span>
        </div>

        {/* Speed Timer */}
        {isSpeed && !revealed && (
          <CountdownTimer secondsLeft={timeLeft} totalSeconds={5} />
        )}

        {/* Prompt */}
        <div className="text-center space-y-2 py-2">
          {playMode === "local" && !revealed && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-gold/20 px-3 py-1 text-xs font-bold text-foreground">
              <Lock className="h-3 w-3 text-amber-gold" />
              {localTurn === "vinay"
                ? isId
                  ? `Giliran 🤍 ${profile.husbandName} (${profile.wifeName} tutup mata!)`
                  : `🤍 ${profile.husbandName}'s turn (${profile.wifeName} look away!)`
                : isId
                ? `Giliran 💛 ${profile.wifeName} (${profile.husbandName} tutup mata!)`
                : `💛 ${profile.wifeName}'s turn (${profile.husbandName} look away!)`}
            </span>
          )}
          {playMode === "online" && myPick && !revealed && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-gold/20 px-3 py-1 text-xs font-semibold text-foreground">
              <Lock className="h-3 w-3 text-amber-gold" />
              {isId
                ? `Terkunci! Menunggu ${partnerName}...`
                : `Locked! Waiting for ${partnerName}...`}
            </span>
          )}
          <h2 className="font-serif text-2xl font-bold leading-snug text-foreground sm:text-3xl">
            {promptHeading}
          </h2>
        </div>

        {/* Split A / B Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(["a", "b"] as const).map((choice) => {
            const label = choice === "a" ? optionALabel : optionBLabel;
            const pickedByMe = myPick === choice;
            const pickedByPartner = partnerPick === choice;
            const avatar =
              isLikely && choice === "a"
                ? avatars.vinay
                : isLikely && choice === "b"
                ? avatars.ririn
                : undefined;

            return (
              <button
                key={choice}
                type="button"
                disabled={
                  revealed ||
                  (playMode === "online" && myPick !== null)
                }
                onClick={() => handleSelect(choice)}
                className={cn(
                  "relative flex min-h-[124px] flex-col items-center justify-center gap-2 rounded-3xl border-2 p-5 text-center transition-all cursor-pointer active:scale-[0.98]",
                  revealed && (pickedByMe || pickedByPartner)
                    ? isMatch
                      ? "border-emerald-500 bg-emerald-500/15"
                      : "border-amber-gold bg-amber-gold/15"
                    : "border-border bg-paper-cream/80 hover:border-amber-gold/75 hover:bg-card",
                  (revealed || (playMode === "online" && myPick !== null)) &&
                    "cursor-default"
                )}
              >
                {avatar && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={avatar}
                    alt={label}
                    className="h-14 w-14 rounded-full border-2 border-paper object-cover object-top shadow-sm"
                  />
                )}
                <span className="font-serif text-lg font-bold text-foreground sm:text-xl">
                  {label}
                </span>

                {revealed && (pickedByMe || pickedByPartner) && (
                  <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                    {pickedByMe && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-ink-fixed px-2.5 py-0.5 text-[10px] font-bold text-cream-fixed">
                        <Check className="h-3 w-3" />
                        {playMode === "local" ? profile.husbandName : isId ? "Kamu" : "You"}
                      </span>
                    )}
                    {pickedByPartner && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-gold px-2.5 py-0.5 text-[10px] font-bold text-ink-fixed">
                        <Check className="h-3 w-3" />
                        {playMode === "local" ? profile.wifeName : partnerName}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Reveal & Actions */}
        <div className="space-y-2.5 pt-1">
          {revealed && (
            <div
              className={cn(
                "rounded-2xl border px-4 py-2.5 text-center text-sm font-bold",
                isMatch
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-gold/50 bg-amber-gold/12 text-foreground"
              )}
            >
              {isMatch
                ? isId
                  ? "SEHATI! Jawaban kalian sama! 💛✨"
                  : "MATCHED! You two think alike! 💛✨"
                : isId
                ? "Beda pilihan! Yuk bahas kenapa 😂"
                : "Different picks! Talk about why 😂"}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleRestart}>
              <RotateCcw className="h-3.5 w-3.5" />
              {isId ? "Ulang" : "Reset"}
            </Button>

            {revealed ? (
              <Button type="button" onClick={() => void handleNext()}>
                {index + 1 >= prompts.length
                  ? isId
                    ? "Lihat Hasil"
                    : "See Results"
                  : isId
                  ? "Lanjut →"
                  : "Next →"}
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void handleNext()}
              >
                <SkipForward className="h-3.5 w-3.5" />
                {isId ? "Lewati" : "Skip"}
              </Button>
            )}
          </div>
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
