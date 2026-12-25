"use client";

import React, { useCallback, useRef, useState } from "react";
import { Download, Eraser, Send, Shuffle } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import { DRAW_WORDS } from "@/lib/game-data/wave2-packs";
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

const COLORS = ["#2b221d", "#c88f2e", "#d86e88", "#3b82f6", "#16a34a", "#a855f7"];

export function DrawAndGuessGame() {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const profile = useCoupleProfile();
  const partnerName = currentPerson === "vinay" ? profile.wifeName : profile.husbandName;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [color, setColor] = useState(COLORS[0]);
  const [brush, setBrush] = useState(5);
  const [word, setWord] = useState(() => DRAW_WORDS[0]);
  const [showWord, setShowWord] = useState(true);
  const [guess, setGuess] = useState("");

  const drawSegment = useCallback(
    (x0: number, y0: number, x1: number, y1: number, c: string, w: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x0 * canvas.width, y0 * canvas.height);
      ctx.lineTo(x1 * canvas.width, y1 * canvas.height);
      ctx.stroke();
    },
    []
  );

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const room = useGameRoom({
    channelKey: "draw-and-guess",
    currentPerson,
    onEvent: (ev, data) => {
      if (ev === "stroke") {
        drawSegment(
          Number(data.x0),
          Number(data.y0),
          Number(data.x1),
          Number(data.y1),
          String(data.c ?? COLORS[0]),
          Number(data.w ?? 5)
        );
      } else if (ev === "clear") {
        clearCanvas();
      } else if (ev === "guess" && typeof data.text === "string") {
        toast(`${partnerName}: ${data.text}`);
      }
    },
  });

  const getNormPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPtRef.current = getNormPt(e);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPtRef.current) return;
    const pt = getNormPt(e);
    drawSegment(lastPtRef.current.x, lastPtRef.current.y, pt.x, pt.y, color, brush);
    room.sendEvent("stroke", {
      x0: lastPtRef.current.x,
      y0: lastPtRef.current.y,
      x1: pt.x,
      y1: pt.y,
      c: color,
      w: brush,
    });
    lastPtRef.current = pt;
  };

  const handleUp = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
  };

  const handleNewWord = () => {
    const next = DRAW_WORDS[Math.floor(Math.random() * DRAW_WORDS.length)];
    setWord(next);
    setShowWord(true);
    clearCanvas();
    room.sendEvent("clear");
    playGameSound("flip", soundEnabled);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `draw-${word.toLowerCase()}.png`;
    a.click();
  };

  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = guess.trim();
    if (!clean) return;
    setGuess("");
    room.sendEvent("guess", { text: clean });
    if (clean.toLowerCase() === word.toLowerCase()) {
      playGameSound("win", soundEnabled);
      toast.success(isId ? "BENAR! Hebat banget! 🎉" : "CORRECT! Awesome guess! 🎉");
      void logGameSessionSummaryAction({
        gameSlug: "draw-and-guess",
        summary: `Guessed drawing: ${word}`,
      });
    } else {
      toast(isId ? `Tebakan: "${clean}" — coba lagi!` : `Guess: "${clean}" — keep trying!`);
    }
  };

  return (
    <GameFrame
      title={isId ? "Gambar & Tebak" : "Draw and Guess"}
      emoji="🎨"
      rules={
        isId
          ? "Gambar kata rahasia di kanvas secara langsung! Goresanmu muncul live di layar pasanganmu."
          : "Sketch the secret word on the touch canvas — strokes sync live with your partner!"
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
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-3">
        {/* Word Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-gold/40 bg-amber-gold/12 px-3.5 py-2">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span>{isId ? "Kata:" : "Word:"}</span>
            <button
              type="button"
              onClick={() => setShowWord((s) => !s)}
              className="rounded-full bg-ink-fixed px-3 py-0.5 text-xs font-bold text-[#ffe3a3] cursor-pointer"
            >
              {showWord ? word : "Tap to peek"}
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <Button type="button" size="sm" variant="outline" onClick={handleNewWord}>
              <Shuffle className="h-3.5 w-3.5" />
              {isId ? "Kata Baru" : "New Word"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Live Touch Canvas */}
        <canvas
          ref={canvasRef}
          width={720}
          height={420}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerLeave={handleUp}
          style={{ touchAction: "none" }}
          className="w-full flex-1 rounded-3xl border-2 border-border bg-[#fffdf9] shadow-inner cursor-crosshair"
        />

        {/* Brush Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={cn(
                  "h-7 w-7 rounded-full border-2 cursor-pointer",
                  color === c ? "border-amber-gold scale-110" : "border-border"
                )}
                style={{ backgroundColor: c }}
                aria-label={`Color ${c}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {[3, 6, 12].map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setBrush(sz)}
                className={cn(
                  "inline-flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer",
                  brush === sz ? "border-amber-gold bg-amber-gold/20" : "border-border"
                )}
                aria-label={`Brush ${sz}`}
              >
                <span
                  className="rounded-full bg-foreground"
                  style={{ width: sz + 2, height: sz + 2 }}
                />
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                clearCanvas();
                room.sendEvent("clear");
              }}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-border px-2.5 text-xs font-semibold hover:text-rose-600 cursor-pointer"
            >
              <Eraser className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>

        {/* Guess Input */}
        <form onSubmit={handleGuessSubmit} className="flex gap-2">
          <input
            type="text"
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            placeholder={isId ? "Tebak gambarnya..." : "Type your guess..."}
            className="min-h-[42px] flex-1 rounded-full border border-input bg-paper px-4 text-[16px] sm:text-sm"
          />
          <Button type="submit" disabled={!guess.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </GameFrame>
  );
}
