"use client";

import React, { useState } from "react";
import { Plus, Smile, Sparkles, Sticker } from "lucide-react";
import { EMOJI_CATEGORIES, type EmojiCategoryId } from "@/lib/emojis";
import { useLanguage } from "@/lib/i18n/context";
import { useStickers } from "@/components/sticker-context";
import type { SignedCustomSticker } from "@/lib/types";
import { cn } from "@/lib/utils";

interface EmojiStickerPickerProps {
  onPickEmoji: (emoji: string) => void;
  onPickSticker?: (sticker: SignedCustomSticker) => void;
  showStickers?: boolean;
  darkSurface?: boolean;
  onClose?: () => void;
  className?: string;
}

export function EmojiStickerPicker({
  onPickEmoji,
  onPickSticker,
  showStickers = true,
  darkSurface = false,
  onClose,
  className,
}: EmojiStickerPickerProps) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const { stickers, openMaker } = useStickers();

  const [tab, setTab] = useState<"emoji" | "sticker">("emoji");
  const [cat, setCat] = useState<EmojiCategoryId>("love");

  const activeCategory =
    EMOJI_CATEGORIES.find((c) => c.id === cat) ?? EMOJI_CATEGORIES[0];

  const surfaceCls = darkSurface
    ? "border-white/15 bg-[#1b1512] text-[#faf6f0] shadow-2xl"
    : "border-border bg-popover text-foreground shadow-xl";

  const mutedBtnCls = darkSurface
    ? "text-white/65 hover:bg-white/10 hover:text-white"
    : "text-muted-foreground hover:bg-secondary hover:text-foreground";

  const activeBtnCls = darkSurface
    ? "bg-amber-gold text-[#1b1410]"
    : "bg-ink-fixed text-cream-fixed";

  return (
    <div
      className={cn(
        "w-[296px] max-w-[calc(100vw-24px)] rounded-2xl border p-2.5",
        surfaceCls,
        className
      )}
    >
      {/* Top Tabs */}
      <div className="mb-2 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab("emoji")}
            className={cn(
              "inline-flex min-h-[30px] items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors cursor-pointer",
              tab === "emoji" ? activeBtnCls : mutedBtnCls
            )}
          >
            <Smile className="h-3.5 w-3.5" />
            <span>{isId ? "Emoji" : "Emojis"}</span>
          </button>

          {showStickers && (
            <button
              type="button"
              onClick={() => setTab("sticker")}
              className={cn(
                "inline-flex min-h-[30px] items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors cursor-pointer",
                tab === "sticker" ? activeBtnCls : mutedBtnCls
              )}
            >
              <Sticker className="h-3.5 w-3.5" />
              <span>
                {isId ? "Stiker" : "Stickers"} ({stickers.length})
              </span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose?.();
            openMaker("photo");
          }}
          title={isId ? "Buat Stiker & Emoji Sendiri" : "Create Custom Sticker"}
          className="inline-flex h-7 items-center gap-1 rounded-full border border-amber-gold/55 bg-amber-gold/15 px-2 text-[10.5px] font-semibold text-amber-gold hover:bg-amber-gold/25 cursor-pointer"
        >
          <Plus className="h-3 w-3" />
          <span>{isId ? "Buat" : "New"}</span>
        </button>
      </div>

      {/* EMOJIS TAB */}
      {tab === "emoji" && (
        <div className="space-y-2">
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto pb-0.5">
            {EMOJI_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                title={isId ? c.labelId : c.labelEn}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-medium transition-colors cursor-pointer",
                  cat === c.id
                    ? darkSurface
                      ? "bg-white/15 text-amber-300"
                      : "bg-amber-gold/20 text-foreground font-semibold"
                    : mutedBtnCls
                )}
              >
                <span className="text-xs">{c.icon}</span>
                <span className="hidden sm:inline">
                  {isId ? c.labelId : c.labelEn}
                </span>
              </button>
            ))}
          </div>

          <div className="pane-scroll grid max-h-[196px] grid-cols-7 gap-1 overflow-y-auto pr-0.5">
            {activeCategory.emojis.map((em, i) => (
              <button
                key={`${activeCategory.id}-${i}`}
                type="button"
                onClick={() => onPickEmoji(em)}
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-xl text-xl transition-transform hover:scale-115 active:scale-95 cursor-pointer",
                  darkSurface ? "hover:bg-white/12" : "hover:bg-secondary"
                )}
              >
                {em}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* CUSTOM STICKERS TAB */}
      {tab === "sticker" && (
        <div className="space-y-2">
          {stickers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-amber-gold/40 px-3 py-6 text-center">
              <Sparkles className="mx-auto h-5 w-5 text-amber-gold" />
              <p className="mt-1.5 text-[11px] opacity-80">
                {isId
                  ? "Belum ada stiker buatan berdua."
                  : "No custom stickers yet — make your first one!"}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  openMaker("photo");
                }}
                className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-gold px-3 py-1 text-[11px] font-semibold text-[#1b1410] cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                {isId ? "Buat Stiker" : "Create Sticker"}
              </button>
            </div>
          ) : (
            <div className="pane-scroll grid max-h-[210px] grid-cols-3 gap-1.5 overflow-y-auto pr-0.5">
              {stickers.map((st) => {
                const isPhotoSticker = st.kind === "sticker" && Boolean(st.signedUrl);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      if (isPhotoSticker && onPickSticker) {
                        onPickSticker(st);
                      } else if (st.emoji_char) {
                        onPickEmoji(st.emoji_char);
                      } else if (onPickSticker) {
                        onPickSticker(st);
                      }
                    }}
                    title={`:${st.shortcode || st.label}:`}
                    className={cn(
                      "group flex flex-col items-center justify-center gap-1 rounded-xl border p-1.5 transition-transform hover:scale-[1.04] active:scale-95 cursor-pointer",
                      darkSurface
                        ? "border-white/10 bg-white/6 hover:border-amber-gold/60"
                        : "border-border/80 bg-paper-cream/70 hover:border-amber-gold/70"
                    )}
                  >
                    {isPhotoSticker ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={st.signedUrl}
                        alt={st.label}
                        className="h-14 w-14 object-contain drop-shadow-sm"
                      />
                    ) : (
                      <span
                        className="inline-flex h-12 min-w-[48px] items-center justify-center rounded-2xl px-2 text-2xl shadow-sm"
                        style={{ backgroundColor: st.bg_color || "#fef3c7" }}
                      >
                        {st.emoji_char || "💛"}
                      </span>
                    )}
                    <span className="max-w-full truncate text-[9.5px] font-semibold opacity-80">
                      {st.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
