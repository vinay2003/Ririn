"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      toastOptions={{
        style: {
          background: "#2c2420",
          color: "#faf6f0",
          border: "1px solid #d49b35",
          borderRadius: "1.25rem",
          fontFamily: "var(--font-sans)",
          padding: "14px 18px",
        },
      }}
    />
  );
}
