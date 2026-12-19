"use client";

import React, { createContext, useContext } from "react";

export interface CoupleAvatarUrls {
  vinay: string;
  ririn: string;
}

const AvatarContext = createContext<CoupleAvatarUrls>({ vinay: "", ririn: "" });

export function AvatarProvider({
  avatars,
  children,
}: {
  avatars: CoupleAvatarUrls;
  children: React.ReactNode;
}) {
  return (
    <AvatarContext.Provider value={avatars}>{children}</AvatarContext.Provider>
  );
}

export function useAvatars(): CoupleAvatarUrls {
  return useContext(AvatarContext);
}
