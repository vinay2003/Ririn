"use client";

import React, { useEffect, useRef, useState } from "react";
import type { GameKind } from "@/lib/types";
import { cn } from "@/lib/utils";

export type WheelMode = "players" | "kind";
export type WheelResult = "vinay" | "ririn" | GameKind;

interface SpinWheelProps {
  mode: WheelMode;
  onSpinStart?: (result: WheelResult) => void;
  onLand: (result: WheelResult) => void;
  externalSpin?: { id: number; mode: WheelMode; result: WheelResult } | null;
  disabled?: boolean;
  centerLabel?: string;
  centerSublabel?: string;
  centerAvatar?: string;
  labelTruth?: string;
  labelDare?: string;
}

interface WheelSegment {
  value: WheelResult;
  label: string;
  color: string;
  text: string;
}

export function SpinWheel({
  mode,
  onSpinStart,
  onLand,
  externalSpin,
  disabled = false,
  centerLabel = "SPIN",
  centerSublabel,
  centerAvatar,
  labelTruth = "TRUTH",
  labelDare = "DARE",
}: SpinWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const lastExternalIdRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  const segments: WheelSegment[] =
    mode === "players"
      ? [
          { value: "vinay", label: "VINAY", color: "#2C2420", text: "#FFF6E4" },
          { value: "ririn", label: "RIRIN", color: "#EAB848", text: "#2B221D" },
          { value: "vinay", label: "VINAY", color: "#4A3B33", text: "#FFF6E4" },
          { value: "ririn", label: "RIRIN", color: "#F2C96B", text: "#2B221D" },
        ]
      : [
          { value: "truth", label: labelTruth, color: "#EAB848", text: "#2B221D" },
          { value: "dare", label: labelDare, color: "#D86E88", text: "#FFFFFF" },
          { value: "truth", label: labelTruth, color: "#F5E2B3", text: "#2B221D" },
          { value: "dare", label: labelDare, color: "#3A2B23", text: "#FFF6E4" },
          { value: "truth", label: labelTruth, color: "#EAB848", text: "#2B221D" },
          { value: "dare", label: labelDare, color: "#B85C78", text: "#FFFFFF" },
        ];

  const sliceAngle = 360 / segments.length;

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const spinTo = (result: WheelResult, emitStart: boolean) => {
    if (spinning) return;
    setSpinning(true);
    if (emitStart) onSpinStart?.(result);

    const matchingIndices = segments
      .map((seg, idx) => (seg.value === result ? idx : -1))
      .filter((idx) => idx >= 0);
    const pool = matchingIndices.length > 0 ? matchingIndices : [0];
    const targetIdx = pool[Math.floor(Math.random() * pool.length)];

    const wedgeCenterDeg = targetIdx * sliceAngle + sliceAngle / 2;
    const pointerOffset = (360 - wedgeCenterDeg) % 360;

    setRotation((prev) => {
      const currentMod = ((prev % 360) + 360) % 360;
      const delta = (pointerOffset - currentMod + 360) % 360;
      return prev + 360 * 5 + delta;
    });

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const waitMs = prefersReduced ? 120 : 3200;

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setSpinning(false);
      onLand(result);
    }, waitMs);
  };

  // Follow partner's live spin broadcast automatically!
  useEffect(() => {
    if (
      !externalSpin ||
      externalSpin.mode !== mode ||
      externalSpin.id === lastExternalIdRef.current
    ) {
      return;
    }
    lastExternalIdRef.current = externalSpin.id;
    const rafId = window.requestAnimationFrame(() => {
      spinTo(externalSpin.result, false);
    });
    return () => window.cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSpin, mode]);

  const handleClick = () => {
    if (disabled || spinning) return;
    const options: WheelResult[] =
      mode === "players" ? ["vinay", "ririn"] : ["truth", "dare"];
    const picked = options[Math.floor(Math.random() * options.length)];
    spinTo(picked, true);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative h-60 w-60 sm:h-72 sm:w-72">
        {/* Outer soft golden rim glow */}
        <div
          aria-hidden="true"
          className={cn(
            "absolute -inset-2 rounded-full transition-opacity duration-500",
            spinning
              ? "bg-amber-gold/25 blur-md opacity-100"
              : "bg-amber-gold/10 blur-sm opacity-75"
          )}
        />

        {/* Top pointer arrow */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 -top-3 z-20 -translate-x-1/2"
        >
          <div className="h-0 w-0 border-x-[12px] border-t-[20px] border-x-transparent border-t-[#2c2420] drop-shadow-md dark:border-t-[#ffe3a3]" />
        </div>

        {/* Spinning SVG Dish */}
        <svg
          viewBox="0 0 200 200"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning
              ? "transform 3.15s cubic-bezier(0.14, 0.98, 0.22, 1)"
              : "none",
          }}
          className="relative h-full w-full drop-shadow-xl"
        >
          <circle
            cx="100"
            cy="100"
            r="97"
            fill="none"
            stroke="#FFF9F0"
            strokeWidth="5"
          />
          {segments.map((seg, i) => {
            const startAngle = (i * sliceAngle - 90) * (Math.PI / 180);
            const endAngle = ((i + 1) * sliceAngle - 90) * (Math.PI / 180);
            const x1 = 100 + 94 * Math.cos(startAngle);
            const y1 = 100 + 94 * Math.sin(startAngle);
            const x2 = 100 + 94 * Math.cos(endAngle);
            const y2 = 100 + 94 * Math.sin(endAngle);
            const midAngle = (i * sliceAngle + sliceAngle / 2 - 90) * (Math.PI / 180);
            const tx = 100 + 60 * Math.cos(midAngle);
            const ty = 100 + 60 * Math.sin(midAngle);
            const rot = i * sliceAngle + sliceAngle / 2;
            const largeArc = sliceAngle > 180 ? 1 : 0;

            return (
              <g key={`${mode}-${i}`}>
                <path
                  d={`M100 100 L${x1} ${y1} A94 94 0 ${largeArc} 1 ${x2} ${y2} Z`}
                  fill={seg.color}
                  stroke="#FFF9F0"
                  strokeWidth="2.5"
                />
                <text
                  x={tx}
                  y={ty}
                  fill={seg.text}
                  fontSize={mode === "players" ? "13.5" : "11.5"}
                  fontWeight="800"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${rot}, ${tx}, ${ty})`}
                  style={{ letterSpacing: "0.09em" }}
                >
                  {seg.label}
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
          aria-label={mode === "players" ? "Spin to choose who goes first" : "Spin Truth or Dare"}
          className={cn(
            "absolute left-1/2 top-1/2 z-10 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center overflow-hidden rounded-full border-4 border-[#fffaf2] bg-[#2c2420] text-[#ffe3a3] shadow-2xl transition-transform cursor-pointer",
            !spinning && !disabled && "hover:scale-105 active:scale-95",
            (disabled || spinning) && "cursor-not-allowed opacity-90"
          )}
        >
          {centerAvatar && !spinning ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={centerAvatar}
                alt={centerSublabel ?? ""}
                className="absolute inset-0 h-full w-full object-cover object-top opacity-35"
              />
              <span className="relative text-xs font-extrabold uppercase tracking-wider text-white drop-shadow">
                {disabled ? "🔒" : centerLabel}
              </span>
              {centerSublabel && (
                <span className="relative mt-0.5 text-[9.5px] font-bold text-[#ffe3a3] drop-shadow">
                  {centerSublabel}
                </span>
              )}
            </>
          ) : (
            <>
              <span className="text-lg leading-none">
                {spinning ? "✨" : disabled ? "🔒" : "💛"}
              </span>
              <span className="mt-0.5 text-[10px] font-extrabold uppercase tracking-wider leading-none">
                {spinning ? "..." : disabled ? "WAIT" : centerLabel}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
