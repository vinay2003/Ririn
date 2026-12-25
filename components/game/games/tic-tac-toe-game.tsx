"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import {
  checkTttWinner,
  pickTttBotMove,
  type PlayerMark,
  type TttCell,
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

export function TicTacToeGame() {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const profile = useCoupleProfile();
  const partnerName = currentPerson === "vinay" ? profile.wifeName : profile.husbandName;

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [mode, setMode] = useState<Mode>("bot");
  const [board, setBoard] = useState<TttCell[]>(() => Array(9).fill(null));
  const [turn, setTurn] = useState<PlayerMark>("vinay");
  const [winLine, setWinLine] = useState<[number, number, number] | null>(null);
  const [scores, setScores] = useState({ vinay: 0, ririn: 0 });
  const [rounds, setRounds] = useState(0);
  const [result, setResult] = useState<GameResultSummary | null>(null);
  const [resultOpen, setResultOpen] = useState(false);
  const botTimerRef = useRef<number | null>(null);

  const finalize = useCallback(
    (winner: PlayerMark | "draw", nextScores: { vinay: number; ririn: number }, nextRounds: number) => {
      playGameSound(winner === "draw" ? "done" : "win", soundEnabled);
      setResult({
        gameSlug: "tic-tac-toe",
        titleEn: "Tic Tac Toe",
        titleId: "Tic Tac Toe",
        winnerKey: winner,
        vinayScore: nextScores.vinay,
        ririnScore: nextScores.ririn,
        roundsPlayed: nextRounds,
      });
      setResultOpen(true);
      void logGameSessionSummaryAction({
        gameSlug: "tic-tac-toe",
        winnerKey: winner === "draw" ? undefined : winner,
        summary: `Winner: ${winner} (${nextScores.vinay}-${nextScores.ririn})`,
      });
    },
    [soundEnabled]
  );

  const applyMove = useCallback(
    (idx: number, actor: PlayerMark, prevBoard: TttCell[]) => {
      if (prevBoard[idx] !== null) return false;
      const next = [...prevBoard];
      next[idx] = actor;
      setBoard(next);
      playGameSound("pop", soundEnabled);

      const outcome = checkTttWinner(next);
      if (outcome.winner) {
        setWinLine(outcome.line);
        const nextRounds = rounds + 1;
        const nextScores =
          outcome.winner === "draw"
            ? scores
            : { ...scores, [outcome.winner]: scores[outcome.winner] + 1 };
        setRounds(nextRounds);
        setScores(nextScores);
        finalize(outcome.winner, nextScores, nextRounds);
      } else {
        setTurn(actor === "vinay" ? "ririn" : "vinay");
      }
      return true;
    },
    [finalize, rounds, scores, soundEnabled]
  );

  const room = useGameRoom({
    channelKey: "tic-tac-toe",
    currentPerson,
    onEvent: (ev, data) => {
      if (ev === "move" && typeof data.idx === "number" && (data.actor === "vinay" || data.actor === "ririn")) {
        applyMove(data.idx, data.actor, board);
      } else if (ev === "reset") {
        setBoard(Array(9).fill(null));
        setWinLine(null);
        setTurn("vinay");
        setResultOpen(false);
      }
    },
  });

  useEffect(() => {
    if (mode !== "bot" || turn !== "ririn" || resultOpen) return;
    if (checkTttWinner(board).winner) return;
    botTimerRef.current = window.setTimeout(() => {
      const botIdx = pickTttBotMove(board, "ririn");
      if (botIdx >= 0) applyMove(botIdx, "ririn", board);
    }, 450);
    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, [applyMove, board, mode, resultOpen, turn]);

  const handleCellTap = (idx: number) => {
    if (resultOpen || board[idx] !== null || checkTttWinner(board).winner) return;
    if (mode === "bot" && turn !== "vinay") return;
    if (mode === "online" && turn !== currentPerson) return;

    const ok = applyMove(idx, turn, board);
    if (ok && mode === "online") {
      room.sendEvent("move", { idx, actor: turn });
    }
  };

  const handleReset = (nextMode = mode) => {
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    setMode(nextMode);
    setBoard(Array(9).fill(null));
    setWinLine(null);
    setTurn("vinay");
    setResultOpen(false);
    if (nextMode === "online") room.sendEvent("reset");
  };

  return (
    <GameFrame
      title="Tic Tac Toe"
      emoji="⭕"
      subtitle={`🤍 ${scores.vinay} · 💛 ${scores.ririn}`}
      rules={
        isId
          ? `Susun 3 simbol (🤍 ${profile.husbandName} atau 💛 ${profile.wifeName}) lurus mendatar, tegak, atau miring!`
          : "Line up 3 matching hearts horizontally, vertically, or diagonally to win!"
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
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5">
        <div className="flex flex-wrap justify-center gap-1.5">
          {(["bot", "local", "online"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleReset(m)}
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

        <div className="grid w-full max-w-[330px] grid-cols-3 gap-2.5">
          {board.map((cell, idx) => {
            const isWin = winLine?.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleCellTap(idx)}
                aria-label={`Cell ${idx + 1}`}
                className={cn(
                  "flex aspect-square items-center justify-center rounded-3xl border-2 text-4xl transition-all cursor-pointer active:scale-95",
                  isWin
                    ? "border-amber-gold bg-amber-gold/25 scale-[1.03]"
                    : cell
                    ? "border-border bg-paper-cream"
                    : "border-border bg-card hover:border-amber-gold/70"
                )}
              >
                {cell === "vinay" ? "🤍" : cell === "ririn" ? "💛" : ""}
              </button>
            );
          })}
        </div>

        <Button type="button" variant="outline" size="sm" onClick={() => handleReset()}>
          <RotateCcw className="h-3.5 w-3.5" />
          {isId ? "Ulang Papan" : "Reset Board"}
        </Button>
      </div>

      <GameResultsModal
        result={result}
        open={resultOpen}
        onOpenChange={setResultOpen}
        onRematch={() => handleReset()}
      />
    </GameFrame>
  );
}
