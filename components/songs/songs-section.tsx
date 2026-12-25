"use client";

import React, { useRef, useState } from "react";
import {
  Disc3,
  ExternalLink,
  Link as LinkIcon,
  Loader2,
  Music2,
  Pause,
  Play,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { isSafeHttpUrl } from "@/lib/security";
import { useMusicPlayer } from "@/components/music-player-context";
import { createClient } from "@/lib/supabase/client";
import {
  createSongAction,
  createSongUploadUrlAction,
  deleteSongAction,
} from "@/lib/actions/songs";
import { detectSongSourceFromUrl } from "@/lib/song-utils";
import type { SignedSong } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function SongsSection() {
  const { dict } = useLanguage();
  const {
    songs,
    activeTrack,
    isPlaying,
    togglePiano,
    playSong,
    togglePlayPause,
    addSongToState,
    removeSongFromState,
  } = useMusicPlayer();

  const [addOpen, setAddOpen] = useState(false);
  const [mode, setMode] = useState<"upload" | "link">("upload");
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [note, setNote] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<SignedSong | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const resetForm = () => {
    setTitle("");
    setArtist("");
    setNote("");
    setUrl("");
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleFileChange = (f: File | null) => {
    setFile(f);
    if (f && !title.trim()) {
      setTitle(f.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " "));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsSaving(true);

    try {
      if (mode === "upload") {
        if (!file) {
          toast.error(dict.songs.uploadError);
          setIsSaving(false);
          return;
        }
        if (file.size > 25 * 1024 * 1024) {
          toast.error(dict.songs.uploadError);
          setIsSaving(false);
          return;
        }

        const ext = file.name.split(".").pop()?.toLowerCase() || "mp3";
        const signedReq = await createSongUploadUrlAction(ext);
        if (signedReq.error || !signedReq.data) {
          toast.error(signedReq.error ?? dict.songs.uploadError);
          setIsSaving(false);
          return;
        }

        const supabase = createClient();
        const { error: uploadError } = await supabase.storage
          .from("songs")
          .uploadToSignedUrl(signedReq.data.path, signedReq.data.token, file, {
            contentType: file.type || "audio/mpeg",
          });

        if (uploadError) {
          toast.error(uploadError.message || dict.songs.uploadError);
          setIsSaving(false);
          return;
        }

        const res = await createSongAction({
          title: title.trim(),
          artist: artist.trim(),
          note: note.trim(),
          source_type: "upload",
          storage_path: signedReq.data.path,
          external_url: null,
        });

        if (res.error || !res.data) {
          toast.error(res.error ?? dict.songs.uploadError);
          setIsSaving(false);
          return;
        }

        addSongToState(res.data);
        toast.success(dict.songs.savedToast);
        resetForm();
        setAddOpen(false);
      } else {
        const trimmedUrl = url.trim();
        try {
          const parsed = new URL(trimmedUrl);
          if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
            throw new Error("Invalid protocol");
          }
        } catch {
          toast.error(dict.songs.invalidUrl);
          setIsSaving(false);
          return;
        }

        const sourceType = detectSongSourceFromUrl(trimmedUrl);
        const res = await createSongAction({
          title: title.trim(),
          artist: artist.trim(),
          note: note.trim(),
          source_type: sourceType,
          storage_path: null,
          external_url: trimmedUrl,
        });

        if (res.error || !res.data) {
          toast.error(res.error ?? dict.common.errorGeneric);
          setIsSaving(false);
          return;
        }

        addSongToState(res.data);
        toast.success(dict.songs.savedToast);
        resetForm();
        setAddOpen(false);
      }
    } catch {
      toast.error(dict.common.errorGeneric);
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const res = await deleteSongAction(deleteTarget.id, deleteTarget.storage_path);
    setIsDeleting(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    removeSongFromState(deleteTarget.id);
    toast.success(dict.songs.deletedToast);
    setDeleteTarget(null);
  };

  const pianoActive = activeTrack === "piano" && isPlaying;

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-gold">
            {dict.songs.eyebrow}
          </p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-foreground sm:text-4xl">
            {dict.songs.title}
          </h2>
          <p className="mt-2.5 max-w-xl text-sm leading-[1.8] text-muted-foreground sm:text-base">
            {dict.songs.subtitle}
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            resetForm();
            setAddOpen(true);
          }}
          className="w-full sm:w-auto shrink-0"
        >
          <Plus className="h-4 w-4" />
          {dict.songs.addButton}
        </Button>
      </div>

      {/* Built-in Soft Piano Card */}
      <div
        className={cn(
          "flex flex-col sm:flex-row sm:items-center gap-4 rounded-3xl border p-5 transition-all soft-shadow-sm",
          pianoActive
            ? "border-amber-gold bg-gradient-to-r from-card to-[#fff6e6]"
            : "border-border/90 bg-card/65"
        )}
      >
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <div
            className={cn(
              "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-ink-fixed text-amber-gold shadow-sm",
              pianoActive && "animate-spin [animation-duration:8s]"
            )}
          >
            <Disc3 className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-serif text-lg font-semibold text-foreground">
              {dict.songs.pianoTitle}
            </p>
            <p className="text-xs font-medium text-amber-gold">
              {dict.songs.pianoArtist}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {dict.songs.pianoNote}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant={pianoActive ? "default" : "soft"}
          onClick={togglePiano}
          className="w-full sm:w-auto shrink-0"
        >
          {pianoActive ? (
            <>
              <Pause className="h-4 w-4" />
              {dict.songs.pause}
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              {dict.songs.play}
            </>
          )}
        </Button>
      </div>

      {/* Saved Songs List */}
      {songs.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border border-dashed border-amber-gold/40 bg-card/45 px-6 py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ivory text-amber-gold soft-shadow-sm">
            <Music2 className="h-7 w-7" />
          </div>
          <h3 className="mt-4 font-serif text-xl font-semibold text-foreground">
            {dict.songs.emptyTitle}
          </h3>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            {dict.songs.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {songs.map((song) => {
            const isCurrent =
              activeTrack !== null &&
              activeTrack !== "piano" &&
              activeTrack.id === song.id;
            const songPlaying = isCurrent && isPlaying;
            const badge =
              song.source_type === "youtube"
                ? "YouTube"
                : song.source_type === "spotify"
                ? "Spotify"
                : song.source_type === "upload"
                ? "Audio"
                : "Link";

            return (
              <div
                key={song.id}
                className={cn(
                  "flex items-center gap-3 sm:gap-4 rounded-3xl border p-4 transition-all soft-shadow-sm",
                  songPlaying
                    ? "border-amber-gold bg-gradient-to-r from-[#fff8ec] to-card"
                    : "border-border/85 bg-[#fffaf3]"
                )}
              >
                <button
                  type="button"
                  onClick={() =>
                    isCurrent ? togglePlayPause() : playSong(song)
                  }
                  aria-label={songPlaying ? dict.songs.pause : dict.songs.play}
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer",
                    songPlaying
                      ? "bg-amber-gold text-espresso"
                      : "bg-card text-foreground hover:bg-amber-gold/25"
                  )}
                >
                  {songPlaying ? (
                    <Pause className="h-5 w-5" />
                  ) : (
                    <Play className="h-5 w-5 ml-0.5" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-serif text-base font-semibold text-foreground sm:text-lg">
                      {song.title}
                    </p>
                    <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-gold">
                      {badge}
                    </span>
                  </div>
                  {song.artist && (
                    <p className="truncate text-xs text-muted-foreground">
                      {song.artist}
                    </p>
                  )}
                  {song.note && (
                    <p className="mt-1 text-xs italic leading-relaxed text-espresso/75">
                      “{song.note}”
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {song.external_url && isSafeHttpUrl(song.external_url) && (
                    <a
                      href={song.external_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Open link"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(song)}
                    aria-label={dict.common.delete}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-card hover:text-destructive cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Song Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{dict.songs.addTitle}</DialogTitle>
            <DialogDescription>{dict.songs.addDesc}</DialogDescription>
          </DialogHeader>

          {/* Source switcher */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-card/70 p-1">
            <button
              type="button"
              onClick={() => setMode("upload")}
              className={cn(
                "flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer",
                mode === "upload"
                  ? "bg-ivory text-foreground shadow-sm"
                  : "text-muted-foreground"
              )}
            >
              <Upload className="h-3.5 w-3.5" />
              {dict.songs.modeUpload}
            </button>
            <button
              type="button"
              onClick={() => setMode("link")}
              className={cn(
                "flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer",
                mode === "link"
                  ? "bg-ivory text-foreground shadow-sm"
                  : "text-muted-foreground"
              )}
            >
              <LinkIcon className="h-3.5 w-3.5" />
              {dict.songs.modeLink}
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            {mode === "upload" ? (
              <div className="space-y-2">
                <Label>{dict.songs.fieldFile}</Label>
                <input
                  ref={fileRef}
                  type="file"
                  accept="audio/*,.mp3,.m4a,.wav,.ogg"
                  className="sr-only"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex min-h-[56px] w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-amber-gold/45 bg-card/50 px-4 py-3 text-center text-sm text-foreground hover:bg-card cursor-pointer"
                >
                  {file ? (
                    <span className="font-medium text-amber-gold truncate max-w-full">
                      🎵 {file.name}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Upload className="h-4 w-4 text-amber-gold" />
                      {dict.songs.fieldFile}
                    </span>
                  )}
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="song-url">{dict.songs.fieldUrl}</Label>
                <Input
                  id="song-url"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder={dict.songs.fieldUrlPlaceholder}
                  required
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="song-title">{dict.songs.fieldTitle}</Label>
              <Input
                id="song-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={dict.songs.fieldTitlePlaceholder}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="song-artist">{dict.songs.fieldArtist}</Label>
              <Input
                id="song-artist"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                placeholder={dict.songs.fieldArtistPlaceholder}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="song-note">
                {dict.songs.fieldNote}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  ({dict.common.optional})
                </span>
              </Label>
              <Textarea
                id="song-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={dict.songs.fieldNotePlaceholder}
                className="min-h-[82px]"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
              >
                {dict.common.cancel}
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSaving ? dict.songs.saving : dict.songs.saveButton}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm dialog */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.songs.deleteConfirmTitle}</DialogTitle>
            <DialogDescription>{dict.songs.deleteConfirmDesc}</DialogDescription>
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
    </div>
  );
}
