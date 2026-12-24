"use client";

import { useEffect } from "react";

const STALE_RELOAD_KEY = "app_stale_action_reload_ts";
const STALE_RELOAD_COOLDOWN_MS = 10_000;

function isStaleActionReason(reason: unknown): boolean {
  if (!reason) return false;
  const name =
    typeof reason === "object" && "name" in reason
      ? String((reason as { name?: unknown }).name ?? "")
      : "";
  const msg = (
    typeof reason === "object" && "message" in reason
      ? String((reason as { message?: unknown }).message ?? "")
      : String(reason)
  ).toLowerCase();
  return (
    name === "UnrecognizedActionError" ||
    msg.includes("was not found on the server") ||
    msg.includes("failed-to-find-server-action")
  );
}

export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Auto-reload once if an older tab triggers a stale Server Action after a deploy
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (!isStaleActionReason(event.reason)) return;
      try {
        const last = Number(sessionStorage.getItem(STALE_RELOAD_KEY) ?? 0);
        if (Date.now() - last > STALE_RELOAD_COOLDOWN_MS) {
          sessionStorage.setItem(STALE_RELOAD_KEY, String(Date.now()));
          event.preventDefault();
          window.location.reload();
        }
      } catch {
        // Ignore storage errors in restricted contexts
      }
    };

    window.addEventListener("unhandledrejection", onUnhandledRejection);

    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => {
          // Ignore registration failures in restricted webviews
        });
    }

    return () => {
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, []);

  return null;
}
