"use client";

import React, { useState } from "react";
import { Loader2, MessageCircle, Plus, Send, Smile, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  PHOTO_REACTION_EMOJIS,
  type EntryComment,
  type EntryReaction,
} from "@/lib/types";
import { EmojiStickerPicker } from "@/components/stickers/emoji-sticker-picker";
import {
  addEntryCommentAction,
  deleteEntryCommentAction,
  toggleEntryReactionAction,
} from "@/lib/actions/diary";
import { useLanguage } from "@/lib/i18n/context";
import {
  useAvatars,
  useCoupleProfile,
  useCurrentPerson,
} from "@/components/avatar-context";
import { formatRelativeAge } from "@/lib/geo";
import { cn } from "@/lib/utils";

interface EntryEngagementProps {
  entryId: string;
  reactions: EntryReaction[];
  comments: EntryComment[];
  onChange: (next: {
    reactions?: EntryReaction[];
    comments?: EntryComment[];
  }) => void;
}

export function EntryEngagement({
  entryId,
  reactions,
  comments,
  onChange,
}: EntryEngagementProps) {
  const { lang, dict } = useLanguage();
  const avatars = useAvatars();
  const profile = useCoupleProfile();
  const currentPerson = useCurrentPerson();
  const [commentText, setCommentText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reactPickerOpen, setReactPickerOpen] = useState(false);
  const [commentEmojiOpen, setCommentEmojiOpen] = useState(false);

  const grouped = new Map<string, EntryReaction[]>();
  for (const r of reactions) {
    const list = grouped.get(r.emoji) ?? [];
    list.push(r);
    grouped.set(r.emoji, list);
  }

  const handleReact = async (emoji: string) => {
    const res = await toggleEntryReactionAction(entryId, emoji);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    if (res.action === "added" && res.reaction) {
      onChange({ reactions: [...reactions, res.reaction] });
    } else if (res.action === "removed" && res.author_key) {
      onChange({
        reactions: reactions.filter(
          (r) => !(r.emoji === emoji && r.author_key === res.author_key)
        ),
      });
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || isSending) return;
    setIsSending(true);
    const res = await addEntryCommentAction(entryId, trimmed);
    setIsSending(false);
    if (res.error || !res.data) {
      toast.error(res.error ?? dict.common.errorGeneric);
      return;
    }
    setCommentText("");
    onChange({ comments: [...comments, res.data] });
  };

  const handleDeleteComment = async (commentId: string) => {
    setDeletingId(commentId);
    const res = await deleteEntryCommentAction(commentId);
    setDeletingId(null);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    onChange({ comments: comments.filter((c) => c.id !== commentId) });
    toast.success(dict.diary.commentDeleted);
  };

  return (
    <div className="mt-8 space-y-4 border-t border-border/80 pt-5">
      {/* Reactions */}
      <div className="relative">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {dict.diary.reactionsTitle}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {Array.from(
            new Set([
              ...PHOTO_REACTION_EMOJIS.slice(0, 8),
              ...reactions.map((r) => r.emoji),
            ])
          ).map((emoji) => {
            const list = grouped.get(emoji) ?? [];
            const mine = list.some((r) => r.author_key === currentPerson);
            return (
              <button
                key={emoji}
                type="button"
                onClick={() => void handleReact(emoji)}
                aria-pressed={mine}
                className={cn(
                  "inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-2.5 text-sm transition-transform active:scale-95 cursor-pointer",
                  mine
                    ? "border-amber-gold bg-amber-gold/20 text-foreground"
                    : list.length > 0
                    ? "border-border bg-card text-foreground"
                    : "border-border/80 bg-paper hover:border-amber-gold/60"
                )}
              >
                <span>{emoji}</span>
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
                            "h-4 w-4 rounded-full object-cover object-top border",
                            r.author_key === "ririn"
                              ? "border-[#eab848]"
                              : "border-ink-fixed"
                          )}
                        />
                      ) : (
                        <span
                          key={r.id}
                          className="text-[10px] font-bold uppercase"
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
            onClick={() => setReactPickerOpen((o) => !o)}
            aria-label="More emojis"
            className="inline-flex min-h-[34px] w-[34px] items-center justify-center rounded-full border border-dashed border-border bg-paper text-muted-foreground hover:border-amber-gold hover:text-amber-gold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        {reactPickerOpen && (
          <div className="absolute left-0 top-full z-30 mt-2">
            <EmojiStickerPicker
              showStickers={false}
              onClose={() => setReactPickerOpen(false)}
              onPickEmoji={(em) => {
                setReactPickerOpen(false);
                void handleReact(em);
              }}
            />
          </div>
        )}
        {reactions.length > 0 && (
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {reactions
              .map(
                (r) =>
                  `${
                    r.author_key === "ririn"
                      ? profile.wifeName
                      : profile.husbandName
                  } ${r.emoji}`
              )
              .join(" · ")}
          </p>
        )}
      </div>

      {/* Comments */}
      <div className="space-y-2.5">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          <MessageCircle className="h-3 w-3 text-amber-gold" />
          {dict.diary.commentsTitle} ({comments.length})
        </p>

        {comments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-paper-cream/45 px-3 py-3 text-xs text-muted-foreground">
            {dict.diary.noCommentsYet}
          </p>
        ) : (
          <div className="space-y-2">
            {comments.map((cm) => {
              const src =
                cm.author_key === "ririn" ? avatars.ririn : avatars.vinay;
              const name =
                cm.author_key === "ririn"
                  ? profile.wifeName
                  : profile.husbandName;
              const canDelete = cm.author_key === currentPerson;
              return (
                <div
                  key={cm.id}
                  className="flex items-start gap-2.5 rounded-2xl border border-border/75 bg-paper-cream/65 px-3 py-2.5"
                >
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={src}
                      alt={name}
                      className={cn(
                        "mt-0.5 h-7 w-7 shrink-0 rounded-full object-cover object-top border",
                        cm.author_key === "ririn"
                          ? "border-[#eab848]"
                          : "border-ink-fixed"
                      )}
                    />
                  ) : (
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card text-[10px] font-bold">
                      {name[0]}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-foreground">
                        {name}{" "}
                        <span className="font-normal text-[10px] text-muted-foreground">
                          · {formatRelativeAge(cm.created_at, lang)}
                        </span>
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteComment(cm.id)}
                          disabled={deletingId === cm.id}
                          aria-label={dict.gallery.deleteCommentLabel}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-destructive cursor-pointer disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-foreground">
                      {cm.body}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handleAddComment} className="relative flex items-center gap-2 pt-1">
          {commentEmojiOpen && (
            <div className="absolute bottom-full left-0 z-30 mb-2">
              <EmojiStickerPicker
                showStickers={false}
                onClose={() => setCommentEmojiOpen(false)}
                onPickEmoji={(em) => setCommentText((prev) => `${prev}${em}`)}
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => setCommentEmojiOpen((o) => !o)}
            aria-label="Emoji picker"
            className="inline-flex h-11 w-10 shrink-0 items-center justify-center rounded-full border border-input bg-paper text-muted-foreground hover:text-amber-gold cursor-pointer"
          >
            <Smile className="h-4 w-4" />
          </button>
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            maxLength={800}
            enterKeyHint="send"
            placeholder={dict.diary.commentPlaceholder}
            className="min-h-[44px] flex-1 rounded-full border border-input bg-paper px-4 text-[16px] text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
          />
          <button
            type="submit"
            disabled={isSending || !commentText.trim()}
            aria-label={dict.gallery.sendComment}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink-fixed text-cream-fixed transition-colors hover:bg-ink-fixed/90 disabled:opacity-45 cursor-pointer"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
