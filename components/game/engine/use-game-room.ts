"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { useStickers } from "@/components/sticker-context";
import { useCoupleProfile } from "@/components/avatar-context";
import type { SignedCustomSticker } from "@/lib/types";
import type { FloatingReactionItem } from "./types";

interface UseGameRoomOptions {
  channelKey: string;
  currentPerson: "vinay" | "ririn";
  onEvent?: (event: string, payload: Record<string, unknown>) => void;
  onResync?: () => void;
}

/**
 * Shared Supabase Realtime room hook handling presence, reconnect resync,
 * floating emoji/sticker reactions, and typed ephemeral broadcasts.
 */
export function useGameRoom({
  channelKey,
  currentPerson,
  onEvent,
  onResync,
}: UseGameRoomOptions) {
  const partnerKey: "vinay" | "ririn" =
    currentPerson === "vinay" ? "ririn" : "vinay";
  const { stickers } = useStickers();
  const coupleProfile = useCoupleProfile();

  const [partnerOnline, setPartnerOnline] = useState(false);
  const [connected, setConnected] = useState(false);
  const [reactions, setReactions] = useState<FloatingReactionItem[]>([]);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const onEventRef = useRef(onEvent);
  const onResyncRef = useRef(onResync);
  const stickersRef = useRef(stickers);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);
  useEffect(() => {
    onResyncRef.current = onResync;
  }, [onResync]);
  useEffect(() => {
    stickersRef.current = stickers;
  }, [stickers]);

  const spawnReaction = useCallback((emoji: string, imageUrl?: string) => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;
    const id = Date.now() + Math.floor(Math.random() * 1000);
    const left = 12 + Math.floor(Math.random() * 72);
    setReactions((prev) => [...prev.slice(-10), { id, emoji, imageUrl, left }]);
    window.setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2100);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`game:${coupleProfile.channelPrefix}:${channelKey}`, {
      config: {
        presence: { key: currentPerson },
        broadcast: { self: false },
      },
    });
    channelRef.current = channel;

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        setPartnerOnline(Boolean(state[partnerKey]?.length));
      })
      .on("broadcast", { event: "reaction" }, ({ payload }) => {
        const p = payload as { emoji?: string; stickerId?: string };
        if (p?.stickerId) {
          const found = stickersRef.current.find((s) => s.id === p.stickerId);
          if (found?.signedUrl) {
            spawnReaction(found.emoji_char || "💛", found.signedUrl);
            return;
          }
        }
        if (typeof p?.emoji === "string") spawnReaction(p.emoji);
      })
      .on("broadcast", { event: "game" }, ({ payload }) => {
        const p = payload as { subEvent?: string; data?: Record<string, unknown> };
        if (p?.subEvent && onEventRef.current) {
          onEventRef.current(p.subEvent, p.data ?? {});
        }
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          setConnected(true);
          await channel.track({ online_at: new Date().toISOString() });
          onResyncRef.current?.();
        } else {
          setConnected(false);
        }
      });

    const handleVisibility = () => {
      if (!document.hidden) onResyncRef.current?.();
    };
    const handleOnline = () => onResyncRef.current?.();
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleOnline);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
      void channel.unsubscribe();
      channelRef.current = null;
    };
  }, [channelKey, coupleProfile.channelPrefix, currentPerson, partnerKey, spawnReaction]);

  const sendEvent = useCallback(
    (subEvent: string, data: Record<string, unknown> = {}) => {
      void channelRef.current?.send({
        type: "broadcast",
        event: "game",
        payload: { subEvent, data },
      });
    },
    []
  );

  const sendReaction = useCallback(
    (emoji: string, sticker?: SignedCustomSticker) => {
      if (sticker?.kind === "sticker" && sticker.signedUrl) {
        spawnReaction(sticker.emoji_char || emoji, sticker.signedUrl);
        void channelRef.current?.send({
          type: "broadcast",
          event: "reaction",
          payload: { emoji: sticker.emoji_char || emoji, stickerId: sticker.id },
        });
      } else {
        spawnReaction(emoji);
        void channelRef.current?.send({
          type: "broadcast",
          event: "reaction",
          payload: { emoji },
        });
      }
    },
    [spawnReaction]
  );

  return {
    partnerKey,
    partnerOnline,
    connected,
    reactions,
    sendEvent,
    sendReaction,
    spawnReaction,
  };
}
