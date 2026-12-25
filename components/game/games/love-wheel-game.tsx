"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { Gift, Plus, Sparkles, Trash2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import { DEFAULT_LOVE_WHEEL_SLICES } from "@/lib/game-data/wave1-packs";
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

interface SliceItem {
  id: string;
  label: string;
  color: string;
  text: string;
}

const SLICE_COLORS = [
  { color: "#EAB848", text: "#2B221D" },
  { color: "#C26D7A", text: "#FFFFFF" },
  { color: "#635699", text: "#FFFFFF" },
  { color: "#5E8268", text: "#FFFFFF" },
  { color: "#2C2420", text: "#FFE3A3" },
  { color: "#F4E2B8", text: "#2B221D" },
];

export function LoveWheelGame() {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const currentPerson = useCurrentPerson();
  const profile = useCoupleProfile();
  const partnerName = currentPerson === "vinay" ? profile.wifeName : profile.husbandName;

  const [soundEnabled, setSoundEnabled] = useState(readSoundPref);
  const [slices, setSlices] = useState<SliceItem[]>(() =>
    DEFAULT_LOVE_WHEEL_SLICES.map((s) => ({
      id: s.id,
      label: isId ? s.labelId : s.labelEn,
      color: s.color,
      text: s.text,
    }))
  );
  const [newSlice, setNewSlice] = useState("");
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [landed, setLanded] = useState<SliceItem | null>(null);
  const timerRef = useRef<number | null>(null);

  const spinToIndex = useCallback(
    (targetIdx: number, broadcastResult: boolean, sendEvent?: (e: string, d: Record<string, unknown>) => void) => {
      if (spinning || slices.length < 2) return;
      setSpinning(true);
      setLanded(null);
      playGameSound("flip", soundEnabled);

      const safeIdx = Math.max(0, Math.min(slices.length - 1, targetIdx));
      const sliceAngle = 360 / slices.length;
      const wedgeCenter = safeIdx * sliceAngle + sliceAngle / 2;
      const pointerOffset = (360 - wedgeCenter) % 360;

      setRotation((prev) => {
        const curMod = ((prev % 360) + 360) % 360;
        const delta = (pointerOffset - curMod + 360) % 360;
        return prev + 360 * 5 + delta;
      });

      if (broadcastResult && sendEvent) {
        sendEvent("wheel", { index: safeIdx });
      }

      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setSpinning(false);
        const winner = slices[safeIdx];
        setLanded(winner);
        playGameSound("win", soundEnabled);
        void logGameSessionSummaryAction({
          gameSlug: "spin-love-wheel",
          summary: `Landed on: ${winner.label}`,
        });
      }, 3100);
    },
    [slices, soundEnabled, spinning]
  );

  const room = useGameRoom({
    channelKey: "spin-love-wheel",
    currentPerson,
    onEvent: (ev, data) => {
      if (ev === "wheel" && typeof data.index === "number") {
        spinToIndex(data.index, false);
      }
    },
  });

  const handleSpin = () => {
    const idx = Math.floor(Math.random() * slices.length);
    spinToIndex(idx, true, room.sendEvent);
  };

  const handleAddSlice = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSlice.trim();
    if (!clean || slices.length >= 12) return;
    const palette = SLICE_COLORS[slices.length % SLICE_COLORS.length];
    setSlices((prev) => [
      ...prev,
      { id: `c-${Date.now()}`, label: clean.slice(0, 18), ...palette },
    ]);
    setNewSlice("");
  };

  const sliceAngle = 360 / slices.length;

  return (
    <GameFrame
      title={isId ? "Roda Cinta" : "Spin the Love Wheel"}
      emoji="🎡"
      rules={
        isId
          ? "Putar roda untuk ide kencan, traktiran, atau tantangan manis. Tambahkan sendiri sampai 12 pilihan!"
          : "Spin for sweet date ideas, voice challenges, or treats. Customize up to 12 slices!"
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
      <div className="mx-auto grid w-full max-w-4xl items-center gap-6 lg:grid-cols-[1fr_300px]">
        {/* Wheel Column */}
        <div className="flex flex-col items-center gap-4">
          <div className="relative h-64 w-64 sm:h-72 sm:w-72">
            <div
              aria-hidden="true"
              className="absolute left-1/2 -top-3 z-20 -translate-x-1/2"
            >
              <div className="h-0 w-0 border-x-[12px] border-t-[20px] border-x-transparent border-t-ink-fixed drop-shadow-md dark:border-t-[#ffe3a3]" />
            </div>

            <svg
              viewBox="0 0 200 200"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning
                  ? "transform 3.05s cubic-bezier(0.14, 0.98, 0.22, 1)"
                  : "none",
              }}
              className="h-full w-full drop-shadow-xl"
            >
              <circle cx="100" cy="100" r="97" fill="none" stroke="#FFF9F0" strokeWidth="5" />
              {slices.map((s, i) => {
                const start = (i * sliceAngle - 90) * (Math.PI / 180);
                const end = ((i + 1) * sliceAngle - 90) * (Math.PI / 180);
                const x1 = 100 + 94 * Math.cos(start);
                const y1 = 100 + 94 * Math.sin(start);
                const x2 = 100 + 94 * Math.cos(end);
                const y2 = 100 + 94 * Math.sin(end);
                const mid = (i * sliceAngle + sliceAngle / 2 - 90) * (Math.PI / 180);
                const tx = 100 + 60 * Math.cos(mid);
                const ty = 100 + 60 * Math.sin(mid);
                const rot = i * sliceAngle + sliceAngle / 2;
                return (
                  <g key={s.id}>
                    <path
                      d={`M100 100 L${x1} ${y1} A94 94 0 ${sliceAngle > 180 ? 1 : 0} 1 ${x2} ${y2} Z`}
                      fill={s.color}
                      stroke="#FFF9F0"
                      strokeWidth="2"
                    />
                    <text
                      x={tx}
                      y={ty}
                      fill={s.text}
                      fontSize="9"
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${rot}, ${tx}, ${ty})`}
                    >
                      {s.label.slice(0, 14)}
                    </text>
                  </g>
                );
              })}
            </svg>

            <button
              type="button"
              disabled={spinning || slices.length < 2}
              onClick={handleSpin}
              className={cn(
                "absolute left-1/2 top-1/2 z-10 flex h-18 w-18 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-4 border-cream-fixed bg-ink-fixed text-xs font-extrabold text-[#ffe3a3] shadow-xl transition-transform cursor-pointer",
                !spinning && "hover:scale-105 active:scale-95"
              )}
            >
              {spinning ? "..." : "SPIN"}
            </button>
          </div>

          {landed && (
            <div className="w-full max-w-sm rounded-2xl border border-amber-gold/60 bg-amber-gold/15 p-4 text-center space-y-2">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-gold">
                <Sparkles className="h-3.5 w-3.5" />
                {isId ? "Hasil Putaran!" : "You Landed On"}
              </p>
              <p className="font-serif text-2xl font-bold text-foreground">
                {landed.label}
              </p>
              <div className="flex justify-center gap-2 pt-1">
                <Button asChild size="sm" variant="outline">
                  <Link href="/treats">
                    <Gift className="h-3.5 w-3.5" />
                    {isId ? "Buka Surprises" : "Open Treats"}
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Custom Slice Editor */}
        <aside className="space-y-3 rounded-2xl border border-border bg-paper-cream/70 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {isId ? "Daftar Pilihan" : "Wheel Slices"} ({slices.length}/12)
          </p>

          <div className="pane-scroll max-h-[220px] space-y-1.5 overflow-y-auto pr-1">
            {slices.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-paper px-3 py-1.5 text-xs"
              >
                <span className="inline-flex items-center gap-2 truncate font-medium">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.label}
                </span>
                {slices.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setSlices((prev) => prev.filter((x) => x.id !== s.id))}
                    className="text-muted-foreground hover:text-rose-600 cursor-pointer"
                    aria-label="Remove slice"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAddSlice} className="flex gap-1.5">
            <input
              type="text"
              value={newSlice}
              onChange={(e) => setNewSlice(e.target.value)}
              maxLength={18}
              placeholder={isId ? "Tambah pilihan..." : "Add custom slice..."}
              className="min-h-[38px] min-w-0 flex-1 rounded-full border border-input bg-paper px-3 text-[16px] sm:text-xs"
            />
            <Button type="submit" size="sm" disabled={!newSlice.trim() || slices.length >= 12}>
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </form>
        </aside>
      </div>
    </GameFrame>
  );
}
