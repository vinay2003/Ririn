"use client";

import React, { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCurrentPerson } from "@/components/avatar-context";
import { evaluateNumberGuess, pickSecureInt } from "@/lib/game-rules/board-games";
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

export function NumberGuessGame() {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [maxNum, setMaxNum] = useState(100);
  const [secret, setSecret] = useState(() => 1 + Math.floor(Math.random() * 100));
  const [low, setLow] = useState(1);
  const [high, setHigh] = useState(100);
  const [input, setInput] = useState("");
  const [guesses, setGuesses] = useState<Array<{ val: number; hint: string }>>([]);
  const [result, setResult] = useState<GameResultSummary | null>(null);
  const [resultOpen, setResultOpen] = useState(false);

  const room = useGameRoom({ channelKey: "number-guess-battle", currentPerson });

  const reset = (nextMax = maxNum) => {
    setMaxNum(nextMax);
    setSecret(pickSecureInt(1, nextMax));
    setLow(1);
    setHigh(nextMax);
    setInput("");
    setGuesses([]);
    setResultOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(input);
    if (!Number.isInteger(val) || val < 1 || val > maxNum) return;
    setInput("");

    const hintKey = evaluateNumberGuess(secret, val);
    const label =
      hintKey === "exact"
        ? isId
          ? "TEPAT! 🎉"
          : "EXACT! 🎉"
        : hintKey === "hot_higher"
        ? isId
          ? "🔥 Dekat! Lebih Tinggi ↑"
          : "🔥 Hot! Go Higher ↑"
        : hintKey === "hot_lower"
        ? isId
          ? "🔥 Dekat! Lebih Rendah ↓"
          : "🔥 Hot! Go Lower ↓"
        : hintKey === "higher"
        ? isId
          ? "Lebih Tinggi ↑"
          : "Higher ↑"
        : isId
        ? "Lebih Rendah ↓"
        : "Lower ↓";

    if (hintKey === "higher" || hintKey === "hot_higher") {
      setLow((l) => Math.max(l, val + 1));
    } else if (hintKey === "lower" || hintKey === "hot_lower") {
      setHigh((h) => Math.min(h, val - 1));
    }

    const next = [{ val, hint: label }, ...guesses];
    setGuesses(next);

    if (hintKey === "exact") {
      const score = Math.max(10, 100 - (next.length - 1) * 10);
      setResult({
        gameSlug: "number-guess-battle",
        titleEn: "Number Guess Battle",
        titleId: "Duel Tebak Angka",
        winnerKey: currentPerson,
        vinayScore: currentPerson === "vinay" ? score : 0,
        ririnScore: currentPerson === "ririn" ? score : 0,
        roundsPlayed: next.length,
        highlightNote: `${secret} in ${next.length} guesses!`,
      });
      setResultOpen(true);
      playGameSound("win", soundEnabled);
      void logGameSessionSummaryAction({
        gameSlug: "number-guess-battle",
        winnerKey: currentPerson,
        summary: `Guessed ${secret} in ${next.length} tries`,
      });
    } else {
      playGameSound("pop", soundEnabled);
    }
  };

  const rangeStartPct = ((low - 1) / maxNum) * 100;
  const rangeWidthPct = Math.max(4, ((high - low + 1) / maxNum) * 100);

  return (
    <GameFrame
      title={isId ? "Duel Tebak Angka" : "Number Guess Battle"}
      emoji="🔢"
      subtitle={`1 – ${maxNum} · ${guesses.length} ${isId ? "tebakan" : "guesses"}`}
      rules={
        isId
          ? "Tebak angka rahasia menggunakan petunjuk Lebih Tinggi / Lebih Rendah. Dekat (±5) ditandai 🔥!"
          : "Crack the secret number using Higher / Lower clues. Within ±5 lights up 🔥 Hot!"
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
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4">
        <div className="flex justify-center gap-1.5">
          {[50, 100, 500].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => reset(m)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer ${
                maxNum === m
                  ? "border-ink-fixed bg-ink-fixed text-cream-fixed"
                  : "border-border bg-paper-cream text-muted-foreground"
              }`}
            >
              1–{m}
            </button>
          ))}
        </div>

        {/* Dynamic Shrinking Range Bar */}
        <div className="rounded-2xl border border-border bg-paper-cream/75 p-4 text-center space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">
            {isId ? "Rentang Kemungkinan" : "Active Range"}: <strong className="text-foreground">{low} – {high}</strong>
          </p>
          <div className="relative h-3 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="absolute top-0 bottom-0 rounded-full bg-amber-gold transition-all duration-300"
              style={{ left: `${rangeStartPct}%`, width: `${rangeWidthPct}%` }}
            />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="number"
            min={1}
            max={maxNum}
            required
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`1 - ${maxNum}`}
            className="min-h-[46px] flex-1 rounded-full border border-input bg-paper px-4 text-center font-mono text-lg font-bold"
          />
          <Button type="submit" disabled={!input.trim()}>
            {isId ? "Tebak" : "Guess"}
          </Button>
        </form>

        <div className="pane-scroll max-h-[220px] flex-1 space-y-1.5 overflow-y-auto pr-1">
          {guesses.map((g, i) => (
            <div
              key={i}
              className="flex items-center justify-between rounded-xl border border-border bg-card/80 px-3.5 py-2 text-xs font-semibold"
            >
              <span className="font-mono text-sm">#{g.val}</span>
              <span>{g.hint}</span>
            </div>
          ))}
        </div>

        <Button type="button" variant="outline" size="sm" onClick={() => reset()}>
          <RotateCcw className="h-3.5 w-3.5" />
          {isId ? "Angka Baru" : "New Secret Number"}
        </Button>
      </div>

      <GameResultsModal
        result={result}
        open={resultOpen}
        onOpenChange={setResultOpen}
        onRematch={() => reset()}
      />
    </GameFrame>
  );
}
