"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, HelpCircle, Smile, Volume2, VolumeX, Wifi } from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { EmojiStickerPicker } from "@/components/stickers/emoji-sticker-picker";
import type { SignedCustomSticker } from "@/lib/types";
import type { FloatingReactionItem } from "./types";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface GameFrameProps {
  title: string;
  emoji: string;
  subtitle?: string;
  rules: string;
  partnerOnline?: boolean;
  partnerName?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  reactions?: FloatingReactionItem[];
  onSendReaction?: (emoji: string, sticker?: SignedCustomSticker) => void;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}

export function GameFrame({
  title,
  emoji,
  subtitle,
  rules,
  partnerOnline,
  partnerName = "Partner",
  soundEnabled,
  onToggleSound,
  reactions = [],
  onSendReaction,
  rightSlot,
  children,
}: GameFrameProps) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const [rulesOpen, setRulesOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col overflow-hidden px-2.5 py-2 pb-20 sm:px-5 sm:py-3 lg:pb-4">
      {/* Slim Unified Game Top HUD */}
      <header className="mb-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/play"
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full border border-border bg-card px-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-amber-gold/60 hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isId ? "Hub" : "Hub"}</span>
          </Link>
          <div className="min-w-0">
            <h1 className="truncate font-serif text-lg font-bold leading-tight text-foreground sm:text-xl">
              {emoji} {title}
            </h1>
            {subtitle && (
              <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {typeof partnerOnline === "boolean" && (
            <Badge variant={partnerOnline ? "online" : "waiting"}>
              <Wifi className="h-3 w-3" />
              <span className="hidden sm:inline">
                {partnerOnline
                  ? `${partnerName} Online`
                  : isId
                  ? "Menunggu"
                  : "Offline"}
              </span>
            </Badge>
          )}
          {rightSlot}
          {onSendReaction && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setPickerOpen((o) => !o)}
                aria-label="Send reaction"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-amber-gold hover:bg-secondary cursor-pointer"
              >
                <Smile className="h-4 w-4" />
              </button>
              {pickerOpen && (
                <div className="absolute right-0 top-full z-50 mt-2">
                  <EmojiStickerPicker
                    onClose={() => setPickerOpen(false)}
                    onPickEmoji={(em) => {
                      onSendReaction(em);
                      setPickerOpen(false);
                    }}
                    onPickSticker={(st) => {
                      onSendReaction(st.emoji_char || "💛", st);
                      setPickerOpen(false);
                    }}
                  />
                </div>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            aria-label="Game rules"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label="Toggle sound"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-secondary cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-amber-gold" />
            ) : (
              <VolumeX className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
        </div>
      </header>

      {/* Main Game Stage */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto rounded-[1.75rem] border border-border bg-paper p-4 paper-shadow pane-scroll sm:p-6">
        {children}

        {/* Floating Reactions Overlay */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-30">
          <AnimatePresence>
            {reactions.map((r) => (
              <motion.div
                key={r.id}
                initial={{ opacity: 0, y: 0, scale: 0.7 }}
                animate={{ opacity: [0, 1, 1, 0], y: -220, scale: r.imageUrl ? 1.1 : 1.4 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 2.0, ease: "easeOut" }}
                style={{ left: `${r.left}%`, bottom: "16px" }}
                className="absolute drop-shadow-md"
              >
                {r.imageUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={r.imageUrl} alt="" className="h-16 w-16 object-contain" />
                ) : (
                  <span className="text-3xl">{r.emoji}</span>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Rules Modal */}
      <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {emoji} {title}
            </DialogTitle>
            <DialogDescription>
              {isId ? "Aturan Permainan" : "How to Play"}
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm leading-relaxed text-foreground/90">{rules}</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
