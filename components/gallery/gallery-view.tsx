"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Image as ImageIcon, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import type {
  MilestoneKey,
  PhotoComment,
  PhotoReaction,
  SignedPhoto,
} from "@/lib/types";
import {
  deletePhotoAction,
  loadMorePhotosAction,
  togglePhotoReactionAction,
  updatePhotoAction,
} from "@/lib/actions/photos";
import { cn, downloadSignedPhoto, formatFriendlyDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PhotoUploader } from "@/components/photo-uploader";
import { PhotoLightbox } from "./photo-lightbox";
import { AuthorAvatarBadge, PhotoReactionsBar } from "./photo-reactions-bar";

const POLAROID_TILTS = [
  "sm:-rotate-[1.2deg]",
  "sm:rotate-[1.1deg]",
  "sm:-rotate-[0.5deg]",
  "sm:rotate-[0.9deg]",
];

export function GalleryView({
  initialPhotos,
  initialTotalCount,
}: {
  initialPhotos: SignedPhoto[];
  initialTotalCount?: number;
}) {
  const router = useRouter();
  const { lang, dict } = useLanguage();
  const [photos, setPhotos] = useState<SignedPhoto[]>(initialPhotos);
  const [totalCount, setTotalCount] = useState<number>(
    initialTotalCount ?? initialPhotos.length
  );
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [filter, setFilter] = useState<"all" | "recent7" | "milestones">("all");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [nowMs] = useState<number>(() => Date.now());
  const [uploadOpen, setUploadOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [editTarget, setEditTarget] = useState<SignedPhoto | null>(null);
  const [editCaption, setEditCaption] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editMilestone, setEditMilestone] = useState<MilestoneKey | "">("");
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SignedPhoto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const sevenDaysAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;
  const recentPhotos = photos.filter((p) => {
    const ts = Date.parse(p.created_at);
    return Number.isFinite(ts) && ts >= sevenDaysAgoMs;
  });

  const visiblePhotos =
    filter === "milestones"
      ? photos.filter((p) => Boolean(p.milestone_key))
      : filter === "recent7"
      ? recentPhotos
      : photos;

  const handleCardDownload = async (photo: SignedPhoto) => {
    if (!photo.signedUrl || downloadingId) return;
    setDownloadingId(photo.id);
    const ok = await downloadSignedPhoto(
      photo.signedUrl,
      photo.caption || `untuk-ririn-${photo.taken_on ?? "photo"}`
    );
    setDownloadingId(null);
    if (ok) toast.success("Photo downloaded 💛");
    else toast.error(dict.common.errorGeneric);
  };

  const openEdit = (photo: SignedPhoto) => {
    setEditTarget(photo);
    setEditCaption(photo.caption);
    setEditDate(photo.taken_on ?? "");
    setEditMilestone((photo.milestone_key as MilestoneKey) ?? "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setIsSaving(true);
    const res = await updatePhotoAction(editTarget.id, {
      caption: editCaption.trim(),
      taken_on: editDate || null,
      milestone_key: editMilestone || null,
    });
    setIsSaving(false);
    if (res.error || !res.data) {
      toast.error(res.error ?? dict.common.errorGeneric);
      return;
    }
    setPhotos((prev) =>
      prev.map((p) =>
        p.id === editTarget.id
          ? {
              ...p,
              caption: res.data!.caption,
              taken_on: res.data!.taken_on,
              milestone_key: res.data!.milestone_key,
            }
          : p
      )
    );
    toast.success(dict.common.savedToast);
    setEditTarget(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const res = await deletePhotoAction(deleteTarget.id, deleteTarget.storage_path);
    setIsDeleting(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setPhotos((prev) => prev.filter((p) => p.id !== deleteTarget.id));
    setTotalCount((c) => Math.max(0, c - 1));
    toast.success(dict.common.deletedToast);
    setDeleteTarget(null);
    router.refresh();
  };

  const updatePhotoEngagement = (
    photoId: string,
    next: { reactions?: PhotoReaction[]; comments?: PhotoComment[] }
  ) => {
    setPhotos((prev) =>
      prev.map((p) =>
        p.id === photoId
          ? {
              ...p,
              reactions: next.reactions ?? p.reactions ?? [],
              comments: next.comments ?? p.comments ?? [],
            }
          : p
      )
    );
  };

  const handleQuickReact = async (photo: SignedPhoto, emoji: string) => {
    const res = await togglePhotoReactionAction(photo.id, emoji);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    const existing = photo.reactions ?? [];
    if (res.action === "added" && res.reaction) {
      updatePhotoEngagement(photo.id, {
        reactions: [...existing, res.reaction],
      });
    } else if (res.action === "removed" && res.author_key) {
      updatePhotoEngagement(photo.id, {
        reactions: existing.filter(
          (r) => !(r.emoji === emoji && r.author_key === res.author_key)
        ),
      });
    }
  };

  const handleLoadMore = async () => {
    if (isLoadingMore || photos.length >= totalCount) return;
    setIsLoadingMore(true);
    const res = await loadMorePhotosAction(photos.length, 24);
    setIsLoadingMore(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    if (res.data && res.data.length > 0) {
      setPhotos((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...res.data!.filter((p) => !seen.has(p.id))];
      });
    }
    if (typeof res.total === "number") setTotalCount(res.total);
  };

  const getMilestoneLabel = (key: string | null) => {
    if (!key) return null;
    return dict.timeline.milestones.find((m) => m.key === key)?.label ?? null;
  };

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col overflow-hidden px-2.5 py-2 sm:px-4 sm:py-3">
      {/* Scrapbook Dotted Journal Page — fits inside 100dvh, internal scroll only */}
      <div className="paper-dotted pane-scroll page-scroll-pad flex h-full min-h-0 flex-1 flex-col overflow-y-auto rounded-[1.5rem] border border-border p-4 paper-shadow sm:p-7">
        <div className="flex flex-col items-start justify-between gap-4 border-b border-border/80 pb-5 sm:flex-row sm:items-end">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-gold">
              {dict.gallery.eyebrow}
            </p>
            <h1 className="mt-1.5 font-serif text-3xl font-semibold text-foreground sm:text-4xl">
              {dict.gallery.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {dict.gallery.subtitle}
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="w-full sm:w-auto shrink-0"
          >
            <Plus className="h-4 w-4" />
            {dict.gallery.uploadButton}
          </Button>
        </div>

        {/* Filters */}
        {photos.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={cn(
                "inline-flex min-h-[38px] items-center rounded-full border px-4 text-xs font-medium transition-colors cursor-pointer",
                filter === "all"
                  ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                  : "border-border bg-paper text-muted-foreground hover:bg-card"
              )}
            >
              {dict.gallery.filterAll} ({photos.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("recent7")}
              className={cn(
                "inline-flex min-h-[38px] items-center rounded-full border px-4 text-xs font-medium transition-colors cursor-pointer",
                filter === "recent7"
                  ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                  : "border-border bg-paper text-muted-foreground hover:bg-card"
              )}
            >
              Last 7 Days ({recentPhotos.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("milestones")}
              className={cn(
                "inline-flex min-h-[38px] items-center rounded-full border px-4 text-xs font-medium transition-colors cursor-pointer",
                filter === "milestones"
                  ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                  : "border-border bg-paper text-muted-foreground hover:bg-card"
              )}
            >
              {dict.gallery.filterMilestones} (
              {photos.filter((p) => Boolean(p.milestone_key)).length})
            </button>
          </div>
        )}

        {/* Empty state */}
        {visiblePhotos.length === 0 ? (
          <div className="mt-8 flex flex-col items-center rounded-3xl border border-dashed border-amber-gold/45 bg-paper-cream/55 px-6 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-paper text-amber-gold soft-shadow-sm">
              <ImageIcon className="h-8 w-8" />
            </div>
            <h2 className="mt-5 font-serif text-2xl font-semibold text-foreground">
              {dict.gallery.emptyTitle}
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              {dict.gallery.emptyDesc}
            </p>
            <Button type="button" onClick={() => setUploadOpen(true)} className="mt-6">
              <Plus className="h-4 w-4" />
              {dict.gallery.uploadButton}
            </Button>
          </div>
        ) : (
          /* Polaroid Scrapbook Grid with Washi Tape */
          <div className="mt-10 columns-1 gap-7 sm:columns-2 lg:columns-3 space-y-7">
            {visiblePhotos.map((photo, idx) => {
              const milestoneLabel = getMilestoneLabel(photo.milestone_key);
              return (
                <figure
                  key={photo.id}
                  className={cn(
                    "polaroid-card relative break-inside-avoid rounded-xl p-3 pb-4 transition-transform duration-300 hover:rotate-0 hover:-translate-y-0.5",
                    POLAROID_TILTS[idx % POLAROID_TILTS.length]
                  )}
                >
                  {/* Washi tape strip */}
                  <div
                    aria-hidden="true"
                    className="washi-tape pointer-events-none absolute -top-2.5 left-1/2 h-5 w-16 -translate-x-1/2 -rotate-2 rounded-[2px]"
                  />

                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="block w-full overflow-hidden rounded-lg bg-card cursor-pointer"
                    aria-label={photo.caption || dict.gallery.noCaption}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.thumbUrl || photo.signedUrl}
                      alt={photo.caption || dict.gallery.noCaption}
                      loading="lazy"
                      decoding="async"
                      className="h-auto w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                    />
                  </button>

                  <figcaption className="mt-3 px-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "font-hand text-xl leading-snug text-foreground",
                            !photo.caption && "italic text-muted-foreground text-base"
                          )}
                        >
                          {photo.caption || dict.gallery.noCaption}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          {photo.author_key && (
                            <AuthorAvatarBadge
                              authorKey={photo.author_key}
                              size="xs"
                              showName={true}
                            />
                          )}
                          {photo.taken_on && (
                            <span>{formatFriendlyDate(photo.taken_on, lang)}</span>
                          )}
                          {milestoneLabel && (
                            <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-medium text-amber-gold">
                              {milestoneLabel}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center">
                        <button
                          type="button"
                          onClick={() => void handleCardDownload(photo)}
                          disabled={downloadingId === photo.id}
                          aria-label="Download photo"
                          title="Download photo"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-amber-gold cursor-pointer disabled:opacity-50"
                        >
                          {downloadingId === photo.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(photo)}
                          aria-label={dict.common.edit}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-foreground cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(photo)}
                          aria-label={dict.common.delete}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-destructive cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <PhotoReactionsBar
                      reactions={photo.reactions ?? []}
                      comments={photo.comments ?? []}
                      onToggleReaction={(emoji) =>
                        void handleQuickReact(photo, emoji)
                      }
                      onOpenComments={() => setLightboxIndex(idx)}
                      compact
                    />
                  </figcaption>
                </figure>
              );
            })}
          </div>
        )}

        {photos.length < totalCount && (
          <div className="mt-8 flex justify-center">
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleLoadMore()}
              disabled={isLoadingMore}
            >
              {isLoadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
              {lang === "id"
                ? `Muat lebih banyak (${photos.length}/${totalCount})`
                : lang === "tl"
                ? `Mag-load pa (${photos.length}/${totalCount})`
                : `Load more photos (${photos.length}/${totalCount})`}
            </Button>
          </div>
        )}
      </div>

      {/* Upload Dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{dict.gallery.uploadTitle}</DialogTitle>
            <DialogDescription>{dict.gallery.uploadDesc}</DialogDescription>
          </DialogHeader>
          <PhotoUploader
            onUploaded={(newPhotos) => {
              setPhotos((prev) => [...newPhotos, ...prev]);
              setUploadOpen(false);
              router.refresh();
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Caption Dialog */}
      <Dialog
        open={editTarget !== null}
        onOpenChange={(open) => !open && setEditTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.gallery.editCaptionTitle}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="photo-caption">{dict.gallery.captionLabel}</Label>
              <Input
                id="photo-caption"
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
                placeholder={dict.gallery.captionPlaceholder}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="photo-date">{dict.gallery.dateLabel}</Label>
              <Input
                id="photo-date"
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="photo-milestone">
                {dict.gallery.milestoneLabel}
              </Label>
              <select
                id="photo-milestone"
                value={editMilestone}
                onChange={(e) =>
                  setEditMilestone(e.target.value as MilestoneKey | "")
                }
                className="flex min-h-[46px] w-full rounded-2xl border border-input bg-paper px-4 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">{dict.gallery.milestoneNone}</option>
                {dict.timeline.milestones.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label} — {m.title}
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
              >
                {dict.common.cancel}
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSaving ? dict.common.saving : dict.common.save}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.gallery.deleteConfirmTitle}</DialogTitle>
            <DialogDescription>{dict.gallery.deleteConfirmDesc}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              {dict.common.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDelete}
              disabled={isDeleting}
            >
              {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isDeleting ? dict.common.deleting : dict.common.delete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PhotoLightbox
        photos={visiblePhotos}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={setLightboxIndex}
        onUpdateEngagement={updatePhotoEngagement}
      />
    </div>
  );
}
