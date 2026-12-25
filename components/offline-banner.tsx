"use client";

import React, { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";

/**
 * Calm non-blocking offline status banner shown inside AppShell when network drops.
 */
export function OfflineBanner() {
  const { lang } = useLanguage();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (!offline) return null;

  const message =
    lang === "id"
      ? "Sedang offline — perubahan akan aman saat koneksi kembali."
      : lang === "tl"
      ? "Offline muna — babalik ang sync kapag may internet na."
      : "You are offline — changes will resume once connected.";

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex shrink-0 items-center justify-center gap-2 border-b border-status-waiting/40 bg-status-waiting/15 px-3 py-1.5 text-center text-xs font-medium text-foreground"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-status-waiting" />
      <span>{message}</span>
    </div>
  );
}
