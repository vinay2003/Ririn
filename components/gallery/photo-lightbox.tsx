"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageCircle,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  PHOTO_REACTION_EMOJIS,
  type PhotoComment,
  type PhotoReaction,
  type SignedPhoto,
} from "@/lib/types";
import {
  addPhotoCommentAction,
  deletePhotoCommentAction,
  togglePhotoReactionAction,
} from "@/lib/actions/photos";
import { useLanguage } from "@/lib/i18n/context";
import { useAvatars, useCurrentPerson } from "@/components/avatar-context";
import { formatRelativeAge } from "@/lib/geo";
import { cn, formatFriendlyDate } from "@/lib/utils";
import { AuthorAvatarBadge } from "./photo-reactions-bar";

interface PhotoLightboxProps {
  photos: SignedPhoto[];
  activeIndex: number | null;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
  onUpdateEngagement?: (
    photoId: string,
    next: { reactions?: PhotoReaction[]; comments?: PhotoComment[] }
  ) => void;
}

export function PhotoLightbox({
  photos,
  activeIndex,
  onClose,
  onNavigate,
  onUpdateEngagement,
}: PhotoLightboxProps) {
  const { lang, dict } = useLanguage();
  const avatars = useAvatars();
  const currentPerson = useCurrentPerson();
  const touchStartX = useRef<number | null>(null);
  const [commentText, setCommentText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);

  const isOpen = activeIndex !== null && photos[activeIndex] !== undefined;
  const activePhoto = isOpen ? photos[activeIndex] : null;
  const reactions = activePhoto?.reactions ?? [];
  const comments = activePhoto?.comments ?? [];

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;

    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";
      if (e.key === "Escape") onClose();
      if (!isTyping && e.key === "ArrowLeft" && photos.length > 1) {
        onNavigate((activeIndex - 1 + photos.length) % photos.length);
      }
      if (!isTyping && e.key === "ArrowRight" && photos.length > 1) {
        onNavigate((activeIndex + 1) % photos.length);
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKey);
    };
  }, [isOpen, activeIndex, photos.length, onClose, onNavigate]);

  if (!isOpen || !activePhoto || activeIndex === null) return null;

  const goPrev = () =>
    onNavigate((activeIndex - 1 + photos.length) % photos.length);
  const goNext = () => onNavigate((activeIndex + 1) % photos.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || photos.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    if (Math.abs(delta) > 56) {
      if (delta > 0) goPrev();
      else goNext();
    }
    touchStartX.current = null;
  };

  const handleToggleReaction = async (emoji: string) => {
    const res = await togglePhotoReactionAction(activePhoto.id, emoji);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    if (res.action === "added" && res.reaction) {
      onUpdateEngagement?.(activePhoto.id, {
        reactions: [...reactions, res.reaction],
      });
    } else if (res.action === "removed" && res.author_key) {
      onUpdateEngagement?.(activePhoto.id, {
        reactions: reactions.filter(
          (r) => !(r.emoji === emoji && r.author_key === res.author_key)
        ),
      });
    }
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || isSending) return;
    setIsSending(true);
    const res = await addPhotoCommentAction(activePhoto.id, trimmed);
    setIsSending(false);
    if (res.error || !res.data) {
      toast.error(res.error ?? dict.common.errorGeneric);
      return;
    }
    setCommentText("");
    onUpdateEngagement?.(activePhoto.id, {
      comments: [...comments, res.data],
    });
  };

  const handleDeleteComment = async (commentId: string) => {
    setDeletingCommentId(commentId);
    const res = await deletePhotoCommentAction(commentId);
    setDeletingCommentId(null);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    onUpdateEngagement?.(activePhoto.id, {
      comments: comments.filter((c) => c.id !== commentId),
    });
    toast.success(dict.gallery.commentDeleted);
  };

  const groupedReactions = new Map<string, PhotoReaction[]>();
  for (const r of reactions) {
    const list = groupedReactions.get(r.emoji) ?? [];
    list.push(r);
    groupedReactions.set(r.emoji, list);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activePhoto.caption || dict.gallery.noCaption}
      className="fixed inset-0 z-50 flex flex-col bg-espresso/95 text-ivory backdrop-blur-sm lg:flex-row"
    >
      {/* Left: Photo viewer */}
      <div
        className="relative flex min-h-[42vh] flex-1 flex-col lg:min-h-0"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="flex items-center justify-between px-4 py-3 pt-safe sm:px-6">
          <span className="rounded-full bg-ivory/10 px-3 py-1 text-xs font-medium text-ivory/85">
            {activeIndex + 1} / {photos.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={dict.common.close}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-ivory/10 text-ivory transition-colors hover:bg-ivory/20 cursor-pointer lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative flex flex-1 items-center justify-center px-4 pb-4 sm:px-14">
          {photos.length > 1 && (
            <button
              type="button"
              onClick={goPrev}
              aria-label={dict.gallery.lightboxPrev}
              className="hidden sm:inline-flex absolute left-4 h-11 w-11 items-center justify-center rounded-full bg-ivory/12 text-ivory transition-colors hover:bg-ivory/25 cursor-pointer"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activePhoto.signedUrl}
            alt={activePhoto.caption || dict.gallery.noCaption}
            className="max-h-[44vh] max-w-full rounded-2xl object-contain shadow-2xl select-none lg:max-h-[82vh]"
          />

          {photos.length > 1 && (
            <button
              type="button"
              onClick={goNext}
              aria-label={dict.gallery.lightboxNext}
              className="hidden sm:inline-flex absolute right-4 h-11 w-11 items-center justify-center rounded-full bg-ivory/12 text-ivory transition-colors hover:bg-ivory/25 cursor-pointer"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
        </div>
      </div>

      {/* Right / Bottom: Attribution, Reactions & Comments Panel */}
      <aside className="flex max-h-[54vh] w-full flex-col rounded-t-3xl border-t border-border bg-paper text-foreground shadow-2xl lg:h-full lg:max-h-none lg:w-[370px] lg:rounded-none lg:border-l lg:border-t-0">
        {/* Header with uploader attribution */}
        <div className="flex items-start justify-between gap-2 border-b border-border/80 px-4 py-3.5">
          <div className="min-w-0 space-y-1">
            {activePhoto.author_key ? (
              <AuthorAvatarBadge
                authorKey={activePhoto.author_key}
                size="sm"
                prefix={dict.gallery.addedBy}
              />
            ) : (
              <span className="text-xs font-semibold text-amber-gold">
                {dict.gallery.eyebrow}
              </span>
            )}
            <p className="font-hand text-xl leading-snug text-foreground">
              {activePhoto.caption || (
                <span className="italic text-sm text-muted-foreground">
                  {dict.gallery.noCaption}
                </span>
              )}
            </p>
            {activePhoto.taken_on && (
              <p className="text-[11px] text-muted-foreground">
                {formatFriendlyDate(activePhoto.taken_on, lang)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={dict.common.close}
            className="hidden lg:inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Reactions strip */}
        <div className="border-b border-border/80 px-4 py-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {dict.gallery.reactionsTitle}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {PHOTO_REACTION_EMOJIS.map((emoji) => {
              const list = groupedReactions.get(emoji) ?? [];
              const mine = list.some((r) => r.author_key === currentPerson);
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void handleToggleReaction(emoji)}
                  aria-pressed={mine}
                  className={cn(
                    "inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-2.5 text-sm transition-transform active:scale-95 cursor-pointer",
                    mine
                      ? "border-amber-gold bg-amber-gold/20 text-foreground"
                      : list.length > 0
                      ? "border-border bg-card text-foreground"
                      : "border-border/80 bg-paper-cream/55 hover:border-amber-gold/60"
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
                            alt={r.author_key === "ririn" ? "Ririn" : "Vinay"}
                            className={cn(
                              "h-4 w-4 rounded-full object-cover object-top border",
                              r.author_key === "ririn"
                                ? "border-[#eab848]"
                                : "border-espresso"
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
          </div>
          {reactions.length > 0 && (
            <p className="mt-2 text-[10.5px] text-muted-foreground">
              {reactions
                .map(
                  (r) =>
                    `${r.author_key === "ririn" ? "Ririn" : "Vinay"} ${r.emoji}`
                )
                .join(" · ")}
            </p>
          )}
        </div>

        {/* Comments list */}
        <div className="pane-scroll flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <MessageCircle className="h-3 w-3 text-amber-gold" />
            {dict.gallery.commentsTitle} ({comments.length})
          </p>

          {comments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-paper-cream/45 px-3 py-4 text-center text-xs text-muted-foreground">
              {dict.gallery.noCommentsYet}
            </p>
          ) : (
            <div className="space-y-2">
              {comments.map((cm) => {
                const canDelete = cm.author_key === currentPerson;
                const src =
                  cm.author_key === "ririn" ? avatars.ririn : avatars.vinay;
                const name = cm.author_key === "ririn" ? "Ririn" : "Vinay";
                return (
                  <div
                    key={cm.id}
                    className="flex items-start gap-2.5 rounded-2xl border border-border/75 bg-paper-cream/65 px-3 py-2"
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
                            : "border-espresso"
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
                            disabled={deletingCommentId === cm.id}
                            aria-label={dict.gallery.deleteCommentLabel}
                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-destructive cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <p className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground">
                        {cm.body}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Add comment form */}
        <form
          onSubmit={handleSendComment}
          className="flex items-center gap-2 border-t border-border/80 bg-paper px-3 py-2.5 pb-safe"
        >
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            maxLength={600}
            placeholder={dict.gallery.commentPlaceholder}
            className="min-h-[40px] flex-1 rounded-full border border-input bg-paper-cream/55 px-3.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <button
            type="submit"
            disabled={isSending || !commentText.trim()}
            aria-label={dict.gallery.sendComment}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-espresso text-ivory transition-colors hover:bg-espresso/90 disabled:opacity-45 cursor-pointer"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </form>
      </aside>
    </div>
  );
}
