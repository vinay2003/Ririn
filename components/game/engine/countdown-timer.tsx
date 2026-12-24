"use client";

import React from "react";
import { Timer } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export function CountdownTimer({
  secondsLeft,
  totalSeconds,
  className,
}: {
  secondsLeft: number;
  totalSeconds: number;
  className?: string;
}) {
  const safeLeft = Math.max(0, Math.ceil(secondsLeft));
  const pct = totalSeconds > 0 ? Math.round((safeLeft / totalSeconds) * 100) : 0;
  const urgent = safeLeft <= 3;

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span
        aria-live={urgent ? "assertive" : "off"}
        className={cn(
          "inline-flex min-w-[54px] items-center justify-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums",
          urgent
            ? "border-rose-500/60 bg-rose-500/15 text-rose-600 dark:text-rose-300"
            : "border-amber-gold/50 bg-amber-gold/15 text-foreground"
        )}
      >
        <Timer className="h-3.5 w-3.5" />
        {safeLeft}s
      </span>
      <Progress
        value={pct}
        className="h-2 flex-1"
        indicatorClassName={urgent ? "bg-rose-500" : "bg-amber-gold"}
      />
    </div>
  );
}
