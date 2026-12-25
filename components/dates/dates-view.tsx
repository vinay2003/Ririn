"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  CalendarHeart,
  Check,
  Film,
  Gift,
  Heart,
  Lock,
  Mic,
  Plus,
  Popcorn,
  Shuffle,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile } from "@/components/avatar-context";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import {
  addCountdownAction,
  addWatchlistItemAction,
  createVoiceUploadUrlAction,
  deleteCountdownAction,
  deleteVoiceNoteAction,
  deleteWatchlistItemAction,
  saveMoodCheckinAction,
  saveVoiceNoteAction,
  updateWatchlistItemAction,
  type DatesPagePayload,
} from "@/lib/actions/dates";
import type {
  CheckinMood,
  CoupleCountdownRow,
  MoodCheckinRow,
  SignedVoiceNote,
  TimeCapsuleRow,
  VoiceMood,
  WatchlistItemRow,
  WatchMediaType,
  WatchStatus,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

const TimeCapsulesPanel = dynamic(
  () => import("@/components/dates/time-capsules-panel").then((m) => m.TimeCapsulesPanel),
  { ssr: false, loading: () => <Skeleton className="h-72 w-full rounded-3xl" /> }
);
const WatchPartyPanel = dynamic(
  () => import("@/components/dates/watch-party-panel").then((m) => m.WatchPartyPanel),
  { ssr: false, loading: () => <Skeleton className="h-80 w-full rounded-3xl" /> }
);
import { cn, formatFriendlyDate } from "@/lib/utils";

type DatesTab = "voice" | "watch" | "party" | "moments" | "capsules";

const VOICE_MOOD_EMOJIS: Record<VoiceMood, string> = {
  morning: "☀️",
  goodnight: "🌙",
  calm: "🤍",
  miss_you: "🥺",
  warm: "💛",
};

const CHECKIN_MOOD_EMOJIS: Record<CheckinMood, string> = {
  calm: "🤍",
  happy: "💛",
  tired: "☕",
  overthinking: "🫂",
  missing: "🌙",
  craving: "🧋",
};

const COUNTDOWN_EMOJIS = ["💍", "🌸", "🎂", "✈️", "🎁", "💛", "🎬", "🏠"] as const;

function computeCountdownDays(
  targetIso: string,
  isYearly: boolean
): { days: number; displayIso: string } {
  const [y, m, d] = targetIso.split("-").map(Number);
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  let targetUtc = Date.UTC(y, m - 1, d);
  let displayIso = targetIso;

  if (isYearly && targetUtc < todayUtc) {
    let nextYear = now.getUTCFullYear();
    let candidate = Date.UTC(nextYear, m - 1, d);
    if (candidate < todayUtc) {
      nextYear += 1;
      candidate = Date.UTC(nextYear, m - 1, d);
    }
    targetUtc = candidate;
    displayIso = `${nextYear}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  const days = Math.round((targetUtc - todayUtc) / (24 * 60 * 60 * 1000));
  return { days, displayIso };
}

function formatDuration(sec: number | null): string {
  if (!sec || sec <= 0) return "";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function DatesView({
  initialData,
  initialCapsules,
  initialTab,
}: {
  initialData: DatesPagePayload;
  initialCapsules: TimeCapsuleRow[];
  initialTab?: string;
}) {
  const { lang, dict } = useLanguage();
  const profile = useCoupleProfile();
  const nameOf = (p: "vinay" | "ririn") =>
    p === "ririn" ? profile.wifeName : profile.husbandName;
  const currentPerson = initialData.currentPerson;
  const partnerKey: "vinay" | "ririn" =
    currentPerson === "vinay" ? "ririn" : "vinay";
  const partnerName = nameOf(partnerKey);

  const validInitialTab: DatesTab =
    initialTab === "watch" ||
    initialTab === "party" ||
    initialTab === "moments" ||
    initialTab === "capsules"
      ? initialTab
      : "party";

  const [tab, setTab] = useState<DatesTab>(validInitialTab);
  const [voiceNotes, setVoiceNotes] = useState<SignedVoiceNote[]>(
    initialData.voiceNotes
  );
  const [watchlist, setWatchlist] = useState<WatchlistItemRow[]>(
    initialData.watchlist
  );
  const [countdowns, setCountdowns] = useState<CoupleCountdownRow[]>(
    initialData.countdowns
  );
  const [checkins, setCheckins] = useState<Record<"vinay" | "ririn", MoodCheckinRow>>(
    initialData.checkins
  );

  // Voice recording state
  const [voiceTitle, setVoiceTitle] = useState("");
  const [voiceMood, setVoiceMood] = useState<VoiceMood>("goodnight");
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [pendingBlob, setPendingBlob] = useState<{
    blob: Blob;
    ext: string;
    contentType: string;
    durationSec: number;
    previewUrl: string;
  } | null>(null);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  // Watchlist state
  const [watchFilter, setWatchFilter] = useState<"all" | WatchStatus>("all");
  const [watchDialogOpen, setWatchDialogOpen] = useState(false);
  const [watchTitle, setWatchTitle] = useState("");
  const [watchType, setWatchType] = useState<WatchMediaType>("movie");
  const [watchPlatform, setWatchPlatform] = useState("");
  const [watchNote, setWatchNote] = useState("");

  // Countdown state
  const [cdDialogOpen, setCdDialogOpen] = useState(false);
  const [cdTitle, setCdTitle] = useState("");
  const [cdDate, setCdDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cdEmoji, setCdEmoji] = useState("💛");
  const [cdYearly, setCdYearly] = useState(false);

  // My mood check-in draft
  const [myMood, setMyMood] = useState<CheckinMood>(
    initialData.checkins[currentPerson].mood_key
  );
  const [myMoodNote, setMyMoodNote] = useState(
    initialData.checkins[currentPerson].note
  );

  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      if (pendingBlob?.previewUrl) URL.revokeObjectURL(pendingBlob.previewUrl);
    };
  }, [pendingBlob?.previewUrl]);

  const filteredWatch = useMemo(() => {
    if (watchFilter === "all") return watchlist;
    return watchlist.filter((w) => w.status === watchFilter);
  }, [watchFilter, watchlist]);

  // ── Voice Recording Handlers ──────────────────────────────────────────────
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg",
      ];
      const mimeType =
        preferredTypes.find((t) => MediaRecorder.isTypeSupported?.(t)) ?? "";

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      setRecordSec(0);
      recorderRef.current = recorder;

      let seconds = 0;
      timerRef.current = setInterval(() => {
        seconds += 1;
        setRecordSec(seconds);
      }, 1000);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const finalType = recorder.mimeType || "audio/webm";
        const ext = finalType.includes("mp4")
          ? "m4a"
          : finalType.includes("ogg")
          ? "ogg"
          : "webm";
        const blob = new Blob(chunksRef.current, { type: finalType });
        if (blob.size > 0) {
          setPendingBlob({
            blob,
            ext,
            contentType: finalType.split(";")[0],
            durationSec: Math.max(1, seconds),
            previewUrl: URL.createObjectURL(blob),
          });
        }
        setRecording(false);
      };

      recorder.start();
      setRecording(true);
    } catch {
      toast.error(dict.dates.voiceMicError);
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const handleAudioFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const rawExt = file.name.split(".").pop()?.toLowerCase() ?? "mp3";
    const allowed = ["webm", "m4a", "mp4", "mp3", "ogg", "wav", "aac"];
    const ext = allowed.includes(rawExt) ? rawExt : "mp3";
    setPendingBlob({
      blob: file,
      ext,
      contentType: file.type || "audio/mpeg",
      durationSec: 0,
      previewUrl: URL.createObjectURL(file),
    });
    if (!voiceTitle.trim()) {
      setVoiceTitle(file.name.replace(/\.[^.]+$/, "").slice(0, 60));
    }
  };

  const handleSaveVoiceNote = async () => {
    if (!pendingBlob || !voiceTitle.trim()) return;
    setUploadingVoice(true);
    try {
      const tokenRes = await createVoiceUploadUrlAction(pendingBlob.ext);
      if (tokenRes.error || !tokenRes.path || !tokenRes.token) {
        throw new Error(tokenRes.error ?? "Upload token failed");
      }
      const supabase = createBrowserClient();
      const { error: upErr } = await supabase.storage
        .from("songs")
        .uploadToSignedUrl(tokenRes.path, tokenRes.token, pendingBlob.blob, {
          contentType: pendingBlob.contentType,
        });
      if (upErr) throw upErr;

      const saveRes = await saveVoiceNoteAction({
        title: voiceTitle.trim(),
        mood: voiceMood,
        storage_path: tokenRes.path,
        duration_sec: pendingBlob.durationSec || null,
      });
      if (saveRes.error || !saveRes.data) {
        throw new Error(saveRes.error ?? "Could not save note");
      }

      setVoiceNotes((prev) => [saveRes.data!, ...prev]);
      URL.revokeObjectURL(pendingBlob.previewUrl);
      setPendingBlob(null);
      setVoiceTitle("");
      setRecordSec(0);
      toast.success(dict.dates.voiceSaved);
    } catch {
      toast.error(dict.common.errorGeneric);
    } finally {
      setUploadingVoice(false);
    }
  };

  const handleDeleteVoice = (id: string) => {
    const key = `v-${id}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      setTimeout(() => setConfirmDeleteKey((c) => (c === key ? null : c)), 3000);
      return;
    }
    setConfirmDeleteKey(null);
    startTransition(async () => {
      const res = await deleteVoiceNoteAction(id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setVoiceNotes((prev) => prev.filter((v) => v.id !== id));
    });
  };

  // ── Watchlist Handlers ────────────────────────────────────────────────────
  const handleAddWatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!watchTitle.trim()) return;
    startTransition(async () => {
      const res = await addWatchlistItemAction({
        title: watchTitle.trim(),
        media_type: watchType,
        platform: watchPlatform.trim(),
        memory_note: watchNote.trim(),
      });
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setWatchlist((prev) => [res.data!, ...prev]);
      setWatchTitle("");
      setWatchPlatform("");
      setWatchNote("");
      setWatchDialogOpen(false);
      toast.success(dict.common.savedToast);
    });
  };

  const handleUpdateWatch = (
    id: string,
    patch: { status?: WatchStatus; rating?: number | null }
  ) => {
    startTransition(async () => {
      const res = await updateWatchlistItemAction(id, patch);
      if (res.error || !res.data) return;
      setWatchlist((prev) => prev.map((w) => (w.id === id ? res.data! : w)));
    });
  };

  const handleDeleteWatch = (id: string) => {
    const key = `w-${id}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      setTimeout(() => setConfirmDeleteKey((c) => (c === key ? null : c)), 3000);
      return;
    }
    setConfirmDeleteKey(null);
    startTransition(async () => {
      const res = await deleteWatchlistItemAction(id);
      if (!res.error) setWatchlist((prev) => prev.filter((w) => w.id !== id));
    });
  };

  const pickRandomWatch = () => {
    const pool = watchlist.filter((w) => w.status === "to_watch");
    const target = pool.length > 0 ? pool : watchlist;
    if (target.length === 0) return;
    const picked = target[Math.floor(Math.random() * target.length)];
    toast.success(`🍿 ${picked.title} (${dict.dates.watchTypes[picked.media_type]})`);
  };

  // ── Countdowns & Mood Handlers ────────────────────────────────────────────
  const handleAddCountdown = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cdTitle.trim()) return;
    startTransition(async () => {
      const res = await addCountdownAction({
        title: cdTitle.trim(),
        target_date: cdDate,
        emoji: cdEmoji,
        is_yearly: cdYearly,
      });
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setCountdowns((prev) =>
        [...prev, res.data!].sort((a, b) =>
          a.target_date.localeCompare(b.target_date)
        )
      );
      setCdTitle("");
      setCdDialogOpen(false);
      toast.success(dict.common.savedToast);
    });
  };

  const handleDeleteCountdown = (id: string) => {
    const key = `c-${id}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      setTimeout(() => setConfirmDeleteKey((c) => (c === key ? null : c)), 3000);
      return;
    }
    setConfirmDeleteKey(null);
    startTransition(async () => {
      const res = await deleteCountdownAction(id);
      if (!res.error) setCountdowns((prev) => prev.filter((c) => c.id !== id));
    });
  };

  const handleSaveMood = () => {
    startTransition(async () => {
      const res = await saveMoodCheckinAction({
        mood_key: myMood,
        note: myMoodNote.trim(),
      });
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setCheckins((prev) => ({ ...prev, [currentPerson]: res.data! }));
      toast.success(dict.dates.moodSaved);
    });
  };

  const partnerMood = checkins[partnerKey];
  const partnerNeedsTreat =
    partnerMood.mood_key === "tired" ||
    partnerMood.mood_key === "craving" ||
    partnerMood.mood_key === "overthinking";

  return (
    <div
      data-watch-scroll="1"
      className={cn(
        "pane-scroll page-scroll-pad h-full min-h-0 overflow-y-auto",
        tab === "party" ? "px-2 py-2.5 sm:px-5 sm:py-4" : "px-3 py-4 sm:px-6 sm:py-5"
      )}
    >
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={handleAudioFilePicked}
      />

      <div className={cn("mx-auto space-y-4 transition-all", tab === "party" ? "w-full max-w-none" : "max-w-7xl")}>
        {/* Hero */}
        {tab !== "party" && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="rounded-3xl border border-amber-gold/40 bg-gradient-to-br from-paper-cream via-card to-paper p-5 shadow-paper sm:p-6"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-gold">
                  <CalendarHeart className="h-3.5 w-3.5" />
                  {dict.dates.eyebrow}
                </p>
                <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {dict.dates.title}
                </h1>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                  {dict.dates.subtitle}
                </p>
              </div>
              <Button
                type="button"
                onClick={() => setTab("party")}
                className="w-full shrink-0 rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90 sm:w-auto"
              >
                <Popcorn className="h-4 w-4" />
                {dict.watchParty.watchTogetherBtn}
              </Button>
            </div>
          </motion.section>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              {
                key: "party",
                label: `🍿 ${dict.watchParty.tabLabel}`,
                icon: Popcorn,
              },
              {
                key: "voice",
                label: `${dict.dates.tabVoice} (${voiceNotes.length})`,
                icon: Mic,
              },
              {
                key: "watch",
                label: `${dict.dates.tabWatch} (${watchlist.length})`,
                icon: Film,
              },
              {
                key: "moments",
                label: dict.dates.tabMoments,
                icon: Heart,
              },
              {
                key: "capsules",
                label: `${dict.magic.tabCapsules} (${initialCapsules.length})`,
                icon: Lock,
              },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-all cursor-pointer",
                tab === key
                  ? "border-ink-fixed bg-ink-fixed text-cream-fixed shadow-sm"
                  : "border-border bg-card/85 text-foreground/80 hover:border-amber-gold/60"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* ── TAB 1: VOICE LETTERS ────────────────────────────────────────── */}
        {tab === "voice" && (
          <div className="space-y-4">
            <div className="rounded-3xl border border-border bg-card/95 p-4 shadow-sm sm:p-5 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={voiceTitle}
                  onChange={(e) => setVoiceTitle(e.target.value)}
                  placeholder={dict.dates.voiceTitlePh}
                  className="min-h-[42px] rounded-xl border border-border bg-paper-cream/70 px-3.5 text-base text-foreground focus:border-amber-gold focus:outline-none sm:text-sm"
                />
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(VOICE_MOOD_EMOJIS) as VoiceMood[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setVoiceMood(m)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer",
                        voiceMood === m
                          ? "border-amber-gold bg-amber-gold/20 font-semibold text-foreground"
                          : "border-border bg-paper-cream text-muted-foreground"
                      )}
                    >
                      <span>{VOICE_MOOD_EMOJIS[m]}</span>
                      <span>{dict.dates.voiceMoods[m]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!recording ? (
                  <Button
                    type="button"
                    onClick={startRecording}
                    className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
                  >
                    <Mic className="h-4 w-4" />
                    {dict.dates.voiceRecordStart}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={stopRecording}
                    className="rounded-full bg-rose-600 text-white hover:bg-rose-700"
                  >
                    <Square className="h-3.5 w-3.5" />
                    {dict.dates.voiceRecordStop} ({formatDuration(recordSec) || "0:00"})
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => audioInputRef.current?.click()}
                  className="rounded-full"
                >
                  <Upload className="h-4 w-4" />
                  {dict.dates.voiceUploadFile}
                </Button>
              </div>

              {pendingBlob && (
                <div className="space-y-2.5 rounded-2xl border border-amber-gold/40 bg-paper-cream/70 p-3.5">
                  <audio
                    controls
                    src={pendingBlob.previewUrl}
                    className="h-10 w-full"
                  />
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        URL.revokeObjectURL(pendingBlob.previewUrl);
                        setPendingBlob(null);
                      }}
                      className="rounded-full"
                    >
                      {dict.common.cancel}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={uploadingVoice || !voiceTitle.trim()}
                      onClick={handleSaveVoiceNote}
                      className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {uploadingVoice ? dict.common.saving : dict.dates.voiceSaveBtn}
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {voiceNotes.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-12 text-center">
                <p className="text-3xl">🎙️</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {dict.dates.voiceEmpty}
                </p>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {voiceNotes.map((vn) => (
                  <article
                    key={vn.id}
                    className="space-y-2.5 rounded-3xl border border-border bg-card/95 p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-serif text-base font-bold text-foreground">
                          {VOICE_MOOD_EMOJIS[vn.mood]} {vn.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {nameOf(vn.author_key)} ·{" "}
                          {formatFriendlyDate(vn.created_at.slice(0, 10), lang)}
                          {vn.duration_sec ? ` · ${formatDuration(vn.duration_sec)}` : ""}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleDeleteVoice(vn.id)}
                        className={cn(
                          "rounded-full",
                          confirmDeleteKey === `v-${vn.id}`
                            ? "bg-rose-500/15 text-rose-600"
                            : "text-muted-foreground hover:text-rose-600"
                        )}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    {vn.signedAudioUrl && (
                      <audio
                        controls
                        preload="none"
                        src={vn.signedAudioUrl}
                        className="h-10 w-full"
                      />
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: SHARED WATCHLIST ─────────────────────────────────────── */}
        {tab === "watch" && (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(["all", "to_watch", "watching", "watched"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setWatchFilter(s)}
                    className={cn(
                      "min-h-[34px] rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
                      watchFilter === s
                        ? "border-amber-gold bg-amber-gold/20 font-semibold text-foreground"
                        : "border-border bg-card/80 text-muted-foreground"
                    )}
                  >
                    {s === "all" ? dict.game.filterAll : dict.dates.watchStatuses[s]}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  onClick={pickRandomWatch}
                  disabled={watchlist.length === 0}
                  className="rounded-full"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  {dict.dates.watchPickRandom}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setWatchDialogOpen(true)}
                  className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {dict.dates.watchAddBtn}
                </Button>
              </div>
            </div>

            {filteredWatch.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-12 text-center">
                <p className="text-3xl">🍿</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {dict.dates.watchEmpty}
                </p>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredWatch.map((item) => {
                  const nextStatus: WatchStatus =
                    item.status === "to_watch"
                      ? "watching"
                      : item.status === "watching"
                      ? "watched"
                      : "to_watch";
                  return (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between gap-3 rounded-3xl border border-border bg-card/95 p-4 shadow-sm"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-amber-gold/18 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                            {dict.dates.watchTypes[item.media_type]}
                          </span>
                          <span className="text-[10.5px] font-semibold text-muted-foreground">
                            {dict.dates.watchStatuses[item.status]}
                          </span>
                        </div>
                        <h3 className="font-serif text-base font-bold text-foreground">
                          {item.title}
                        </h3>
                        {item.platform && (
                          <p className="text-[11px] text-muted-foreground">
                            {item.platform}
                          </p>
                        )}
                        {item.memory_note && (
                          <p className="text-xs italic leading-relaxed text-foreground/80">
                            “{item.memory_note}”
                          </p>
                        )}
                        <div className="flex items-center gap-0.5 pt-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() =>
                                handleUpdateWatch(item.id, {
                                  rating: item.rating === n ? null : n,
                                })
                              }
                              className="cursor-pointer p-0.5 text-sm"
                              aria-label={`Rate ${n}`}
                            >
                              {n <= (item.rating ?? 0) ? "💛" : "🤍"}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => setTab("party")}
                            className="rounded-full bg-ink-fixed text-[11px] text-cream-fixed hover:bg-ink-fixed/90"
                          >
                            <Popcorn className="h-3 w-3" />
                            {dict.watchParty.watchTogetherBtn}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isPending}
                            onClick={() =>
                              handleUpdateWatch(item.id, { status: nextStatus })
                            }
                            className="rounded-full text-[11px]"
                          >
                            → {dict.dates.watchStatuses[nextStatus]}
                          </Button>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleDeleteWatch(item.id)}
                          className={cn(
                            "rounded-full",
                            confirmDeleteKey === `w-${item.id}`
                              ? "bg-rose-500/15 text-rose-600"
                              : "text-muted-foreground hover:text-rose-600"
                          )}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 3: COUNTDOWNS & DAILY MOOD CHECK-IN ─────────────────────── */}
        {tab === "moments" && (
          <div className="space-y-4">
            {/* Mood Check-in Pair */}
            <div className="grid gap-3 md:grid-cols-2">
              {/* Partner Mood Card */}
              <div className="rounded-3xl border border-amber-gold/40 bg-gradient-to-br from-paper-cream via-card to-amber-gold/10 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-lg font-bold text-foreground">
                    {CHECKIN_MOOD_EMOJIS[partnerMood.mood_key]} {partnerName}
                  </h2>
                  <span className="rounded-full bg-amber-gold/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                    {dict.dates.moodKeys[partnerMood.mood_key]}
                  </span>
                </div>
                {partnerMood.note && (
                  <p className="rounded-xl bg-paper/80 px-3 py-2 text-xs italic text-foreground/85">
                    “{partnerMood.note}”
                  </p>
                )}
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {dict.dates.moodTreatHints[partnerMood.mood_key]}
                </p>
                {partnerNeedsTreat && (
                  <Button
                    asChild
                    size="sm"
                    className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
                  >
                    <Link href="/treats">
                      <Gift className="h-3.5 w-3.5" />
                      {dict.dates.sendTreatHintBtn}
                    </Link>
                  </Button>
                )}
              </div>

              {/* My Mood Check-in Form */}
              <div className="rounded-3xl border border-border bg-card/95 p-5 shadow-sm space-y-3">
                <div>
                  <h2 className="font-serif text-lg font-bold text-foreground">
                    {dict.dates.moodTitle}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {dict.dates.moodSubtitle}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(CHECKIN_MOOD_EMOJIS) as CheckinMood[]).map((mk) => (
                    <button
                      key={mk}
                      type="button"
                      onClick={() => setMyMood(mk)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer",
                        myMood === mk
                          ? "border-amber-gold bg-amber-gold/25 font-semibold text-foreground"
                          : "border-border bg-paper-cream text-muted-foreground"
                      )}
                    >
                      <span>{CHECKIN_MOOD_EMOJIS[mk]}</span>
                      <span>{dict.dates.moodKeys[mk]}</span>
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={myMoodNote}
                  onChange={(e) => setMyMoodNote(e.target.value)}
                  placeholder={dict.dates.moodNotePh}
                  className="min-h-[40px] w-full rounded-xl border border-border bg-paper-cream/70 px-3 text-base text-foreground focus:border-amber-gold focus:outline-none sm:text-sm"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={handleSaveMood}
                  className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
                >
                  <Check className="h-3.5 w-3.5" />
                  {dict.dates.moodSave}
                </Button>
              </div>
            </div>

            {/* Countdowns */}
            <div className="rounded-3xl border border-border bg-card/95 p-5 shadow-sm space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-bold text-foreground">
                  {dict.dates.countdownTitle}
                </h2>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setCdDialogOpen(true)}
                  className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {dict.dates.countdownAddBtn}
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {countdowns.map((cd) => {
                  const { days, displayIso } = computeCountdownDays(
                    cd.target_date,
                    cd.is_yearly
                  );
                  return (
                    <div
                      key={cd.id}
                      className="flex flex-col justify-between gap-2 rounded-2xl border border-amber-gold/35 bg-paper-cream/70 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-2xl">{cd.emoji}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleDeleteCountdown(cd.id)}
                          className={cn(
                            "h-7 w-7 rounded-full p-0",
                            confirmDeleteKey === `c-${cd.id}`
                              ? "bg-rose-500/15 text-rose-600"
                              : "text-muted-foreground hover:text-rose-600"
                          )}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div>
                        <p className="font-serif text-base font-bold text-foreground">
                          {cd.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatFriendlyDate(displayIso, lang)}
                        </p>
                      </div>
                      <p className="text-sm font-bold text-amber-gold">
                        {days === 0
                          ? dict.dates.countdownToday
                          : days > 0
                          ? `${days} ${dict.dates.countdownDaysLeft}`
                          : `${Math.abs(days)} ${dict.dates.countdownPassed}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: WATCH PARTY + LIVE VIDEO CALL ──────────────────────────── */}
        {tab === "party" && (
          <WatchPartyPanel currentPerson={currentPerson} />
        )}

        {/* ── TAB 4: TIME CAPSULE LETTERS ─────────────────────────────────── */}
        {tab === "capsules" && (
          <TimeCapsulesPanel
            initialCapsules={initialCapsules}
            currentPerson={currentPerson}
          />
        )}
      </div>

      {/* Add Watchlist Dialog */}
      <Dialog open={watchDialogOpen} onOpenChange={setWatchDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {dict.dates.watchAddBtn}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddWatch} className="space-y-3">
            <input
              type="text"
              required
              value={watchTitle}
              onChange={(e) => setWatchTitle(e.target.value)}
              placeholder={dict.dates.watchTitlePh}
              className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={watchType}
                onChange={(e) => setWatchType(e.target.value as WatchMediaType)}
                className="min-h-[42px] rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
              >
                {(["movie", "anime", "kdrama", "series"] as const).map((t) => (
                  <option key={t} value={t}>
                    {dict.dates.watchTypes[t]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={watchPlatform}
                onChange={(e) => setWatchPlatform(e.target.value)}
                placeholder={dict.dates.watchPlatformPh}
                className="min-h-[42px] rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
              />
            </div>
            <Textarea
              rows={2}
              value={watchNote}
              onChange={(e) => setWatchNote(e.target.value)}
              placeholder={dict.dates.watchNotePh}
              className="text-base sm:text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setWatchDialogOpen(false)}
                className="rounded-full"
              >
                {dict.common.cancel}
              </Button>
              <Button
                type="submit"
                disabled={isPending || !watchTitle.trim()}
                className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
              >
                {dict.common.save}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Countdown Dialog */}
      <Dialog open={cdDialogOpen} onOpenChange={setCdDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {dict.dates.countdownAddBtn}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddCountdown} className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {COUNTDOWN_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setCdEmoji(em)}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full border text-lg cursor-pointer",
                    cdEmoji === em
                      ? "border-amber-gold bg-amber-gold/25"
                      : "border-border bg-paper-cream"
                  )}
                >
                  {em}
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={cdTitle}
              onChange={(e) => setCdTitle(e.target.value)}
              placeholder={dict.dates.countdownTitlePh}
              className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
            />
            <input
              type="date"
              required
              value={cdDate}
              onChange={(e) => setCdDate(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
            />
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={cdYearly}
                onChange={(e) => setCdYearly(e.target.checked)}
                className="h-4 w-4 accent-amber-gold"
              />
              {dict.dates.countdownYearly}
            </label>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCdDialogOpen(false)}
                className="rounded-full"
              >
                {dict.common.cancel}
              </Button>
              <Button
                type="submit"
                disabled={isPending || !cdTitle.trim()}
                className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
              >
                {dict.common.save}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
