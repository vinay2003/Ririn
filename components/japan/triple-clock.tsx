"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const ZONES = [
  { flag: "🇮🇩", label: "Jakarta", tz: "Asia/Jakarta", short: "WIB" },
  { flag: "🇮🇳", label: "India", tz: "Asia/Kolkata", short: "IST" },
  { flag: "🇯🇵", label: "Tokyo", tz: "Asia/Tokyo", short: "JST" },
];

function getTimeInfo(now: Date, tz: string) {
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "numeric",
      hour12: false,
    }).format(now)
  );
  const isNight = hour >= 22 || hour < 6;
  return { time, isNight };
}

export function TripleClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    queueMicrotask(() => setNow(new Date()));
    const id = window.setInterval(() => {
      if (!document.hidden) setNow(new Date());
    }, 30_000);
    const onVis = () => {
      if (!document.hidden) setNow(new Date());
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <div className="grid grid-cols-3 gap-2">
      {ZONES.map((z) => {
        const info = now ? getTimeInfo(now, z.tz) : { time: "--:--", isNight: false };
        return (
          <div
            key={z.tz}
            className="flex flex-col items-center rounded-2xl border border-border/85 bg-paper/85 px-2.5 py-2 text-center shadow-xs"
          >
            <span className="text-[10px] font-medium text-muted-foreground">
              {z.flag} {z.label}
            </span>
            <span className="mt-0.5 flex items-center gap-1 font-mono text-sm font-bold text-foreground tabular-nums">
              {info.isNight ? (
                <Moon className="h-3 w-3 text-amber-gold" />
              ) : (
                <Sun className="h-3 w-3 text-amber-gold" />
              )}
              {info.time}
            </span>
            <span className="text-[9px] text-muted-foreground">{z.short}</span>
          </div>
        );
      })}
    </div>
  );
}
