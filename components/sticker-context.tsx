"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  deleteCustomStickerAction,
  listCustomStickersAction,
} from "@/lib/actions/stickers";
import type { SignedCustomSticker } from "@/lib/types";
import { StickerMakerDialog } from "@/components/stickers/sticker-maker-dialog";

interface StickerContextValue {
  stickers: SignedCustomSticker[];
  isLoading: boolean;
  refreshStickers: () => Promise<void>;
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
  const [makerOpen, setMakerOpen] = useState(false);
  const [makerTab, setMakerTab] = useState<"photo" | "badge" | "pack">("photo");

  const refreshStickers = useCallback(async () => {
    try {
      const res = await listCustomStickersAction();
      if (!res.error) {
        setStickers(res.stickers);
      }
    } catch {
      // Gracefully keep empty list if migration 0016 isn't applied yet
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listCustomStickersAction()
      .then((res) => {
        if (active && !res.error) {
          setStickers(res.stickers);
        }
      })
      .catch(() => {
        // Gracefully keep empty list if migration 0016 isn't applied yet
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const addStickerLocal = useCallback((sticker: SignedCustomSticker) => {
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
        refreshStickers,
        addStickerLocal,
        deleteSticker,
        openMaker,
      }}
    >
      {children}
      <StickerMakerDialog
        key={`${makerTab}-${makerOpen ? "open" : "closed"}`}
        open={makerOpen}
        onOpenChange={setMakerOpen}
        initialTab={makerTab}
      />
    </StickerContext.Provider>
  );
}

export function useStickers() {
  const ctx = useContext(StickerContext);
  if (!ctx) {
    return {
      stickers: [] as SignedCustomSticker[],
      isLoading: false,
      refreshStickers: async () => {},
      addStickerLocal: () => {},
      deleteSticker: async () => false,
      openMaker: () => {},
    };
  }
  return ctx;
}
