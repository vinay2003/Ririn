"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { YellowHeartSvg } from "@/components/illustrations";
import { Button } from "@/components/ui/button";

const STALE_RELOAD_KEY = "app_stale_action_reload_ts";
const STALE_RELOAD_COOLDOWN_MS = 10_000;

function isStaleActionError(error: Error): boolean {
  const name = error?.name ?? "";
  const msg = (error?.message ?? "").toLowerCase();
  return (
    name === "UnrecognizedActionError" ||
    msg.includes("was not found on the server") ||
    msg.includes("failed-to-find-server-action")
  );
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const isTl = lang === "tl";
  const staleAction = isStaleActionError(error);

  // Auto-reload once when a stale browser tab calls an old Server Action after a deploy
  useEffect(() => {
    if (!staleAction) return;
    try {
      const last = Number(sessionStorage.getItem(STALE_RELOAD_KEY) ?? 0);
      if (Date.now() - last > STALE_RELOAD_COOLDOWN_MS) {
        sessionStorage.setItem(STALE_RELOAD_KEY, String(Date.now()));
        window.location.reload();
      }
    } catch {
      // If sessionStorage is blocked, user can tap Reload Page below
    }
  }, [staleAction]);

  const handleAction = () => {
    if (staleAction) {
      window.location.reload();
    } else {
      reset();
    }
  };

  return (
    <div className="desk-surface flex min-h-[100dvh] items-center justify-center p-4">
      <div className="paper-ruled w-full max-w-md rounded-3xl border border-border p-8 text-center paper-shadow">
        <YellowHeartSvg className="mx-auto mb-3 h-9 w-9" />
        <h1 className="font-serif text-2xl font-semibold text-foreground">
          {staleAction
            ? isId
              ? "Versi Baru Tersedia"
              : isTl
              ? "May Bagong Bersyon"
              : "New Version Available"
            : isId
            ? "Sebentar ya..."
            : isTl
            ? "Sandali lang..."
            : "Just a moment..."}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {staleAction
            ? isId
              ? "Aplikasi baru saja diperbarui. Muat ulang halaman ini untuk melanjutkan 💛"
              : isTl
              ? "Bagong update ang app. I-reload ang pahina para magpatuloy 💛"
              : "The app was just updated. Please reload this page to continue 💛"
            : isId
            ? "Halaman ini sempat tersendat. Coba muat ulang pelan-pelan ya 💛"
            : isTl
            ? "Nagkaaberya nang sandali ang pahinang ito. Subukan ulit mag-reload 💛"
            : "This page stumbled for a second. Please try reloading gently 💛"}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={handleAction}>
            <RefreshCw className="h-4 w-4" />
            {staleAction
              ? isId
                ? "Muat Ulang Halaman"
                : isTl
                ? "I-reload ang Pahina"
                : "Reload Page"
              : isId
              ? "Coba Lagi"
              : isTl
              ? "Subukan Ulit"
              : "Try Again"}
          </Button>
          <Button asChild variant="outline">
            <Link href="/">
              {isId ? "Kembali" : isTl ? "Bumalik" : "Back Home"}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
