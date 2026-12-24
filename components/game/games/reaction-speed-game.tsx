"use client";

import React, { useEffect, useRef, useState } from "react";
import { RotateCcw, Zap } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCurrentPerson } from "@/components/avatar-context";
import { isHumanReactionMs } from "@/lib/game-rules/board-games";
import { logGameSessionSummaryAction } from "@/lib/actions/rooms";
import {
  GameFrame,
  playGameSound,
  readSoundPref,
  useGameRoom,
  writeSoundPref,
} from "@/components/game/engine";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Phase = "idle" | "waiting" | "go" | "too_soon" | "result";

export function ReactionSpeedGame() {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [phase, setPhase] = useState<Phase>("idle");
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const goAtRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);

  const room = useGameRoom({ channelKey: "reaction-speed", currentPerson });

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const startRound = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setPhase("waiting");
    setLastMs(null);
    const delay = 1400 + Math.floor(Math.random() * 3200);
    timerRef.current = window.setTimeout(() => {
      goAtRef.current = performance.now();
      setPhase("go");
      playGameSound("tick", soundEnabled);
    }, delay);
  };

  const handleTap = () => {
    if (phase === "idle" || phase === "result" || phase === "too_soon") {
      startRound();
      return;
    }
    if (phase === "waiting") {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setPhase("too_soon");
      playGameSound("error", soundEnabled);
      return;
    }
    if (phase === "go") {
      const ms = Math.round(performance.now() - goAtRef.current);
      if (!isHumanReactionMs(ms)) {
        setPhase("too_soon");
        return;
      }
      setLastMs(ms);
      const next = [...history, ms].slice(-5);
      setHistory(next);
      setPhase("result");
      playGameSound("done", soundEnabled);
      if (next.length === 5) {
        const avg = Math.round(next.reduce((a, b) => a + b, 0) / next.length);
        void logGameSessionSummaryAction({
          gameSlug: "reaction-speed",
          summary: `5-round avg ${avg}ms (best ${Math.min(...next)}ms)`,
        });
      }
    }
  };

  const bestMs = history.length > 0 ? Math.min(...history) : null;
  const avgMs =
    history.length > 0
      ? Math.round(history.reduce((a, b) => a + b, 0) / history.length)
      : null;

  return (
    <GameFrame
      title={isId ? "Adu Kecepatan Refleks" : "Reaction Speed"}
      emoji="⏱️"
      subtitle={bestMs ? `Best: ${bestMs}ms · Avg: ${avgMs}ms` : isId ? "5 ronde refleks" : "5 reflex rounds"}
      rules={
        isId
          ? "Tunggu sampai layar berubah EMAS, lalu ketuk secepat mungkin! Jangan curi start saat masih merah."
          : "Wait until the pad turns GOLD, then tap immediately! Tapping early counts as a false start."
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
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4">
        <button
          type="button"
          onPointerDown={handleTap}
          style={{ touchAction: "manipulation" }}
          className={cn(
            "flex min-h-[290px] flex-1 flex-col items-center justify-center gap-3 rounded-3xl border-2 p-6 text-center transition-colors select-none cursor-pointer",
            phase === "waiting"
              ? "border-rose-500 bg-rose-600 text-white"
              : phase === "go"
              ? "border-amber-200 bg-amber-gold text-ink-fixed"
              : phase === "too_soon"
              ? "border-rose-500/60 bg-rose-500/15 text-foreground"
              : "border-amber-gold/45 bg-paper-cream text-foreground"
          )}
        >
          <Zap className="h-10 w-10" />
          <p className="font-serif text-3xl font-bold">
            {phase === "idle" && (isId ? "Ketuk untuk Mulai" : "Tap to Start")}
            {phase === "waiting" && (isId ? "Tunggu Emas..." : "Wait for Gold...")}
            {phase === "go" && (isId ? "KETUK SEKARANG!" : "TAP NOW!")}
            {phase === "too_soon" && (isId ? "Terlalu Cepat! 😅" : "Too Soon! 😅")}
            {phase === "result" && `${lastMs} ms`}
          </p>
          <p className="text-xs opacity-80">
            {phase === "result" || phase === "too_soon"
              ? isId
                ? "Ketuk lagi untuk ronde selanjutnya"
                : "Tap again for next round"
              : phase === "idle"
              ? isId
                ? "Uji kecepatan reaksimu"
                : "Test how fast your reflexes are"
              : ""}
          </p>
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {history.map((ms, i) => (
              <span
                key={i}
                className="rounded-full border border-border bg-paper-cream px-2.5 py-1 font-mono text-xs font-semibold tabular-nums"
              >
                {ms}ms
              </span>
            ))}
          </div>
          {history.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setHistory([]);
                setLastMs(null);
                setPhase("idle");
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isId ? "Reset" : "Reset"}
            </Button>
          )}
        </div>
      </div>
    </GameFrame>
  );
}
