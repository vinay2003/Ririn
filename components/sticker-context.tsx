"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import dynamic from "next/dynamic";
import {
  deleteCustomStickerAction,
  listCustomStickersAction,
} from "@/lib/actions/stickers";
import type { SignedCustomSticker } from "@/lib/types";

const StickerMakerDialog = dynamic(
  () =>
    import("@/components/stickers/sticker-maker-dialog").then(
      (mod) => mod.StickerMakerDialog
    ),
  { ssr: false }
);

interface StickerContextValue {
  stickers: SignedCustomSticker[];
  isLoading: boolean;
  setupRequired: boolean;
  markSetupRequired: (value: boolean) => void;
  refreshStickers: () => Promise<boolean>;
  addStickerLocal: (sticker: SignedCustomSticker) => void;
  deleteSticker: (id: string) => Promise<boolean>;
  openMaker: (initialTab?: "photo" | "badge" | "pack") => void;
}

const StickerContext = createContext<StickerContextValue | null>(null);

export function StickerEmojiProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [stickers, setStickers] = useState<SignedCustomSticker[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [makerOpen, setMakerOpen] = useState(false);
  const [makerTab, setMakerTab] = useState<"photo" | "badge" | "pack">("photo");

  const refreshStickers = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await listCustomStickersAction();
      if (res.missingTable) {
        setSetupRequired(true);
        setStickers([]);
        return false;
      }
      if (!res.error) {
        setSetupRequired(false);
        setStickers(res.stickers);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let idleId: number | null = null;
    let timerId: number | null = null;

    const load = () => {
      listCustomStickersAction()
        .then((res) => {
          if (!active) return;
          if (res.missingTable) {
            setSetupRequired(true);
            setStickers([]);
          } else if (!res.error) {
            setSetupRequired(false);
            setStickers(res.stickers);
          }
        })
        .catch(() => {
          // Keep current state cleanly on transient failures
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    };

    // Defer non-critical sticker fetch until browser is idle so LCP & hydration stay instant
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(load, { timeout: 2500 });
    } else {
      timerId = window.setTimeout(load, 1500);
    }

    return () => {
      active = false;
      if (idleId !== null && typeof win.cancelIdleCallback === "function") {
        win.cancelIdleCallback(idleId);
      }
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, []);

  const addStickerLocal = useCallback((sticker: SignedCustomSticker) => {
    setSetupRequired(false);
    setStickers((prev) => [sticker, ...prev]);
  }, []);

  const deleteSticker = useCallback(async (id: string) => {
    const res = await deleteCustomStickerAction(id);
    if (res.error) return false;
    setStickers((prev) => prev.filter((s) => s.id !== id));
    return true;
  }, []);

  const openMaker = useCallback((initialTab: "photo" | "badge" | "pack" = "photo") => {
    setMakerTab(initialTab);
    setMakerOpen(true);
  }, []);

  return (
    <StickerContext.Provider
      value={{
        stickers,
        isLoading,
        setupRequired,
        markSetupRequired: setSetupRequired,
        refreshStickers,
        addStickerLocal,
        deleteSticker,
        openMaker,
      }}
    >
      {children}
      {makerOpen && (
        <StickerMakerDialog
          key={`${makerTab}-open`}
          open={makerOpen}
          onOpenChange={setMakerOpen}
          initialTab={makerTab}
        />
      )}
    </StickerContext.Provider>
  );
}

export function useStickers() {
  const ctx = useContext(StickerContext);
  if (!ctx) {
    return {
      stickers: [] as SignedCustomSticker[],
      isLoading: false,
      setupRequired: false,
      markSetupRequired: () => {},
      refreshStickers: async () => false,
      addStickerLocal: () => {},
      deleteSticker: async () => false,
      openMaker: () => {},
    };
  }
  return ctx;
}
