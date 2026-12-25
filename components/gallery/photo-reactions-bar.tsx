"use client";

import React from "react";
import { MessageCircle } from "lucide-react";
import {
  PHOTO_REACTION_EMOJIS,
  type PhotoComment,
  type PhotoReaction,
} from "@/lib/types";
import {
  useAvatars,
  useCoupleProfile,
  useCurrentPerson,
} from "@/components/avatar-context";
import { cn } from "@/lib/utils";

interface AuthorAvatarBadgeProps {
  authorKey: "vinay" | "ririn" | null | undefined;
  size?: "xs" | "sm";
  showName?: boolean;
  prefix?: string;
}

export function AuthorAvatarBadge({
  authorKey,
  size = "xs",
  showName = true,
  prefix,
}: AuthorAvatarBadgeProps) {
  const avatars = useAvatars();
  const profile = useCoupleProfile();
  if (!authorKey) return null;
  const src = authorKey === "ririn" ? avatars.ririn : avatars.vinay;
  const name = authorKey === "ririn" ? profile.wifeName : profile.husbandName;
  const ring = authorKey === "ririn" ? "border-[#eab848]" : "border-ink-fixed";
  const dim = size === "xs" ? "h-4 w-4" : "h-6 w-6";

  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name}
          className={cn(
            dim,
            "shrink-0 rounded-full object-cover object-top border",
            ring
          )}
        />
      ) : (
        <span
          className={cn(
            dim,
            "inline-flex shrink-0 items-center justify-center rounded-full border bg-card text-[9px] font-bold text-foreground",
            ring
          )}
        >
          {name[0]}
        </span>
      )}
      {showName && (
        <span className="truncate">
          {prefix ? `${prefix} ` : ""}
          <strong className="font-semibold text-foreground">{name}</strong>
        </span>
      )}
    </span>
  );
}

interface PhotoReactionsBarProps {
  reactions: PhotoReaction[];
  comments: PhotoComment[];
  onToggleReaction: (emoji: string) => void;
  onOpenComments: () => void;
  compact?: boolean;
}

export function PhotoReactionsBar({
  reactions,
  comments,
  onToggleReaction,
  onOpenComments,
  compact = true,
}: PhotoReactionsBarProps) {
  const currentPerson = useCurrentPerson();
  const avatars = useAvatars();
  const profile = useCoupleProfile();

  // Group reactions by emoji so both Vinay & Ririn's picks are clearly visible
  const grouped = new Map<string, PhotoReaction[]>();
  for (const r of reactions) {
    const list = grouped.get(r.emoji) ?? [];
    list.push(r);
    grouped.set(r.emoji, list);
  }

  const emojisToShow = compact
    ? PHOTO_REACTION_EMOJIS.filter(
        (e) => grouped.has(e) || e === "💛" || e === "🥰"
      )
    : [...PHOTO_REACTION_EMOJIS];

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
      {emojisToShow.map((emoji) => {
        const list = grouped.get(emoji) ?? [];
        const mine = list.some((r) => r.author_key === currentPerson);
        const whoTitle = list
          .map((r) => (r.author_key === "ririn" ? profile.wifeName : profile.husbandName))
          .join(" & ");

        return (
          <button
            key={emoji}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleReaction(emoji);
            }}
            title={whoTitle || emoji}
            aria-pressed={mine}
            className={cn(
              "inline-flex min-h-[32px] items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs transition-transform active:scale-95 cursor-pointer",
              mine
                ? "border-amber-gold bg-amber-gold/20 text-foreground"
                : list.length > 0
                ? "border-border bg-card text-foreground hover:border-amber-gold/60"
                : "border-border/70 bg-paper text-muted-foreground hover:border-amber-gold/60"
            )}
          >
            <span className="text-[13px] leading-none">{emoji}</span>
            {list.length > 0 && (
              <span className="flex items-center -space-x-1">
                {list.map((r) => {
                  const src =
                    r.author_key === "ririn" ? avatars.ririn : avatars.vinay;
                  return src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={r.id}
                      src={src}
                      alt={
                        r.author_key === "ririn"
                          ? profile.wifeName
                          : profile.husbandName
                      }
                      className={cn(
                        "h-3.5 w-3.5 rounded-full object-cover object-top border",
                        r.author_key === "ririn"
                          ? "border-[#eab848]"
                          : "border-ink-fixed"
                      )}
                    />
                  ) : (
                    <span
                      key={r.id}
                      className="text-[9px] font-bold uppercase text-foreground"
                    >
                      {r.author_key[0]}
                    </span>
                  );
                })}
              </span>
            )}
          </button>
        );
      })}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenComments();
        }}
        className="ml-auto inline-flex min-h-[32px] items-center gap-1 rounded-full border border-border/70 bg-paper px-2.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:border-amber-gold/60 hover:text-foreground cursor-pointer"
      >
        <MessageCircle className="h-3 w-3 text-amber-gold" />
        <span className="tabular-nums">{comments.length}</span>
      </button>
    </div>
  );
}
