import React from "react";
import { CoupleOnlineProvider } from "@/components/game/engine/couple-online-context";

export default function PlayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <CoupleOnlineProvider>{children}</CoupleOnlineProvider>;
}
