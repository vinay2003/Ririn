"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw, Send } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import { WORD_CHAIN_STARTERS } from "@/lib/game-data/wave2-packs";
import { logGameSessionSummaryAction } from "@/lib/actions/rooms";
import {
  CountdownTimer,
  GameFrame,
  TurnIndicator,
  playGameSound,
  readSoundPref,
  useGameRoom,
  writeSoundPref,
} from "@/components/game/engine";
import { Button } from "@/components/ui/button";

export function WordAssociationGame() {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const profile = useCoupleProfile();
  const partnerName = currentPerson === "vinay" ? profile.wifeName : profile.husbandName;

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [chain, setChain] = useState<string[]>([WORD_CHAIN_STARTERS[0]]);
  const [turn, setTurn] = useState<"vinay" | "ririn">("vinay");
  const [word, setWord] = useState("");
  const [timeLeft, setTimeLeft] = useState(7);
  const [bestChain, setBestChain] = useState(1);
  const [busted, setBusted] = useState(false);

  const room = useGameRoom({
    channelKey: "word-association",
    currentPerson,
    onEvent: (ev, data) => {
      if (ev === "word" && typeof data.w === "string") {
        setChain((prev) => [...prev, data.w as string]);
        setTurn((t) => (t === "vinay" ? "ririn" : "vinay"));
        setTimeLeft(7);
        setBusted(false);
      } else if (ev === "reset" && typeof data.starter === "string") {
        setChain([data.starter]);
        setTurn("vinay");
        setTimeLeft(7);
        setBusted(false);
      }
    },
  });

  useEffect(() => {
    if (busted) return;
    if (timeLeft <= 0) {
      playGameSound("error", soundEnabled);
      if (chain.length >= 3) {
        void logGameSessionSummaryAction({
          gameSlug: "word-association",
          summary: `Chain length: ${chain.length} words`,
        });
      }
      queueMicrotask(() => setBusted(true));
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [busted, chain.length, soundEnabled, timeLeft]);

  const handleAddWord = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = word.trim();
    if (!clean || busted) return;
    if (chain.some((w) => w.toLowerCase() === clean.toLowerCase())) {
      toast.error(isId ? "Kata sudah dipakai!" : "Word already used!");
      playGameSound("error", soundEnabled);
      return;
    }
    const nextChain = [...chain, clean];
    setChain(nextChain);
    setBestChain((b) => Math.max(b, nextChain.length));
    setWord("");
    setTurn((t) => (t === "vinay" ? "ririn" : "vinay"));
    setTimeLeft(7);
    playGameSound("pop", soundEnabled);
    room.sendEvent("word", { w: clean });
  };

  const reset = () => {
    const starter = WORD_CHAIN_STARTERS[Math.floor(Math.random() * WORD_CHAIN_STARTERS.length)];
    setChain([starter]);
    setTurn("vinay");
    setTimeLeft(7);
    setBusted(false);
    setWord("");
    room.sendEvent("reset", { starter });
  };

  return (
    <GameFrame
      title={isId ? "Sambung Kata" : "Word Association"}
      emoji="🔗"
      subtitle={`${chain.length} words · Best: ${bestChain}`}
      rules={
        isId
          ? "Ketik kata yang berhubungan dalam 7 detik tanpa mengulang kata sebelumnya!"
          : "Type a related word before the 7-second clock hits zero — no repeats allowed!"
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
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <TurnIndicator
            activeKey={turn}
            isMyTurn={true}
            name={turn === "ririn" ? profile.wifeName : profile.husbandName}
          />
          <Button type="button" variant="outline" size="sm" onClick={reset}>
            <RotateCcw className="h-3.5 w-3.5" />
            {isId ? "Baru" : "New"}
          </Button>
        </div>

        <CountdownTimer secondsLeft={timeLeft} totalSeconds={7} />

        <div className="flex flex-1 flex-wrap content-start gap-2 overflow-y-auto rounded-3xl border border-border bg-paper-cream/70 p-4">
          {chain.map((w, i) => (
            <span
              key={`${w}-${i}`}
              className="rounded-full border border-amber-gold/45 bg-paper px-3.5 py-1.5 text-sm font-semibold text-foreground shadow-sm"
            >
              {w}
            </span>
          ))}
        </div>

        {busted ? (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/12 p-4 text-center space-y-2">
            <p className="font-serif text-lg font-bold">
              {isId ? `Waktu habis! Rantai: ${chain.length} kata` : `Time's up! Chain: ${chain.length} words`}
            </p>
            <Button type="button" onClick={reset}>
              {isId ? "Main Lagi" : "Play Again"}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleAddWord} className="flex gap-2">
            <input
              type="text"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              placeholder={isId ? "Kata selanjutnya..." : "Next related word..."}
              className="min-h-[44px] flex-1 rounded-full border border-input bg-paper px-4 text-[16px] sm:text-sm"
            />
            <Button type="submit" disabled={!word.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        )}
      </div>
    </GameFrame>
  );
}
