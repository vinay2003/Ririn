"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  BellRing,
  HelpCircle,
  Loader2,
  Smile,
  Volume2,
  VolumeX,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useAvatars, useCoupleProfile } from "@/components/avatar-context";
import { sendGameOnlineNudgeAction } from "@/lib/actions/rooms";
import { EmojiStickerPicker } from "@/components/stickers/emoji-sticker-picker";
import type { SignedCustomSticker } from "@/lib/types";
import type { FloatingReactionItem } from "./types";
import { useCoupleOnline } from "./couple-online-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  partnerName,
  soundEnabled,
  onToggleSound,
  reactions = [],
  onSendReaction,
  rightSlot,
  children,
}: GameFrameProps) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const pathname = usePathname() || "/play";
  const avatars = useAvatars();
  const profile = useCoupleProfile();
  const globalOnline = useCoupleOnline();
  const resolvedPartnerName = partnerName ?? globalOnline.partnerName;
  const bothOnline = Boolean(globalOnline.partnerOnline || partnerOnline);

  const [rulesOpen, setRulesOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [isPinging, setIsPinging] = useState(false);

  const handlePingPartner = async () => {
    setIsPinging(true);
    try {
      const res = await sendGameOnlineNudgeAction(title, pathname);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      if (!res.configured) {
        toast.info(
          isId
            ? "Push notifikasi belum dikonfigurasi — minta pasangan buka Games 💛"
            : "Push isn't configured yet — ask your partner to open Games 💛"
        );
        return;
      }
      toast.success(
        isId
          ? `Ping terkirim ke ${resolvedPartnerName}! 🔔`
          : `Sent a nudge to ${resolvedPartnerName}! 🔔`
      );
    } finally {
      setIsPinging(false);
    }
  };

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
            <span className="hidden sm:inline">{isId ? "Game" : "Games"}</span>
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
          <Badge variant={bothOnline ? "online" : "waiting"}>
            <Wifi className="h-3 w-3" />
            <span className="hidden sm:inline">
              {bothOnline
                ? isId
                  ? "Berdua Online"
                  : "Both Online"
                : isId
                ? `Menunggu ${resolvedPartnerName}`
                : `Waiting for ${resolvedPartnerName}`}
            </span>
          </Badge>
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
        <div
          aria-hidden={!bothOnline}
          inert={!bothOnline ? true : undefined}
          className={
            bothOnline
              ? "flex min-h-0 flex-1 flex-col"
              : "pointer-events-none flex min-h-0 flex-1 select-none flex-col opacity-30 blur-[3px]"
          }
        >
          {children}
        </div>

        {/* Both-Online Required Lock Overlay */}
        {!bothOnline && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-paper/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-3xl border border-amber-gold/55 bg-card/95 p-6 text-center shadow-xl">
              <div className="flex items-center justify-center gap-4">
                {(["vinay", "ririn"] as const).map((person) => {
                  const isMe = person === globalOnline.currentPerson;
                  const online = isMe ? true : bothOnline;
                  const label = person === "vinay" ? profile.husbandName : profile.wifeName;
                  const src = avatars[person];
                  return (
                    <div key={person} className="flex flex-col items-center gap-1.5">
                      <div className="relative">
                        {src ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={src}
                            alt={label}
                            className={`h-14 w-14 rounded-full border-2 object-cover object-top ${
                              online
                                ? "border-emerald-500"
                                : "border-border opacity-60 grayscale"
                            }`}
                          />
                        ) : (
                          <span
                            className={`flex h-14 w-14 items-center justify-center rounded-full border-2 bg-paper font-serif text-xl font-bold ${
                              online
                                ? "border-emerald-500"
                                : "border-border opacity-60"
                            }`}
                          >
                            {label[0]}
                          </span>
                        )}
                        <span
                          className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-card ${
                            online ? "bg-emerald-500" : "bg-stone-400"
                          }`}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-foreground">
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <h2 className="mt-4 font-serif text-xl font-bold text-foreground">
                {isId
                  ? `Menunggu ${resolvedPartnerName}...`
                  : `Waiting for ${resolvedPartnerName}...`}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {isId
                  ? "Semua game hanya bisa dimainkan saat kalian berdua online bersama. Begitu pasangan masuk ke menu Game, layar ini otomatis terbuka! 💛"
                  : "All games unlock only when both of you are online together. As soon as your partner opens Games, this screen unlocks live! 💛"}
              </p>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Button
                  type="button"
                  onClick={() => void handlePingPartner()}
                  disabled={isPinging}
                  className="min-h-[42px]"
                >
                  {isPinging ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <BellRing className="h-4 w-4" />
                  )}
                  {isId
                    ? `Panggil ${resolvedPartnerName}`
                    : `Ping ${resolvedPartnerName}`}
                </Button>
                <Button asChild variant="outline" className="min-h-[42px]">
                  <Link href="/play">
                    <ArrowLeft className="h-4 w-4" />
                    {isId ? "Kembali ke Game" : "Back to Games"}
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        )}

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
