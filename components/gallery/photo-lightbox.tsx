"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  MessageCircle,
  Plus,
  Send,
  Smile,
  Trash2,
  X,
} from "lucide-react";
import { EmojiStickerPicker } from "@/components/stickers/emoji-sticker-picker";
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
import {
  useAvatars,
  useCoupleProfile,
  useCurrentPerson,
} from "@/components/avatar-context";
import { formatRelativeAge } from "@/lib/geo";
import { cn, downloadSignedPhoto, formatFriendlyDate } from "@/lib/utils";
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
  const profile = useCoupleProfile();
  const currentPerson = useCurrentPerson();
  const touchStartX = useRef<number | null>(null);
  const commentsEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const blurTimerRef = useRef<number | null>(null);

  const [commentText, setCommentText] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [vvBox, setVvBox] = useState<{ top: number; height: number } | null>(null);
  const [reactPickerOpen, setReactPickerOpen] = useState(false);
  const [commentEmojiOpen, setCommentEmojiOpen] = useState(false);

  const isOpen = activeIndex !== null && photos[activeIndex] !== undefined;
  const activePhoto = isOpen ? photos[activeIndex] : null;
  const reactions = activePhoto?.reactions ?? [];
  const comments = activePhoto?.comments ?? [];

  // Track iOS/Android visualViewport so comment input & Send button stay right above the keyboard
  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;
    const vv = window.visualViewport;
    if (!vv) return;

    const update = () => {
      // Apply dynamic box whenever viewport differs from full window (mobile keyboard or browser chrome)
      const isCompact = window.innerWidth < 1024;
      if (isCompact) {
        setVvBox({ top: vv.offsetTop, height: vv.height });
      } else {
        setVvBox(null);
      }
    };

    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      setVvBox(null);
    };
  }, [isOpen]);

  // Cleanup delayed blur timer on unmount
  useEffect(() => {
    return () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
    };
  }, []);

  // Body scroll lock & keyboard navigation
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

  // Smoothly reveal the latest comment after posting
  useEffect(() => {
    if (isOpen && comments.length > 0) {
      commentsEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [isOpen, comments.length]);

  if (
    !isOpen ||
    !activePhoto ||
    activeIndex === null ||
    typeof document === "undefined"
  ) {
    return null;
  }

  const isKeyboardOpen =
    isInputFocused ||
    (vvBox !== null &&
      typeof window !== "undefined" &&
      vvBox.height < window.innerHeight * 0.76);

  const goPrev = () => {
    setCommentError(null);
    onNavigate((activeIndex - 1 + photos.length) % photos.length);
  };
  const goNext = () => {
    setCommentError(null);
    onNavigate((activeIndex + 1) % photos.length);
  };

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
    setCommentError(null);
    const res = await togglePhotoReactionAction(activePhoto.id, emoji);
    if (res.error) {
      setCommentError(res.error);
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
    setCommentError(null);
    setIsSending(true);
    try {
      const res = await addPhotoCommentAction(activePhoto.id, trimmed);
      if (res.error || !res.data) {
        const msg = res.error ?? dict.common.errorGeneric;
        setCommentError(msg);
        toast.error(msg);
        return;
      }
      setCommentText("");
      onUpdateEngagement?.(activePhoto.id, {
        comments: [...comments, res.data],
      });
      // Keep list scrolled to the newly added comment
      requestAnimationFrame(() => {
        commentsEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      });
    } catch {
      const msg = dict.common.errorGeneric;
      setCommentError(msg);
      toast.error(msg);
    } finally {
      setIsSending(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    setCommentError(null);
    setDeletingCommentId(commentId);
    const res = await deletePhotoCommentAction(commentId);
    setDeletingCommentId(null);
    if (res.error) {
      setCommentError(res.error);
      toast.error(res.error);
      return;
    }
    onUpdateEngagement?.(activePhoto.id, {
      comments: comments.filter((c) => c.id !== commentId),
    });
    toast.success(dict.gallery.commentDeleted);
  };

  const handleDownload = async () => {
    if (!activePhoto.signedUrl || isDownloading) return;
    setIsDownloading(true);
    const ok = await downloadSignedPhoto(
      activePhoto.signedUrl,
      activePhoto.caption || `untuk-ririn-${activePhoto.taken_on ?? "photo"}`
    );
    setIsDownloading(false);
    if (ok) toast.success("Photo downloaded 💛");
    else toast.error(dict.common.errorGeneric);
  };

  const groupedReactions = new Map<string, PhotoReaction[]>();
  for (const r of reactions) {
    const list = groupedReactions.get(r.emoji) ?? [];
    list.push(r);
    groupedReactions.set(r.emoji, list);
  }

  const overlayStyle: React.CSSProperties | undefined = vvBox
    ? {
        top: `${vvBox.top}px`,
        height: `${vvBox.height}px`,
        bottom: "auto",
      }
    : undefined;

  // Render via portal directly on document.body so parent overflow/transform never traps mobile fixed layout
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activePhoto.caption || dict.gallery.noCaption}
      style={overlayStyle}
      className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-[#16110f]/95 text-[#faf6f0] backdrop-blur-sm lg:flex-row"
    >
      {/* Left / Top: Photo viewer (compacts smoothly on mobile when keyboard opens!) */}
      <div
        className={cn(
          "relative flex min-h-0 flex-col transition-all duration-200 lg:h-full lg:flex-1",
          isKeyboardOpen ? "h-[88px] shrink-0 bg-[#16110f]" : "flex-1 min-h-[150px]"
        )}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className={cn(
            "flex shrink-0 items-center justify-between px-3 sm:px-6",
            isKeyboardOpen ? "py-2" : "py-2.5 pt-safe"
          )}
        >
          {isKeyboardOpen ? (
            <button
              type="button"
              onClick={() => inputRef.current?.blur()}
              className="flex min-w-0 items-center gap-2.5 text-left cursor-pointer"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePhoto.signedUrl}
                alt={activePhoto.caption || dict.gallery.noCaption}
                className="h-12 w-12 shrink-0 rounded-xl object-cover border border-cream-fixed/25"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-cream-fixed">
                  {activePhoto.caption || dict.gallery.noCaption}
                </p>
                <p className="text-[10.5px] text-cream-fixed/65">
                  {activeIndex + 1} / {photos.length}
                </p>
              </div>
            </button>
          ) : (
            <span className="rounded-full bg-cream-fixed/12 px-3 py-1 text-xs font-medium text-cream-fixed/90">
              {activeIndex + 1} / {photos.length}
            </span>
          )}

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => void handleDownload()}
              disabled={isDownloading}
              aria-label="Download photo"
              title="Download photo"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream-fixed/12 text-cream-fixed transition-colors hover:bg-cream-fixed/25 cursor-pointer disabled:opacity-50"
            >
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={dict.common.close}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream-fixed/12 text-cream-fixed transition-colors hover:bg-cream-fixed/25 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {!isKeyboardOpen && (
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-3 sm:px-14">
            {photos.length > 1 && (
              <button
                type="button"
                onClick={goPrev}
                aria-label={dict.gallery.lightboxPrev}
                className="hidden sm:inline-flex absolute left-4 h-11 w-11 items-center justify-center rounded-full bg-cream-fixed/12 text-cream-fixed transition-colors hover:bg-cream-fixed/25 cursor-pointer"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activePhoto.signedUrl}
              alt={activePhoto.caption || dict.gallery.noCaption}
              className="max-h-full max-w-full rounded-2xl object-contain shadow-2xl select-none"
            />

            {photos.length > 1 && (
              <button
                type="button"
                onClick={goNext}
                aria-label={dict.gallery.lightboxNext}
                className="hidden sm:inline-flex absolute right-4 h-11 w-11 items-center justify-center rounded-full bg-cream-fixed/12 text-cream-fixed transition-colors hover:bg-cream-fixed/25 cursor-pointer"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Right / Bottom: Attribution, Reactions & Comments Panel */}
      <aside
        className={cn(
          "flex w-full min-h-0 flex-col overflow-hidden rounded-t-3xl border-t border-border bg-paper text-foreground shadow-2xl lg:h-full lg:max-h-none lg:w-[390px] lg:shrink-0 lg:rounded-none lg:border-l lg:border-t-0",
          isKeyboardOpen ? "flex-1" : "max-h-[60%] shrink-0 lg:max-h-none"
        )}
      >
        {/* Subtle drag handle cue on mobile */}
        <div
          aria-hidden="true"
          className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border lg:hidden"
        />

        {/* Header with uploader attribution (hidden briefly when typing on tiny screens) */}
        {!isKeyboardOpen && (
          <div className="flex shrink-0 items-start justify-between gap-2 border-b border-border/80 px-4 py-2.5 lg:py-3.5">
            <div className="min-w-0 space-y-0.5">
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
              <p className="font-hand text-lg leading-snug text-foreground lg:text-xl">
                {activePhoto.caption || (
                  <span className="italic text-xs text-muted-foreground">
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
            <div className="hidden lg:flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleDownload()}
                disabled={isDownloading}
                aria-label="Download photo"
                title="Download photo"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-50"
              >
                {isDownloading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={dict.common.close}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Reactions strip — horizontally scrollable on narrow 320px screens */}
        <div className="relative shrink-0 border-b border-border/80 px-4 py-2.5">
          {!isKeyboardOpen && (
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {dict.gallery.reactionsTitle}
            </p>
          )}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:flex-wrap lg:overflow-x-visible">
            {Array.from(
              new Set([
                ...PHOTO_REACTION_EMOJIS.slice(0, 8),
                ...reactions.map((r) => r.emoji),
              ])
            ).map((emoji) => {
              const list = groupedReactions.get(emoji) ?? [];
              const mine = list.some((r) => r.author_key === currentPerson);
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void handleToggleReaction(emoji)}
                  aria-pressed={mine}
                  className={cn(
                    "inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-sm transition-transform active:scale-95 cursor-pointer",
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
              className="inline-flex min-h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full border border-dashed border-border bg-paper-cream/60 text-muted-foreground hover:border-amber-gold hover:text-amber-gold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          {reactPickerOpen && (
            <div className="absolute left-3 top-full z-40 mt-1">
              <EmojiStickerPicker
                showStickers={false}
                onClose={() => setReactPickerOpen(false)}
                onPickEmoji={(em) => {
                  setReactPickerOpen(false);
                  void handleToggleReaction(em);
                }}
              />
            </div>
          )}
          {!isKeyboardOpen && reactions.length > 0 && (
            <p className="mt-1.5 text-[10.5px] text-muted-foreground">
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

        {/* Comments list — scrollable internal region */}
        <div className="pane-scroll min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-4 py-2.5">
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
                const name =
                  cm.author_key === "ririn"
                    ? profile.wifeName
                    : profile.husbandName;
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
                            disabled={deletingCommentId === cm.id}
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
              <div ref={commentsEndRef} />
            </div>
          )}
        </div>

        {/* Inline error feedback (never hidden behind overlay on mobile!) */}
        {commentError && (
          <p
            role="alert"
            className="shrink-0 border-t border-destructive/25 bg-destructive/10 px-4 py-1.5 text-[11px] font-medium text-destructive"
          >
            {commentError}
          </p>
        )}

        {/* Always-visible comment composer: 16px text on mobile prevents iOS Safari auto-zoom! */}
        <form
          onSubmit={handleSendComment}
          className={cn(
            "relative flex shrink-0 items-center gap-2 border-t border-border/80 bg-paper px-3 pt-2.5",
            isKeyboardOpen ? "pb-2.5" : "pb-safe"
          )}
        >
          {commentEmojiOpen && (
            <div className="absolute bottom-full left-2 z-40 mb-2">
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
            onPointerDown={(e) => e.preventDefault()}
            className="inline-flex h-11 w-10 shrink-0 items-center justify-center rounded-full border border-input bg-paper-cream/65 text-muted-foreground hover:text-amber-gold cursor-pointer"
          >
            <Smile className="h-4 w-4" />
          </button>
          <input
            ref={inputRef}
            type="text"
            value={commentText}
            onChange={(e) => {
              setCommentText(e.target.value);
              if (commentError) setCommentError(null);
            }}
            onFocus={() => {
              if (blurTimerRef.current !== null) {
                window.clearTimeout(blurTimerRef.current);
                blurTimerRef.current = null;
              }
              setIsInputFocused(true);
            }}
            onBlur={() => {
              // Delay layout collapse slightly so tapping Send never shifts the button away mid-tap
              if (blurTimerRef.current !== null) {
                window.clearTimeout(blurTimerRef.current);
              }
              blurTimerRef.current = window.setTimeout(() => {
                setIsInputFocused(false);
                blurTimerRef.current = null;
              }, 180);
            }}
            enterKeyHint="send"
            autoComplete="off"
            maxLength={600}
            placeholder={dict.gallery.commentPlaceholder}
            className="min-h-[44px] flex-1 rounded-full border border-input bg-paper-cream/65 px-4 text-[16px] text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
          />
          <button
            type="submit"
            disabled={isSending || !commentText.trim()}
            aria-label={dict.gallery.sendComment}
            onPointerDown={(e) => {
              // Prevent input blur before submit fires on mobile/desktop taps
              if (commentText.trim()) e.preventDefault();
            }}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink-fixed text-cream-fixed transition-colors hover:bg-ink-fixed/90 disabled:opacity-45 cursor-pointer"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </form>
      </aside>
    </div>,
    document.body
  );
}
