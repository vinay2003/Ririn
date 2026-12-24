"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useCurrentPerson } from "@/components/avatar-context";

const GLOBAL_GAMES_PRESENCE_CHANNEL = "untuk-ririn-games-presence";

interface CoupleOnlineState {
  currentPerson: "vinay" | "ririn";
  partnerKey: "vinay" | "ririn";
  partnerName: string;
  partnerOnline: boolean;
  connected: boolean;
}

const CoupleOnlineContext = createContext<CoupleOnlineState | null>(null);

export function CoupleOnlineProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const currentPerson = useCurrentPerson();
  const partnerKey: "vinay" | "ririn" =
    currentPerson === "vinay" ? "ririn" : "vinay";
  const partnerName = partnerKey === "ririn" ? "Ririn" : "Vinay";

  const [partnerOnline, setPartnerOnline] = useState(false);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(GLOBAL_GAMES_PRESENCE_CHANNEL, {
      config: { presence: { key: currentPerson } },
    });

    const syncPresence = () => {
      const state = channel.presenceState();
      setPartnerOnline(Boolean(state[partnerKey]?.length));
    };

    channel
      .on("presence", { event: "sync" }, syncPresence)
      .on("presence", { event: "join" }, syncPresence)
      .on("presence", { event: "leave" }, syncPresence)
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          setConnected(true);
          await channel.track({ online_at: new Date().toISOString() });
        } else {
          setConnected(false);
        }
      });

    const handleVisibility = () => {
      if (!document.hidden && channel.state === "joined") {
        void channel.track({ online_at: new Date().toISOString() });
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      void channel.unsubscribe();
    };
  }, [currentPerson, partnerKey]);

  return (
    <CoupleOnlineContext.Provider
      value={{
        currentPerson,
        partnerKey,
        partnerName,
        partnerOnline,
        connected,
      }}
    >
      {children}
    </CoupleOnlineContext.Provider>
  );
}

export function useCoupleOnline(): CoupleOnlineState {
  const ctx = useContext(CoupleOnlineContext);
  const currentPerson = useCurrentPerson();
  const partnerKey: "vinay" | "ririn" =
    currentPerson === "vinay" ? "ririn" : "vinay";
  if (ctx) return ctx;
  return {
    currentPerson,
    partnerKey,
    partnerName: partnerKey === "ririn" ? "Ririn" : "Vinay",
    partnerOnline: false,
    connected: false,
  };
}
