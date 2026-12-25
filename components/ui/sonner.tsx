"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      offset={{ bottom: "calc(20px + var(--mini-player-offset, 0px))" }}
      mobileOffset={{
        bottom: "calc(72px + env(safe-area-inset-bottom) + var(--mini-player-offset, 0px))",
      }}
      toastOptions={{
        style: {
          background: "var(--popover)",
          color: "var(--popover-foreground)",
          border: "1px solid var(--primary)",
          borderRadius: "1rem",
          fontFamily: "var(--font-sans)",
          padding: "12px 16px",
          boxShadow: "0 12px 32px -12px rgba(0, 0, 0, 0.3)",
        },
      }}
    />
  );
}
