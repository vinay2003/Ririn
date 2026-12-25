"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookHeart,
  Calendar,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Search,
  Share2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import {
  MOOD_OPTIONS,
  type DiaryEntryWithPhotos,
  type SignedPhoto,
} from "@/lib/types";
import {
  createDiaryEntryAction,
  deleteDiaryEntryAction,
  loadMoreDiaryEntriesAction,
  updateDiaryEntryAction,
} from "@/lib/actions/diary";
import {
  createPhotoUploadUrlsAction,
  savePhotoRecordsAction,
} from "@/lib/actions/photos";
import { compressImageFile, isSupportedImageFile } from "@/lib/image-compression";
import { createClient } from "@/lib/supabase/client";
import { cn, formatFriendlyDate, todayIsoDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PhotoLightbox } from "@/components/gallery/photo-lightbox";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import { shareOrDownloadMemoryCard } from "@/lib/memory-card";
import { AuthorAvatarBadge } from "@/components/gallery/photo-reactions-bar";
import { EntryEngagement } from "@/components/diary/entry-engagement";
import { PhotoUploader } from "@/components/photo-uploader";

interface StagedFile {
  id: string;
  blob: Blob;
  ext: string;
  contentType: string;
  previewUrl: string;
}

export function DiaryView({
  initialEntries,
  initialTotalCount,
}: {
  initialEntries: DiaryEntryWithPhotos[];
  initialTotalCount?: number;
}) {
  const router = useRouter();
  const { lang, dict } = useLanguage();
  const coupleProfile = useCoupleProfile();
  const currentPerson = useCurrentPerson();
  const draftStorageKey = `ririn_diary_draft_${coupleProfile.key}_${currentPerson}`;
  const [entries, setEntries] = useState<DiaryEntryWithPhotos[]>(initialEntries);
  const [totalCount, setTotalCount] = useState<number>(
    initialTotalCount ?? initialEntries.length
  );
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [isExportingCard, setIsExportingCard] = useState(false);
  const [search, setSearch] = useState("");
  const [moodFilter, setMoodFilter] = useState<string>("all");

  // Diarly split-pane selection & mode
  const [selectedId, setSelectedId] = useState<string | null>(
    initialEntries[0]?.id ?? null
  );
  const [mode, setMode] = useState<"read" | "create" | "edit">(
    initialEntries.length === 0 ? "create" : "read"
  );
  const [mobilePane, setMobilePane] = useState<"list" | "editor">("list");
  const historyPushedRef = useRef(false);

  const openMobileEditor = useCallback(() => {
    setMobilePane("editor");
    if (typeof window !== "undefined" && window.innerWidth < 1024 && !historyPushedRef.current) {
      window.history.pushState({ diaryPane: "editor" }, "");
      historyPushedRef.current = true;
    }
  }, []);

  const closeMobileEditor = useCallback(() => {
    if (historyPushedRef.current && typeof window !== "undefined") {
      historyPushedRef.current = false;
      window.history.back();
      return;
    }
    setMobilePane("list");
  }, []);

  // Android / browser hardware back button returns from diary editor to entry list
  useEffect(() => {
    const onPopState = () => {
      if (historyPushedRef.current || mobilePane === "editor") {
        historyPushedRef.current = false;
        setMobilePane("list");
        setMode((prev) => (prev === "read" ? prev : "read"));
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [mobilePane]);

  // Form fields for direct lined-paper editor
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [mood, setMood] = useState("happy");
  const [entryDate, setEntryDate] = useState(todayIsoDate());
  const [stagedFiles, setStagedFiles] = useState<StagedFile[]>([]);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<DiaryEntryWithPhotos | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const [lightbox, setLightbox] = useState<{
    photos: SignedPhoto[];
    index: number;
  } | null>(null);

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === selectedId) ?? null,
    [entries, selectedId]
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      const moodOk = moodFilter === "all" || entry.mood === moodFilter;
      const textOk =
        !q ||
        entry.title.toLowerCase().includes(q) ||
        entry.body.toLowerCase().includes(q);
      return moodOk && textOk;
    });
  }, [entries, moodFilter, search]);

  const clearStaged = () => {
    stagedFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    setStagedFiles([]);
  };

  // #2 Offline Diary Drafts: restore unsent draft for this couple+user
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        title?: string;
        body?: string;
        mood?: string;
        entryDate?: string;
      };
      if (parsed && (parsed.title?.trim() || parsed.body?.trim())) {
        queueMicrotask(() => {
          if (initialEntries.length === 0) {
            setTitle(parsed.title ?? "");
            setBody(parsed.body ?? "");
            if (parsed.mood) setMood(parsed.mood);
            if (parsed.entryDate) setEntryDate(parsed.entryDate);
          }
          setDraftRestored(true);
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, [draftStorageKey, initialEntries.length]);

  // Auto-save unsent draft whenever typing in create mode
  useEffect(() => {
    if (mode !== "create") return;
    if (!title.trim() && !body.trim()) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          draftStorageKey,
          JSON.stringify({ title, body, mood, entryDate, savedAt: Date.now() })
        );
      } catch {
        // Ignore quota errors
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [body, draftStorageKey, entryDate, mode, mood, title]);

  const discardDraft = () => {
    try {
      localStorage.removeItem(draftStorageKey);
    } catch {
      // Ignore
    }
    setDraftRestored(false);
    setTitle("");
    setBody("");
    setMood("happy");
    setEntryDate(todayIsoDate());
  };

  const restoreDraftIntoEditor = () => {
    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        title?: string;
        body?: string;
        mood?: string;
        entryDate?: string;
      };
      setTitle(parsed.title ?? "");
      setBody(parsed.body ?? "");
      if (parsed.mood) setMood(parsed.mood);
      if (parsed.entryDate) setEntryDate(parsed.entryDate);
      clearStaged();
      setMode("create");
      openMobileEditor();
    } catch {
      // Ignore
    }
  };

  const handleExportCard = async (entry: DiaryEntryWithPhotos) => {
    if (isExportingCard) return;
    setIsExportingCard(true);
    try {
      const moodMeta = MOOD_OPTIONS.find((m) => m.key === entry.mood) ?? MOOD_OPTIONS[1];
      const authorLabel = entry.author_key
        ? entry.author_key === "ririn"
          ? coupleProfile.wifeName
          : coupleProfile.husbandName
        : undefined;
      const outcome = await shareOrDownloadMemoryCard({
        title: entry.title,
        body: entry.body,
        dateLabel: formatFriendlyDate(entry.entry_date, lang),
        moodEmoji: moodMeta.emoji,
        authorLabel,
        coupleTitle: coupleProfile.shortTitle,
        photoUrl: entry.photos[0]?.signedUrl ?? null,
      });
      toast.success(
        outcome === "shared"
          ? lang === "id"
            ? "Kartu kenangan dibagikan 💛"
            : "Memory card shared 💛"
          : lang === "id"
          ? "Kartu kenangan diunduh 💛"
          : "Memory card downloaded 💛"
      );
    } catch {
      toast.error(dict.common.errorGeneric);
    } finally {
      setIsExportingCard(false);
    }
  };

  const startCreate = () => {
    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          title?: string;
          body?: string;
          mood?: string;
          entryDate?: string;
        };
        if (parsed && (parsed.title?.trim() || parsed.body?.trim())) {
          setTitle(parsed.title ?? "");
          setBody(parsed.body ?? "");
          setMood(parsed.mood || "happy");
          setEntryDate(parsed.entryDate || todayIsoDate());
          setDraftRestored(true);
          clearStaged();
          setMode("create");
          openMobileEditor();
          return;
        }
      }
    } catch {
      // Ignore
    }
    setTitle("");
    setBody("");
    setMood("happy");
    setEntryDate(todayIsoDate());
    clearStaged();
    setMode("create");
    openMobileEditor();
  };

  const startEdit = (entry: DiaryEntryWithPhotos) => {
    setSelectedId(entry.id);
    setTitle(entry.title);
    setBody(entry.body);
    setMood(entry.mood);
    setEntryDate(entry.entry_date);
    clearStaged();
    setMode("edit");
    openMobileEditor();
  };

  const selectEntry = (entry: DiaryEntryWithPhotos) => {
    setSelectedId(entry.id);
    setMode("read");
    openMobileEditor();
  };

  const handleStageFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsCompressing(true);
    const next: StagedFile[] = [];
    for (const file of Array.from(files)) {
      if (!isSupportedImageFile(file)) {
        toast.error(dict.uploader.invalidFile);
        continue;
      }
      try {
        const compressed = await compressImageFile(file);
        next.push({
          id: crypto.randomUUID(),
          blob: compressed.blob,
          ext: compressed.ext,
          contentType: compressed.contentType,
          previewUrl: compressed.previewUrl,
        });
      } catch (err) {
        const msg =
          err instanceof Error && err.message === "FILE_TOO_LARGE"
            ? "Max 10 MB per photo."
            : dict.uploader.invalidFile;
        toast.error(msg);
      }
    }
    setStagedFiles((prev) => [...prev, ...next]);
    setIsCompressing(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const uploadStagedForEntry = async (entryId: string, dateStr: string) => {
    if (stagedFiles.length === 0) return [];
    const signedReq = await createPhotoUploadUrlsAction(
      stagedFiles.map((f) => ({ ext: f.ext }))
    );
    if (signedReq.error || !signedReq.data) {
      toast.error(signedReq.error ?? dict.uploader.uploadError);
      return [];
    }

    const supabase = createClient();
    const records: Array<{
      storage_path: string;
      caption: string;
      taken_on: string | null;
      entry_id: string;
    }> = [];

    for (let i = 0; i < stagedFiles.length; i++) {
      const f = stagedFiles[i];
      const target = signedReq.data[i];
      if (!target) continue;
      const { error } = await supabase.storage
        .from("memories")
        .uploadToSignedUrl(target.path, target.token, f.blob, {
          contentType: f.contentType,
        });
      if (!error) {
        records.push({
          storage_path: target.path,
          caption: title.trim(),
          taken_on: dateStr,
          entry_id: entryId,
        });
      } else {
        console.error("[DiaryView] photo upload failed:", error);
        toast.error(error.message);
      }
    }
    if (records.length === 0) return [];
    const res = await savePhotoRecordsAction(records);
    if (res.error) {
      toast.error(res.error);
      return [];
    }
    return res.data ?? [];
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setIsSubmitting(true);

    try {
      if (mode === "edit" && selectedEntry) {
        const res = await updateDiaryEntryAction(selectedEntry.id, {
          title: title.trim(),
          body: body.trim(),
          mood,
          entry_date: entryDate,
          language: lang,
        });
        if (res.error || !res.data) {
          toast.error(res.error ?? dict.common.errorGeneric);
          return;
        }
        const uploaded = await uploadStagedForEntry(selectedEntry.id, entryDate);
        setEntries((prev) =>
          prev
            .map((item) =>
              item.id === selectedEntry.id
                ? { ...res.data!, photos: [...uploaded, ...item.photos] }
                : item
            )
            .sort((a, b) => b.entry_date.localeCompare(a.entry_date))
        );
        setMode("read");
        toast.success(dict.diary.savedEdit);
        router.refresh();
      } else {
        const res = await createDiaryEntryAction({
          title: title.trim(),
          body: body.trim(),
          mood,
          entry_date: entryDate,
          language: lang,
        });
        if (res.error || !res.data) {
          toast.error(res.error ?? dict.common.errorGeneric);
          return;
        }
        const uploaded = await uploadStagedForEntry(res.data.id, entryDate);
        const created: DiaryEntryWithPhotos = {
          ...res.data,
          photos: uploaded,
        };
        setEntries((prev) =>
          [created, ...prev].sort((a, b) =>
            b.entry_date.localeCompare(a.entry_date)
          )
        );
        setTotalCount((c) => c + 1);
        try {
          localStorage.removeItem(draftStorageKey);
        } catch {
          // Ignore
        }
        setDraftRestored(false);
        setSelectedId(created.id);
        setMode("read");
        toast.success(dict.diary.savedCreate);
        router.refresh();
      }
      clearStaged();
    } catch {
      toast.error(dict.common.errorGeneric);
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const res = await deleteDiaryEntryAction(deleteTarget.id);
    setIsDeleting(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setEntries((prev) => {
      const next = prev.filter((e) => e.id !== deleteTarget.id);
      if (selectedId === deleteTarget.id) {
        setSelectedId(next[0]?.id ?? null);
        setMode(next.length === 0 ? "create" : "read");
        setMobilePane("list");
      }
      return next;
    });
    toast.success(dict.common.deletedToast);
    setDeleteTarget(null);
    router.refresh();
  };

  const handleLoadMore = async () => {
    if (isLoadingMore || entries.length >= totalCount) return;
    setIsLoadingMore(true);
    const res = await loadMoreDiaryEntriesAction(entries.length, 30);
    setIsLoadingMore(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    if (res.data && res.data.length > 0) {
      setEntries((prev) => {
        const seen = new Set(prev.map((e) => e.id));
        return [...prev, ...res.data!.filter((e) => !seen.has(e.id))];
      });
    }
    if (typeof res.total === "number") setTotalCount(res.total);
  };

  const getMoodMeta = (key: string) =>
    MOOD_OPTIONS.find((m) => m.key === key) ?? MOOD_OPTIONS[1];

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden lg:flex-row">
      {/* ===== LEFT ENTRY LIST PANE (Diarly Timeline) ===== */}
      <section
        className={cn(
          "flex h-full min-h-0 flex-col border-r border-border bg-paper-cream/70 lg:w-[310px] lg:shrink-0 xl:w-[340px]",
          mobilePane === "editor" ? "hidden lg:flex" : "flex flex-1 lg:flex-none"
        )}
      >
        <div className="space-y-3 border-b border-border/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="font-serif text-xl font-semibold text-foreground">
                {dict.diary.title}
              </h1>
              <p className="text-[11px] text-muted-foreground">
                {entries.length} {dict.diary.entriesCount}
              </p>
            </div>
            <Button type="button" size="sm" onClick={startCreate}>
              <Plus className="h-4 w-4" />
              {lang === "id" ? "Tulis" : lang === "tl" ? "Bago" : "New"}
            </Button>
          </div>

          {draftRestored && mode !== "create" && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-[11px]">
              <button
                type="button"
                onClick={restoreDraftIntoEditor}
                className="min-w-0 flex-1 truncate text-left font-semibold text-foreground hover:underline cursor-pointer"
              >
                {lang === "id"
                  ? "📝 Draf offline tersimpan — lanjutkan?"
                  : lang === "tl"
                  ? "📝 May naka-save na draft — ituloy?"
                  : "📝 Saved offline draft — resume?"}
              </button>
              <button
                type="button"
                onClick={discardDraft}
                className="shrink-0 font-semibold text-muted-foreground hover:text-destructive cursor-pointer"
              >
                {lang === "id" ? "Hapus" : lang === "tl" ? "Alisin" : "Discard"}
              </button>
            </div>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === "id"
                  ? "Cari catatan..."
                  : lang === "tl"
                  ? "Maghanap ng tala..."
                  : "Search notes..."
              }
              className="min-h-[40px] rounded-xl bg-paper pl-9 text-sm"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            <button
              type="button"
              onClick={() => setMoodFilter("all")}
              className={cn(
                "min-h-[30px] shrink-0 rounded-full border px-2.5 text-[11px] font-medium cursor-pointer",
                moodFilter === "all"
                  ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                  : "border-border bg-paper text-muted-foreground"
              )}
            >
              {dict.diary.allMoods}
            </button>
            {MOOD_OPTIONS.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setMoodFilter(m.key)}
                title={lang === "id" ? m.labelId : m.labelEn}
                className={cn(
                  "min-h-[30px] shrink-0 rounded-full border px-2 text-xs cursor-pointer",
                  moodFilter === m.key
                    ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                    : "border-border bg-paper text-muted-foreground"
                )}
              >
                {m.emoji}
              </button>
            ))}
          </div>
        </div>

        {/* Entries list */}
        <div className="pane-scroll page-scroll-pad flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-amber-gold/40 bg-paper/65 px-4 py-10 text-center">
              <BookHeart className="mx-auto h-8 w-8 text-amber-gold" />
              <p className="mt-3 font-serif text-base font-semibold text-foreground">
                {dict.diary.emptyTitle}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {dict.diary.emptyDesc}
              </p>
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const moodMeta = getMoodMeta(entry.mood);
              const active = entry.id === selectedId && mode === "read";
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => selectEntry(entry)}
                  className={cn(
                    "w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer",
                    active
                      ? "border-amber-gold/65 bg-paper shadow-sm"
                      : "border-transparent bg-paper/55 hover:border-border hover:bg-paper"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>
                      {moodMeta.emoji}{" "}
                      {lang === "id" ? moodMeta.labelId : moodMeta.labelEn}
                    </span>
                    <span className="tabular-nums">
                      {formatFriendlyDate(entry.entry_date, lang)}
                    </span>
                  </div>
                  <p className="mt-1.5 truncate font-serif text-base font-semibold text-foreground">
                    {entry.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {entry.body}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                    {entry.author_key && (
                      <span>
                        {entry.author_key === "ririn"
                          ? `💛 ${coupleProfile.wifeName}`
                          : `🤍 ${coupleProfile.husbandName}`}
                      </span>
                    )}
                    {entry.photos.length > 0 && (
                      <span className="rounded-full bg-card px-2 py-0.5 font-medium text-amber-gold">
                        📷 {entry.photos.length} {dict.diary.photosAttached}
                      </span>
                    )}
                    {(entry.reactions?.length ?? 0) > 0 && (
                      <span className="tabular-nums">
                        ♥ {entry.reactions!.length}
                      </span>
                    )}
                    {(entry.comments?.length ?? 0) > 0 && (
                      <span className="tabular-nums">
                        💬 {entry.comments!.length}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
          {entries.length < totalCount && (
            <div className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => void handleLoadMore()}
                disabled={isLoadingMore}
              >
                {isLoadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {lang === "id"
                  ? `Muat lebih banyak (${entries.length}/${totalCount})`
                  : lang === "tl"
                  ? `Mag-load pa (${entries.length}/${totalCount})`
                  : `Load more (${entries.length}/${totalCount})`}
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* ===== RIGHT RULED-PAPER WRITER / READER PANE ===== */}
      <section
        className={cn(
          "paper-ruled pane-scroll page-scroll-pad relative flex-1 min-h-0 flex-col overflow-y-auto",
          mobilePane === "list" ? "hidden lg:flex" : "flex"
        )}
      >
        {/* Top Editor Toolbar */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-border/80 bg-paper/92 px-4 py-2.5 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closeMobileEditor}
              className="inline-flex h-10 items-center gap-1 rounded-xl border border-border bg-paper-cream px-3 text-xs font-medium text-foreground lg:hidden cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {lang === "id" ? "Daftar" : lang === "tl" ? "Mga Tala" : "Entries"}
            </button>
            <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
              {mode === "read" && selectedEntry
                ? formatFriendlyDate(selectedEntry.entry_date, lang)
                : mode === "edit"
                ? dict.diary.formTitleEdit
                : dict.diary.formTitleCreate}
            </span>
          </div>

          {mode === "read" && selectedEntry && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleExportCard(selectedEntry)}
                disabled={isExportingCard}
                aria-label={lang === "id" ? "Bagikan kartu kenangan" : "Share memory card"}
                title={lang === "id" ? "Ekspor Polaroid PNG" : "Export Polaroid PNG"}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-paper text-foreground hover:border-primary/60 hover:text-primary cursor-pointer disabled:opacity-50"
              >
                {isExportingCard ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
              </button>
              <Button
                type="button"
                variant="soft"
                size="sm"
                onClick={() => startEdit(selectedEntry)}
              >
                <Pencil className="h-3.5 w-3.5" />
                {dict.common.edit}
              </Button>
              <button
                type="button"
                onClick={() => setDeleteTarget(selectedEntry)}
                aria-label={dict.common.delete}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-paper text-muted-foreground hover:text-destructive cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="mx-auto w-full max-w-3xl flex-1 px-5 py-7 sm:px-10 sm:py-10">
          {mode === "read" && selectedEntry ? (
            <article className="margin-line pl-4 sm:pl-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-card px-3 py-1 text-xs font-medium text-espresso">
                  {getMoodMeta(selectedEntry.mood).emoji}{" "}
                  {lang === "id"
                    ? getMoodMeta(selectedEntry.mood).labelId
                    : getMoodMeta(selectedEntry.mood).labelEn}
                </span>
                <span className="inline-flex items-center gap-1 font-hand text-xl text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5 text-amber-gold" />
                  {formatFriendlyDate(selectedEntry.entry_date, lang)}
                </span>
                {selectedEntry.author_key && (
                  <AuthorAvatarBadge
                    authorKey={selectedEntry.author_key}
                    size="xs"
                    prefix={dict.gallery.writtenBy}
                  />
                )}
              </div>

              <h2 className="mt-4 font-serif text-3xl font-semibold leading-tight text-foreground sm:text-4xl">
                {selectedEntry.title}
              </h2>

              <p className="mt-6 whitespace-pre-line text-base leading-[32px] text-espresso/90 sm:text-[1.05rem]">
                {selectedEntry.body}
              </p>

              {selectedEntry.photos.length > 0 && (
                <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {selectedEntry.photos.map((photo, idx) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() =>
                        setLightbox({ photos: selectedEntry.photos, index: idx })
                      }
                      className="polaroid-card group rounded-xl p-2 pb-4 text-left cursor-pointer"
                    >
                      <div className="aspect-square overflow-hidden rounded-lg bg-card">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.thumbUrl || photo.signedUrl}
                          alt={photo.caption || selectedEntry.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      {photo.caption && (
                        <p className="mt-2 truncate font-hand text-base text-foreground/80">
                          {photo.caption}
                        </p>
                      )}
                      {((photo.reactions?.length ?? 0) > 0 ||
                        (photo.comments?.length ?? 0) > 0 ||
                        photo.author_key) && (
                        <div className="mt-1 flex items-center justify-between gap-1 text-[10px] text-muted-foreground">
                          <span className="truncate">
                            {photo.author_key === "ririn"
                              ? `💛 ${coupleProfile.wifeName}`
                              : photo.author_key === "vinay"
                              ? `🤍 ${coupleProfile.husbandName}`
                              : ""}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {(photo.reactions?.length ?? 0) > 0
                              ? `${photo.reactions!.length}♥`
                              : ""}
                            {(photo.reactions?.length ?? 0) > 0 &&
                            (photo.comments?.length ?? 0) > 0
                              ? " · "
                              : ""}
                            {(photo.comments?.length ?? 0) > 0
                              ? `💬${photo.comments!.length}`
                              : ""}
                          </span>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-10">
                <PhotoUploader
                  entryId={selectedEntry.id}
                  compact
                  onUploaded={(newPhotos) => {
                    setEntries((prev) =>
                      prev.map((item) =>
                        item.id === selectedEntry.id
                          ? { ...item, photos: [...newPhotos, ...item.photos] }
                          : item
                      )
                    );
                  }}
                />
              </div>

              <EntryEngagement
                entryId={selectedEntry.id}
                reactions={selectedEntry.reactions ?? []}
                comments={selectedEntry.comments ?? []}
                onChange={(next) => {
                  setEntries((prev) =>
                    prev.map((item) =>
                      item.id === selectedEntry.id
                        ? {
                            ...item,
                            reactions: next.reactions ?? item.reactions ?? [],
                            comments: next.comments ?? item.comments ?? [],
                          }
                        : item
                    )
                  );
                }}
              />
            </article>
          ) : (
            /* Direct Lined-Paper Writer */
            <form onSubmit={handleSave} className="margin-line pl-4 sm:pl-7 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <Input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  required
                  className="min-h-[38px] max-w-[175px] rounded-xl bg-paper-cream/75 text-xs"
                />
                <div className="flex flex-wrap gap-1.5">
                  {MOOD_OPTIONS.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setMood(m.key)}
                      className={cn(
                        "inline-flex min-h-[36px] items-center gap-1 rounded-full border px-2.5 text-xs font-medium cursor-pointer",
                        mood === m.key
                          ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                          : "border-border bg-paper text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <span>{m.emoji}</span>
                      <span className="hidden sm:inline">
                        {lang === "id" ? m.labelId : m.labelEn}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={dict.diary.fieldTitlePlaceholder}
                required
                className="w-full border-b border-border/70 bg-transparent pb-2 font-serif text-2xl font-semibold text-foreground placeholder:text-muted-foreground/60 focus:border-amber-gold focus:outline-none sm:text-3xl"
              />

              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={dict.diary.fieldBodyPlaceholder}
                required
                rows={11}
                className="w-full resize-y bg-transparent text-base leading-[32px] text-espresso placeholder:text-muted-foreground/65 focus:outline-none"
              />

              {/* Multi-photo attach */}
              <div className="space-y-3 pt-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => handleStageFiles(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isCompressing}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-dashed border-amber-gold/55 bg-paper-cream/70 px-4 text-xs font-medium text-foreground hover:bg-card cursor-pointer"
                >
                  {isCompressing ? (
                    <Loader2 className="h-4 w-4 animate-spin text-amber-gold" />
                  ) : (
                    <ImagePlus className="h-4 w-4 text-amber-gold" />
                  )}
                  {isCompressing
                    ? dict.uploader.compressing
                    : dict.diary.fieldPhotos}
                </button>

                {stagedFiles.length > 0 && (
                  <div className="flex flex-wrap gap-2.5">
                    {stagedFiles.map((f) => (
                      <div
                        key={f.id}
                        className="relative h-20 w-20 overflow-hidden rounded-xl border border-border"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={f.previewUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            URL.revokeObjectURL(f.previewUrl);
                            setStagedFiles((prev) =>
                              prev.filter((item) => item.id !== f.id)
                            );
                          }}
                          className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink-fixed/75 text-cream-fixed cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/75 pt-4">
                {selectedEntry && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      clearStaged();
                      setMode("read");
                    }}
                  >
                    {dict.common.cancel}
                  </Button>
                )}
                <Button type="submit" disabled={isSubmitting || isCompressing}>
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isSubmitting
                    ? dict.common.saving
                    : mode === "edit"
                    ? dict.diary.saveEdit
                    : dict.diary.saveCreate}
                </Button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Delete confirm dialog */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.diary.deleteConfirmTitle}</DialogTitle>
            <DialogDescription>{dict.diary.deleteConfirmDesc}</DialogDescription>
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
        photos={lightbox?.photos ?? []}
        activeIndex={lightbox?.index ?? null}
        onClose={() => setLightbox(null)}
        onNavigate={(nextIndex) =>
          setLightbox((prev) => (prev ? { ...prev, index: nextIndex } : null))
        }
        onUpdateEngagement={(photoId, next) => {
          const patchPhotos = (list: typeof entries[number]["photos"]) =>
            list.map((p) =>
              p.id === photoId
                ? {
                    ...p,
                    reactions: next.reactions ?? p.reactions ?? [],
                    comments: next.comments ?? p.comments ?? [],
                  }
                : p
            );
          setEntries((prev) =>
            prev.map((entry) => ({
              ...entry,
              photos: patchPhotos(entry.photos),
            }))
          );
          setLightbox((prev) =>
            prev ? { ...prev, photos: patchPhotos(prev.photos) } : null
          );
        }}
      />
    </div>
  );
}
