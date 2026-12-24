"use client";

import React, { createContext, useContext } from "react";
import {
  COUPLE_PROFILES,
  type CoupleKey,
  type CouplePerson,
  type CoupleProfile,
} from "@/lib/author";

export interface CoupleAvatarUrls {
  vinay: string;
  ririn: string;
}

const AvatarContext = createContext<CoupleAvatarUrls>({ vinay: "", ririn: "" });
const CurrentPersonContext = createContext<CouplePerson>("vinay");
const CoupleProfileContext = createContext<CoupleProfile>(
  COUPLE_PROFILES["vinay-ririn"]
);

export function AvatarProvider({
  avatars,
  currentPerson = "vinay",
  coupleKey = "vinay-ririn",
  children,
}: {
  avatars: CoupleAvatarUrls;
  currentPerson?: CouplePerson;
  coupleKey?: CoupleKey;
  children: React.ReactNode;
}) {
  const profile = COUPLE_PROFILES[coupleKey] ?? COUPLE_PROFILES["vinay-ririn"];
  return (
    <AvatarContext.Provider value={avatars}>
      <CurrentPersonContext.Provider value={currentPerson}>
        <CoupleProfileContext.Provider value={profile}>
          {children}
        </CoupleProfileContext.Provider>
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

export function useCoupleProfile(): CoupleProfile {
  return useContext(CoupleProfileContext);
}
