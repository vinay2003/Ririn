"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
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
const AvatarUpdateContext = createContext<
  (slot: CouplePerson, url: string) => void
>(() => {});
const CurrentPersonContext = createContext<CouplePerson>("vinay");
const CoupleProfileContext = createContext<CoupleProfile>(
  COUPLE_PROFILES["vinay-ririn"]
);

export function AvatarProvider({
  avatars: initialAvatars,
  currentPerson = "vinay",
  coupleKey = "vinay-ririn",
  children,
}: {
  avatars: CoupleAvatarUrls;
  currentPerson?: CouplePerson;
  coupleKey?: CoupleKey;
  children: React.ReactNode;
}) {
  const [avatars, setAvatars] = useState<CoupleAvatarUrls>(initialAvatars);
  const profile = COUPLE_PROFILES[coupleKey] ?? COUPLE_PROFILES["vinay-ririn"];

  const setAvatarUrl = useCallback((slot: CouplePerson, url: string) => {
    setAvatars((prev) => ({ ...prev, [slot]: url }));
  }, []);

  return (
    <AvatarContext.Provider value={avatars}>
      <AvatarUpdateContext.Provider value={setAvatarUrl}>
        <CurrentPersonContext.Provider value={currentPerson}>
          <CoupleProfileContext.Provider value={profile}>
            {children}
          </CoupleProfileContext.Provider>
        </CurrentPersonContext.Provider>
      </AvatarUpdateContext.Provider>
    </AvatarContext.Provider>
  );
}

export function useAvatars(): CoupleAvatarUrls {
  return useContext(AvatarContext);
}

export function useUpdateAvatar(): (slot: CouplePerson, url: string) => void {
  return useContext(AvatarUpdateContext);
}

export function useCurrentPerson(): CouplePerson {
  return useContext(CurrentPersonContext);
}

export function useCoupleProfile(): CoupleProfile {
  return useContext(CoupleProfileContext);
}
