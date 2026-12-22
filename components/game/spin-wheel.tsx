"use client";

import React, { useEffect, useRef, useState } from "react";
import type { GameKind } from "@/lib/types";
import { cn } from "@/lib/utils";

interface SpinWheelProps {
  onLand: (result: GameKind) => void;
  onSpinStart?: (result: GameKind) => void;
  externalSpin?: { id: number; result: GameKind } | null;
  disabled?: boolean;
  labelTruth?: string;
  labelDare?: string;
}

const SEGMENTS: Array<{ kind: GameKind; color: string; text: string }> = [
  { kind: "truth", color: "#EAB848", text: "#2B221D" },
  { kind: "dare", color: "#D86E88", text: "#FFFFFF" },
  { kind: "truth", color: "#F4E2B8", text: "#2B221D" },
  { kind: "dare", color: "#3A2B23", text: "#FFF6E4" },
  { kind: "truth", color: "#EAB848", text: "#2B221D" },
  { kind: "dare", color: "#B85C78", text: "#FFFFFF" },
];

export function SpinWheel({
  onLand,
  onSpinStart,
  externalSpin,
  disabled = false,
  labelTruth = "TRUTH",
  labelDare = "DARE",
}: SpinWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const lastExternalIdRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const spinTo = (result: GameKind, emitStart: boolean) => {
    if (spinning) return;
    setSpinning(true);
    if (emitStart) onSpinStart?.(result);

    // Pick one of the 3 matching wedges (even = truth, odd = dare)
    const matchingIndices = result === "truth" ? [0, 2, 4] : [1, 3, 5];
    const targetIdx =
      matchingIndices[Math.floor(Math.random() * matchingIndices.length)];
    const wedgeCenterDeg = targetIdx * 60 + 30;
    const pointerOffset = (360 - wedgeCenterDeg) % 360;

    setRotation((prev) => {
      const currentMod = ((prev % 360) + 360) % 360;
      const delta = ((pointerOffset - currentMod) + 360) % 360;
      // Always spin 4 full turns for exciting anticipation!
      return prev + 360 * 4 + delta;
    });

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const waitMs = prefersReduced ? 80 : 2800;

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setSpinning(false);
      onLand(result);
    }, waitMs);
  };

  // Follow partner's live spin broadcast automatically!
  useEffect(() => {
    if (!externalSpin || externalSpin.id === lastExternalIdRef.current) return;
    lastExternalIdRef.current = externalSpin.id;
    queueMicrotask(() => spinTo(externalSpin.result, false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSpin]);

  const handleClick = () => {
    if (disabled || spinning) return;
    const picked: GameKind = Math.random() < 0.5 ? "truth" : "dare";
    spinTo(picked, true);
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-44 w-44 sm:h-48 sm:w-48">
        {/* Top pointer arrow */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 -top-2 z-20 -translate-x-1/2"
        >
          <div className="h-0 w-0 border-x-[9px] border-t-[16px] border-x-transparent border-t-espresso drop-shadow-sm dark:border-t-[#ffe3a3]" />
        </div>

        {/* Spinning SVG Wheel */}
        <svg
          viewBox="0 0 200 200"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning
              ? "transform 2.75s cubic-bezier(0.16, 1, 0.3, 1)"
              : "none",
          }}
          className="h-full w-full drop-shadow-lg"
        >
          <circle
            cx="100"
            cy="100"
            r="96"
            fill="none"
            stroke="#FFF9F0"
            strokeWidth="5"
          />
          {SEGMENTS.map((seg, i) => {
            const startAngle = (i * 60 - 90) * (Math.PI / 180);
            const endAngle = ((i + 1) * 60 - 90) * (Math.PI / 180);
            const x1 = 100 + 93 * Math.cos(startAngle);
            const y1 = 100 + 93 * Math.sin(startAngle);
            const x2 = 100 + 93 * Math.cos(endAngle);
            const y2 = 100 + 93 * Math.sin(endAngle);
            const midAngle = (i * 60 + 30 - 90) * (Math.PI / 180);
            const tx = 100 + 58 * Math.cos(midAngle);
            const ty = 100 + 58 * Math.sin(midAngle);
            const rot = i * 60 + 30;
            return (
              <g key={i}>
                <path
                  d={`M100 100 L${x1} ${y1} A93 93 0 0 1 ${x2} ${y2} Z`}
                  fill={seg.color}
                  stroke="#FFF9F0"
                  strokeWidth="2"
                />
                <text
                  x={tx}
                  y={ty}
                  fill={seg.text}
                  fontSize="12"
                  fontWeight="800"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${rot}, ${tx}, ${ty})`}
                  style={{ letterSpacing: "0.08em" }}
                >
                  {seg.kind === "truth" ? labelTruth : labelDare}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Center Spin Dish Button */}
        <button
          type="button"
          onClick={handleClick}
          disabled={disabled || spinning}
          aria-label="Spin Truth or Dare wheel"
          className={cn(
            "absolute left-1/2 top-1/2 z-10 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-4 border-[#fffaf2] bg-[#2c2420] text-[10px] font-bold uppercase tracking-wider text-[#ffe3a3] shadow-lg transition-transform cursor-pointer",
            !spinning && !disabled && "hover:scale-105 active:scale-95",
            (disabled || spinning) && "opacity-90"
          )}
        >
          <span className="text-sm leading-none">💛</span>
          <span className="mt-0.5 leading-none">{spinning ? "..." : "SPIN"}</span>
        </button>
      </div>
    </div>
  );
}
