"use client";

import React, { createContext, useContext } from "react";
import type { CouplePerson } from "@/lib/author";

export interface CoupleAvatarUrls {
  vinay: string;
  ririn: string;
}

const AvatarContext = createContext<CoupleAvatarUrls>({ vinay: "", ririn: "" });
const CurrentPersonContext = createContext<CouplePerson>("vinay");

export function AvatarProvider({
  avatars,
  currentPerson = "vinay",
  children,
}: {
  avatars: CoupleAvatarUrls;
  currentPerson?: CouplePerson;
  children: React.ReactNode;
}) {
  return (
    <AvatarContext.Provider value={avatars}>
      <CurrentPersonContext.Provider value={currentPerson}>
        {children}
      </CurrentPersonContext.Provider>
    </AvatarContext.Provider>
  );
}

export function useAvatars(): CoupleAvatarUrls {
  return useContext(AvatarContext);
}

export function useCurrentPerson(): CouplePerson {
  return useContext(CurrentPersonContext);
}
