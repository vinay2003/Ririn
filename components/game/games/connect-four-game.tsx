"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import {
  C4_COLS,
  checkC4Winner,
  createC4Board,
  dropC4Disc,
  pickC4BotCol,
  type C4Cell,
  type PlayerMark,
} from "@/lib/game-rules/board-games";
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

type Mode = "bot" | "local" | "online";

export function ConnectFourGame() {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const profile = useCoupleProfile();
  const partnerName = currentPerson === "vinay" ? profile.wifeName : profile.husbandName;

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [mode, setMode] = useState<Mode>("bot");
  const [board, setBoard] = useState<C4Cell[][]>(() => createC4Board());
  const [turn, setTurn] = useState<PlayerMark>("vinay");
  const [winCells, setWinCells] = useState<Array<[number, number]>>([]);
  const [scores, setScores] = useState({ vinay: 0, ririn: 0 });
  const [result, setResult] = useState<GameResultSummary | null>(null);
  const [resultOpen, setResultOpen] = useState(false);
  const botRef = useRef<number | null>(null);

  const dropInColumn = useCallback(
    (col: number, actor: PlayerMark, prevBoard: C4Cell[][]) => {
      const moved = dropC4Disc(prevBoard, col, actor);
      if (!moved) return false;
      setBoard(moved.board);
      playGameSound("pop", soundEnabled);

      const check = checkC4Winner(moved.board);
      if (check.winner) {
        setWinCells(check.cells);
        const nextScores =
          check.winner === "draw"
            ? scores
            : { ...scores, [check.winner]: scores[check.winner] + 1 };
        setScores(nextScores);
        setResult({
          gameSlug: "connect-four",
          titleEn: "Connect Four",
          titleId: "Sambung Empat",
          winnerKey: check.winner,
          vinayScore: nextScores.vinay,
          ririnScore: nextScores.ririn,
          roundsPlayed: nextScores.vinay + nextScores.ririn || 1,
        });
        setResultOpen(true);
        playGameSound(check.winner === "draw" ? "done" : "win", soundEnabled);
        void logGameSessionSummaryAction({
          gameSlug: "connect-four",
          winnerKey: check.winner === "draw" ? undefined : check.winner,
          summary: `Winner: ${check.winner}`,
        });
      } else {
        setTurn(actor === "vinay" ? "ririn" : "vinay");
      }
      return true;
    },
    [scores, soundEnabled]
  );

  const room = useGameRoom({
    channelKey: "connect-four",
    currentPerson,
    onEvent: (ev, data) => {
      if (ev === "drop" && typeof data.col === "number" && (data.actor === "vinay" || data.actor === "ririn")) {
        dropInColumn(data.col, data.actor, board);
      } else if (ev === "reset") {
        setBoard(createC4Board());
        setWinCells([]);
        setTurn("vinay");
        setResultOpen(false);
      }
    },
  });

  useEffect(() => {
    if (mode !== "bot" || turn !== "ririn" || resultOpen) return;
    if (checkC4Winner(board).winner) return;
    botRef.current = window.setTimeout(() => {
      const col = pickC4BotCol(board, "ririn");
      if (col >= 0) dropInColumn(col, "ririn", board);
    }, 500);
    return () => {
      if (botRef.current) window.clearTimeout(botRef.current);
    };
  }, [board, dropInColumn, mode, resultOpen, turn]);

  const handleCol = (col: number) => {
    if (resultOpen || checkC4Winner(board).winner) return;
    if (mode === "bot" && turn !== "vinay") return;
    if (mode === "online" && turn !== currentPerson) return;

    const ok = dropInColumn(col, turn, board);
    if (ok && mode === "online") room.sendEvent("drop", { col, actor: turn });
  };

  const reset = (nextMode = mode) => {
    if (botRef.current) window.clearTimeout(botRef.current);
    setMode(nextMode);
    setBoard(createC4Board());
    setWinCells([]);
    setTurn("vinay");
    setResultOpen(false);
    if (nextMode === "online") room.sendEvent("reset");
  };

  const isWinningCell = (r: number, c: number) =>
    winCells.some(([wr, wc]) => wr === r && wc === c);

  return (
    <GameFrame
      title={isId ? "Sambung Empat" : "Connect Four"}
      emoji="🔴"
      subtitle={`🤍 ${scores.vinay} · 💛 ${scores.ririn}`}
      rules={
        isId
          ? "Ketuk kolom untuk menjatuhkan koin. Sambung 4 mendatar, tegak, atau miring untuk menang!"
          : "Tap any column to drop your disc. Connect 4 horizontally, vertically, or diagonally to win!"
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
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-4">
        <div className="flex flex-wrap justify-center gap-1.5">
          {(["bot", "local", "online"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => reset(m)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer",
                mode === m
                  ? "border-ink-fixed bg-ink-fixed text-cream-fixed"
                  : "border-border bg-paper-cream text-muted-foreground"
              )}
            >
              {m === "bot" ? "Solo vs Bot" : m === "local" ? (isId ? "1 HP Berdua" : "Pass & Play") : "Live Online"}
            </button>
          ))}
        </div>

        <TurnIndicator
          activeKey={turn}
          isMyTurn={mode === "online" ? turn === currentPerson : true}
          name={turn === "ririn" ? profile.wifeName : profile.husbandName}
        />

        {/* 7x6 Gravity Board */}
        <div className="w-full rounded-3xl border border-amber-gold/40 bg-ink-fixed p-2.5 shadow-xl sm:p-3">
          <div className="mb-1.5 grid grid-cols-7 gap-1.5">
            {Array.from({ length: C4_COLS }).map((_, c) => (
              <button
                key={c}
                type="button"
                disabled={resultOpen || board[0][c] !== null}
                onClick={() => handleCol(c)}
                aria-label={`Drop in column ${c + 1}`}
                className="flex h-7 items-center justify-center rounded-full bg-white/10 text-[11px] font-bold text-[#ffe3a3] transition-colors hover:bg-amber-gold hover:text-ink-fixed disabled:opacity-25 cursor-pointer"
              >
                ↓
              </button>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {board.map((row, r) =>
              row.map((cell, c) => (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCol(c)}
                  aria-label={`Row ${r + 1} Column ${c + 1}`}
                  className={cn(
                    "aspect-square w-full rounded-full border-2 transition-all duration-200 cursor-pointer",
                    cell === "vinay"
                      ? "border-rose-200 bg-rose-500 shadow-inner"
                      : cell === "ririn"
                      ? "border-amber-100 bg-amber-gold shadow-inner"
                      : "border-white/10 bg-[#1a1412] hover:bg-white/10",
                    isWinningCell(r, c) && "ring-4 ring-emerald-400 scale-105"
                  )}
                />
              ))
            )}
          </div>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={() => reset()}>
          <RotateCcw className="h-3.5 w-3.5" />
          {isId ? "Ulang Papan" : "Reset Board"}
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
