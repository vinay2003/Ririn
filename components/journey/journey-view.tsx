"use client";

import React, { useMemo, useRef, useState, useTransition } from "react";
import { motion } from "framer-motion";
import {
  Bell,
  BookOpenText,
  CalendarPlus,
  Camera,
  Check,
  Pencil,
  Plane,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { compressImageFile } from "@/lib/image-compression";
import {
  addLifeMomentAction,
  addReminderAction,
  attachMomentPhotoAction,
  createMomentPhotoUploadUrlAction,
  deleteLifeMomentAction,
  deleteReminderAction,
  toggleReminderDoneAction,
  updateLifeMomentAction,
  type JourneyPagePayload,
} from "@/lib/actions/journey";
import type {
  CoupleReminderRow,
  LifeChapter,
  MeetupStepRow,
  ReminderCategory,
  ReminderRepeat,
  SavingsGoalRow,
  SignedLifeMoment,
} from "@/lib/types";
import { MeetupPlannerPanel } from "@/components/journey/meetup-planner-panel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatFriendlyDate } from "@/lib/utils";

type JourneyTab = "story" | "reminders" | "meetup";
type ReminderFilter = "upcoming" | "recurring" | "done";

const CHAPTER_LIST: LifeChapter[] = [
  "beginning",
  "long_distance",
  "wedding",
  "first_home",
  "adventures",
  "forever",
];

const CHAPTER_EMOJIS: Record<LifeChapter, string> = {
  beginning: "💌",
  long_distance: "🌙",
  wedding: "💍",
  first_home: "🏠",
  adventures: "🌸",
  forever: "👵",
};

const MOMENT_EMOJIS = ["💛", "💌", "☀️", "💍", "🌸", "🏠", "✈️", "🎂", "📸", "👵"] as const;
const REMINDER_EMOJIS = ["🔔", "💛", "💍", "🎁", "📞", "☕", "🌙", "🎂"] as const;

function getNextReminderDate(r: CoupleReminderRow): {
  nextIso: string;
  daysLeft: number;
} {
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const [y, m, d] = r.remind_date.split("-").map(Number);

  let targetUtc = Date.UTC(y, m - 1, d);
  let nextIso = r.remind_date;

  if (r.repeat_rule === "yearly") {
    let yr = now.getUTCFullYear();
    let cand = Date.UTC(yr, m - 1, d);
    if (cand < todayUtc) {
      yr += 1;
      cand = Date.UTC(yr, m - 1, d);
    }
    targetUtc = cand;
    nextIso = `${yr}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  } else if (r.repeat_rule === "monthly") {
    let yr = now.getUTCFullYear();
    let mo = now.getUTCMonth();
    const clampedDay = Math.min(d, new Date(Date.UTC(yr, mo + 1, 0)).getUTCDate());
    let cand = Date.UTC(yr, mo, clampedDay);
    if (cand < todayUtc) {
      mo += 1;
      if (mo > 11) {
        mo = 0;
        yr += 1;
      }
      const nextDay = Math.min(d, new Date(Date.UTC(yr, mo + 1, 0)).getUTCDate());
      cand = Date.UTC(yr, mo, nextDay);
    }
    const nd = new Date(cand);
    targetUtc = cand;
    nextIso = `${nd.getUTCFullYear()}-${String(nd.getUTCMonth() + 1).padStart(2, "0")}-${String(
      nd.getUTCDate()
    ).padStart(2, "0")}`;
  }

  return {
    nextIso,
    daysLeft: Math.round((targetUtc - todayUtc) / (24 * 60 * 60 * 1000)),
  };
}

function downloadReminderIcs(r: CoupleReminderRow, nextIso: string) {
  const cleanDate = nextIso.replaceAll("-", "");
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(r.remind_time.trim());
  const dtStart = timeMatch
    ? `${cleanDate}T${timeMatch[1]}${timeMatch[2]}00`
    : cleanDate;
  const rrule =
    r.repeat_rule === "yearly"
      ? "RRULE:FREQ=YEARLY"
      : r.repeat_rule === "monthly"
      ? "RRULE:FREQ=MONTHLY"
      : "";
  const esc = (s: string) =>
    s.replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll(",", "\\,");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Our Little Space//Reminders//EN",
    "BEGIN:VEVENT",
    `UID:${r.id}@untukririn.app`,
    `DTSTART${timeMatch ? "" : ";VALUE=DATE"}:${dtStart}`,
    `SUMMARY:${esc(`${r.emoji} ${r.title}`)}`,
    r.note ? `DESCRIPTION:${esc(r.note)}` : "",
    rrule,
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(r.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);

  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${r.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "reminder"}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function JourneyView({
  initialData,
  initialMeetupSteps = [],
  initialSavingsGoals = [],
}: {
  initialData: JourneyPagePayload;
  initialMeetupSteps?: MeetupStepRow[];
  initialSavingsGoals?: SavingsGoalRow[];
}) {
  const { lang, dict } = useLanguage();
  const [tab, setTab] = useState<JourneyTab>("story");
  const [moments, setMoments] = useState<SignedLifeMoment[]>(initialData.moments);
  const [reminders, setReminders] = useState<CoupleReminderRow[]>(initialData.reminders);

  const [chapterFilter, setChapterFilter] = useState<"all" | LifeChapter>("all");
  const [newestFirst, setNewestFirst] = useState(false);
  const [reminderFilter, setReminderFilter] = useState<ReminderFilter>("upcoming");
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingMomentId = useRef<string | null>(null);

  // Moment Dialog
  const [momentOpen, setMomentOpen] = useState(false);
  const [editingMomentId, setEditingMomentId] = useState<string | null>(null);
  const [mChapter, setMChapter] = useState<LifeChapter>("long_distance");
  const [mTitle, setMTitle] = useState("");
  const [mStory, setMStory] = useState("");
  const [mDate, setMDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mEmoji, setMEmoji] = useState("💛");
  const [mMilestone, setMMilestone] = useState(false);

  // Reminder Dialog
  const [remOpen, setRemOpen] = useState(false);
  const [rTitle, setRTitle] = useState("");
  const [rNote, setRNote] = useState("");
  const [rDate, setRDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rTime, setRTime] = useState("20:00");
  const [rRepeat, setRRepeat] = useState<ReminderRepeat>("monthly");
  const [rCategory, setRCategory] = useState<ReminderCategory>("love");
  const [rEmoji, setREmoji] = useState("🔔");
  const [rFor, setRFor] = useState<"both" | "vinay" | "ririn">("both");

  const [isPending, startTransition] = useTransition();

  const filteredMoments = useMemo(() => {
    const list =
      chapterFilter === "all"
        ? moments
        : moments.filter((m) => m.chapter === chapterFilter);
    return [...list].sort((a, b) =>
      newestFirst
        ? b.moment_date.localeCompare(a.moment_date)
        : a.moment_date.localeCompare(b.moment_date)
    );
  }, [chapterFilter, moments, newestFirst]);

  const enrichedReminders = useMemo(() => {
    return reminders
      .map((r) => ({ ...r, ...getNextReminderDate(r) }))
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [reminders]);

  const dueSoonCount = useMemo(
    () =>
      enrichedReminders.filter(
        (r) => !r.is_done && r.daysLeft >= 0 && r.daysLeft <= 3
      ).length,
    [enrichedReminders]
  );

  const visibleReminders = useMemo(() => {
    if (reminderFilter === "done") return enrichedReminders.filter((r) => r.is_done);
    if (reminderFilter === "recurring")
      return enrichedReminders.filter((r) => r.repeat_rule !== "once");
    return enrichedReminders.filter((r) => !r.is_done);
  }, [enrichedReminders, reminderFilter]);

  const openAddMoment = () => {
    setEditingMomentId(null);
    setMChapter(chapterFilter === "all" ? "long_distance" : chapterFilter);
    setMTitle("");
    setMStory("");
    setMDate(new Date().toISOString().slice(0, 10));
    setMEmoji("💛");
    setMMilestone(false);
    setMomentOpen(true);
  };

  const openEditMoment = (m: SignedLifeMoment) => {
    setEditingMomentId(m.id);
    setMChapter(m.chapter);
    setMTitle(m.title);
    setMStory(m.story);
    setMDate(m.moment_date);
    setMEmoji(m.emoji);
    setMMilestone(m.is_milestone);
    setMomentOpen(true);
  };

  const handleSubmitMoment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mTitle.trim()) return;
    startTransition(async () => {
      const payload = {
        chapter: mChapter,
        title: mTitle.trim(),
        story: mStory.trim(),
        moment_date: mDate,
        emoji: mEmoji,
        is_milestone: mMilestone,
      };
      if (editingMomentId) {
        const res = await updateLifeMomentAction(editingMomentId, payload);
        if (res.error || !res.data) {
          toast.error(res.error ?? dict.common.errorGeneric);
          return;
        }
        setMoments((prev) =>
          prev.map((m) => (m.id === editingMomentId ? res.data! : m))
        );
      } else {
        const res = await addLifeMomentAction(payload);
        if (res.error || !res.data) {
          toast.error(res.error ?? dict.common.errorGeneric);
          return;
        }
        setMoments((prev) => [...prev, res.data!]);
      }
      setMomentOpen(false);
      toast.success(dict.common.savedToast);
    });
  };

  const handleDeleteMoment = (id: string) => {
    const key = `m-${id}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      setTimeout(() => setConfirmDeleteKey((c) => (c === key ? null : c)), 3000);
      return;
    }
    setConfirmDeleteKey(null);
    startTransition(async () => {
      const res = await deleteLifeMomentAction(id);
      if (!res.error) setMoments((prev) => prev.filter((m) => m.id !== id));
    });
  };

  const triggerPhoto = (id: string) => {
    pendingMomentId.current = id;
    fileInputRef.current?.click();
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const id = pendingMomentId.current;
    e.target.value = "";
    if (!file || !id) return;

    setUploadingId(id);
    try {
      const compressed = await compressImageFile(file);
      const tokenRes = await createMomentPhotoUploadUrlAction(compressed.ext);
      if (tokenRes.error || !tokenRes.path || !tokenRes.token) {
        throw new Error(tokenRes.error ?? "Upload token failed");
      }
      const supabase = createBrowserClient();
      const { error: upErr } = await supabase.storage
        .from("memories")
        .uploadToSignedUrl(tokenRes.path, tokenRes.token, compressed.blob, {
          contentType: compressed.contentType,
        });
      if (upErr) throw upErr;

      const attachRes = await attachMomentPhotoAction(id, tokenRes.path);
      if (attachRes.error) throw new Error(attachRes.error);

      setMoments((prev) =>
        prev.map((m) =>
          m.id === id
            ? {
                ...m,
                photo_path: tokenRes.path!,
                gallery_photo_id: attachRes.galleryPhotoId ?? m.gallery_photo_id,
                signedPhotoUrl: attachRes.signedPhotoUrl ?? "",
              }
            : m
        )
      );
      toast.success(dict.uploader.uploadDone);
    } catch {
      toast.error(dict.common.errorGeneric);
    } finally {
      setUploadingId(null);
      pendingMomentId.current = null;
    }
  };

  const handleSubmitReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rTitle.trim()) return;
    startTransition(async () => {
      const res = await addReminderAction({
        title: rTitle.trim(),
        note: rNote.trim(),
        remind_date: rDate,
        remind_time: rTime,
        repeat_rule: rRepeat,
        category: rCategory,
        emoji: rEmoji,
        for_person: rFor,
      });
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setReminders((prev) => [...prev, res.data!]);
      setRTitle("");
      setRNote("");
      setRemOpen(false);
      toast.success(dict.common.savedToast);
    });
  };

  const handleToggleReminder = (r: CoupleReminderRow) => {
    startTransition(async () => {
      const res = await toggleReminderDoneAction(r.id, !r.is_done, r.repeat_rule);
      if (res.error || !res.data) return;
      setReminders((prev) => prev.map((x) => (x.id === r.id ? res.data! : x)));
      if (!r.is_done) toast.success(`${dict.journey.doneToday} 💛`);
    });
  };

  const handleDeleteReminder = (id: string) => {
    const key = `r-${id}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      setTimeout(() => setConfirmDeleteKey((c) => (c === key ? null : c)), 3000);
      return;
    }
    setConfirmDeleteKey(null);
    startTransition(async () => {
      const res = await deleteReminderAction(id);
      if (!res.error) setReminders((prev) => prev.filter((r) => r.id !== id));
    });
  };

  return (
    <div className="pane-scroll page-scroll-pad h-full min-h-0 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoChange}
      />

      <div className="mx-auto max-w-7xl space-y-4">
        {/* Hero */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="rounded-3xl border border-amber-gold/40 bg-gradient-to-br from-paper-cream via-card to-paper p-5 shadow-paper sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-gold">
                <Sparkles className="h-3.5 w-3.5" />
                {dict.journey.eyebrow}
              </p>
              <h1 className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {dict.journey.title}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {dict.journey.subtitle}
              </p>
            </div>

            {tab !== "meetup" && (
              <Button
                onClick={() => (tab === "story" ? openAddMoment() : setRemOpen(true))}
                className="w-full shrink-0 rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90 sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                {tab === "story"
                  ? dict.journey.addMomentBtn
                  : dict.journey.addReminderBtn}
              </Button>
            )}
          </div>

          {dueSoonCount > 0 && (
            <button
              type="button"
              onClick={() => setTab("reminders")}
              className="mt-4 flex w-full items-center gap-2 rounded-2xl border border-amber-gold/45 bg-amber-gold/15 px-4 py-2.5 text-left text-xs font-semibold text-foreground cursor-pointer"
            >
              <Bell className="h-4 w-4 shrink-0 text-amber-gold" />
              <span>
                {dict.journey.dueBanner.replace("{count}", String(dueSoonCount))}
              </span>
            </button>
          )}
        </motion.section>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("story")}
              className={cn(
                "inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-all cursor-pointer",
                tab === "story"
                  ? "border-ink-fixed bg-ink-fixed text-cream-fixed shadow-sm"
                  : "border-border bg-card/85 text-foreground/80"
              )}
            >
              <BookOpenText className="h-3.5 w-3.5" />
              {dict.journey.tabStory} ({moments.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("reminders")}
              className={cn(
                "inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-all cursor-pointer",
                tab === "reminders"
                  ? "border-ink-fixed bg-ink-fixed text-cream-fixed shadow-sm"
                  : "border-border bg-card/85 text-foreground/80"
              )}
            >
              <Bell className="h-3.5 w-3.5" />
              {dict.journey.tabReminders} ({reminders.filter((r) => !r.is_done).length})
            </button>
            <button
              type="button"
              onClick={() => setTab("meetup")}
              className={cn(
                "inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-all cursor-pointer",
                tab === "meetup"
                  ? "border-ink-fixed bg-ink-fixed text-cream-fixed shadow-sm"
                  : "border-border bg-card/85 text-foreground/80"
              )}
            >
              <Plane className="h-3.5 w-3.5" />
              {lang === "id" ? "Bertemu ✈️" : "Meetup ✈️"}
            </button>
          </div>

          {tab === "story" && (
            <button
              type="button"
              onClick={() => setNewestFirst((p) => !p)}
              className="rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {newestFirst ? dict.journey.newestFirst : dict.journey.oldestFirst}
            </button>
          )}
        </div>

        {/* ── TAB 1: LIFELONG STORY TIMELINE ──────────────────────────────── */}
        {tab === "story" && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(["all", ...CHAPTER_LIST] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChapterFilter(ch)}
                  className={cn(
                    "inline-flex min-h-[34px] items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
                    chapterFilter === ch
                      ? "border-amber-gold bg-amber-gold/20 font-semibold text-foreground"
                      : "border-border bg-card/80 text-muted-foreground"
                  )}
                >
                  {ch !== "all" && <span>{CHAPTER_EMOJIS[ch]}</span>}
                  <span>{dict.journey.chapters[ch]}</span>
                </button>
              ))}
            </div>

            {filteredMoments.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-12 text-center">
                <p className="text-3xl">📖</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {dict.journey.emptyMoments}
                </p>
              </div>
            ) : (
              <div className="relative space-y-3 pl-5 before:absolute before:bottom-3 before:left-2 before:top-3 before:w-[2px] before:bg-amber-gold/35">
                {filteredMoments.map((m) => (
                  <article
                    key={m.id}
                    className={cn(
                      "relative rounded-3xl border p-4 shadow-sm sm:p-5 space-y-2.5",
                      m.is_milestone
                        ? "border-amber-gold/60 bg-gradient-to-br from-paper-cream via-card to-amber-gold/10"
                        : "border-border bg-card/95"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute -left-[22px] top-5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-paper",
                        m.is_milestone ? "bg-amber-gold" : "bg-ink-fixed/75"
                      )}
                    />
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold">
                          <span className="rounded-full bg-amber-gold/18 px-2 py-0.5 text-amber-800 dark:text-amber-300">
                            {CHAPTER_EMOJIS[m.chapter]} {dict.journey.chapters[m.chapter]}
                          </span>
                          <span className="text-muted-foreground">
                            {formatFriendlyDate(m.moment_date, lang)}
                          </span>
                        </div>
                        <h3 className="font-serif text-lg font-bold text-foreground">
                          {m.emoji} {m.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={uploadingId === m.id}
                          onClick={() => triggerPhoto(m.id)}
                          className="h-8 rounded-full text-[11px]"
                        >
                          <Camera className="h-3 w-3" />
                          {uploadingId === m.id ? "..." : dict.journey.uploadPhoto}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditMoment(m)}
                          className="h-8 w-8 rounded-full p-0"
                        >
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteMoment(m.id)}
                          className={cn(
                            "h-8 w-8 rounded-full p-0",
                            confirmDeleteKey === `m-${m.id}`
                              ? "bg-rose-500/15 text-rose-600"
                              : "text-muted-foreground hover:text-rose-600"
                          )}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>

                    {m.story && (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">
                        {m.story}
                      </p>
                    )}

                    {m.signedPhotoUrl && (
                      <div className="overflow-hidden rounded-2xl border border-border">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={m.signedPhotoUrl}
                          alt={m.title}
                          className="max-h-72 w-full object-cover"
                        />
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: GENTLE REMINDERS + .ICS EXPORT ───────────────────────── */}
        {tab === "reminders" && (
          <div className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {(["upcoming", "recurring", "done"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setReminderFilter(f)}
                  className={cn(
                    "min-h-[34px] rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
                    reminderFilter === f
                      ? "border-amber-gold bg-amber-gold/20 font-semibold text-foreground"
                      : "border-border bg-card/80 text-muted-foreground"
                  )}
                >
                  {f === "upcoming"
                    ? dict.journey.filterUpcoming
                    : f === "recurring"
                    ? dict.journey.filterRecurring
                    : dict.journey.filterCompleted}
                </button>
              ))}
            </div>

            {visibleReminders.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-12 text-center">
                <p className="text-3xl">🔔</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {dict.journey.emptyReminders}
                </p>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {visibleReminders.map((r) => (
                  <article
                    key={r.id}
                    className={cn(
                      "flex flex-col justify-between gap-3 rounded-3xl border p-4 shadow-sm",
                      r.daysLeft === 0 && !r.is_done
                        ? "border-amber-gold bg-amber-gold/12"
                        : "border-border bg-card/95"
                    )}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-2xl">{r.emoji}</span>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold",
                            r.is_done
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : r.daysLeft === 0
                              ? "bg-amber-gold text-espresso"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {r.is_done
                            ? dict.journey.markDone
                            : r.daysLeft === 0
                            ? dict.journey.dueToday
                            : r.daysLeft > 0
                            ? `${r.daysLeft} ${dict.journey.dueIn}`
                            : `${Math.abs(r.daysLeft)} ${dict.journey.overdue}`}
                        </span>
                      </div>

                      <h3 className="font-serif text-base font-bold text-foreground">
                        {r.title}
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        {formatFriendlyDate(r.nextIso, lang)}
                        {r.remind_time ? ` · ${r.remind_time}` : ""} ·{" "}
                        {dict.journey.repeats[r.repeat_rule]} ·{" "}
                        {dict.journey.forOptions[r.for_person]}
                      </p>
                      {r.note && (
                        <p className="text-xs leading-relaxed text-foreground/80">
                          {r.note}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleToggleReminder(r)}
                        className="rounded-full bg-ink-fixed text-[11px] text-cream-fixed hover:bg-ink-fixed/90"
                      >
                        <Check className="h-3 w-3" />
                        {dict.journey.markDone}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          downloadReminderIcs(r, r.nextIso);
                          toast.success(dict.journey.addToCalendar);
                        }}
                        className="rounded-full text-[11px]"
                      >
                        <CalendarPlus className="h-3 w-3" />
                        .ics
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleDeleteReminder(r.id)}
                        className={cn(
                          "ml-auto rounded-full",
                          confirmDeleteKey === `r-${r.id}`
                            ? "bg-rose-500/15 text-rose-600"
                            : "text-muted-foreground hover:text-rose-600"
                        )}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 3: WHEN WE FINALLY MEET + SAVINGS JARS ──────────────────── */}
        {tab === "meetup" && (
          <MeetupPlannerPanel
            initialSteps={initialMeetupSteps}
            initialGoals={initialSavingsGoals}
          />
        )}
      </div>

      {/* Add / Edit Moment Dialog */}
      <Dialog open={momentOpen} onOpenChange={setMomentOpen}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editingMomentId
                ? dict.journey.editMomentTitle
                : dict.journey.addMomentBtn}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitMoment} className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {MOMENT_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setMEmoji(em)}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full border text-lg cursor-pointer",
                    mEmoji === em
                      ? "border-amber-gold bg-amber-gold/25"
                      : "border-border bg-paper-cream"
                  )}
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={mChapter}
                onChange={(e) => setMChapter(e.target.value as LifeChapter)}
                className="min-h-[42px] rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
              >
                {CHAPTER_LIST.map((ch) => (
                  <option key={ch} value={ch}>
                    {CHAPTER_EMOJIS[ch]} {dict.journey.chapters[ch]}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={mDate}
                onChange={(e) => setMDate(e.target.value)}
                className="min-h-[42px] rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
              />
            </div>
            <input
              type="text"
              required
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              placeholder={dict.journey.momentTitlePh}
              className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
            />
            <Textarea
              rows={4}
              value={mStory}
              onChange={(e) => setMStory(e.target.value)}
              placeholder={dict.journey.momentStoryPh}
              className="text-base sm:text-sm"
            />
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={mMilestone}
                onChange={(e) => setMMilestone(e.target.checked)}
                className="h-4 w-4 accent-amber-gold"
              />
              ⭐ {dict.journey.milestoneLabel}
            </label>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMomentOpen(false)}
                className="rounded-full"
              >
                {dict.common.cancel}
              </Button>
              <Button
                type="submit"
                disabled={isPending || !mTitle.trim()}
                className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
              >
                {dict.common.save}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Reminder Dialog */}
      <Dialog open={remOpen} onOpenChange={setRemOpen}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {dict.journey.addReminderBtn}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitReminder} className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {REMINDER_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setREmoji(em)}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full border text-lg cursor-pointer",
                    rEmoji === em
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
              value={rTitle}
              onChange={(e) => setRTitle(e.target.value)}
              placeholder={dict.journey.reminderTitlePh}
              className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="date"
                required
                value={rDate}
                onChange={(e) => setRDate(e.target.value)}
                className="min-h-[42px] rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
              />
              <input
                type="time"
                value={rTime}
                onChange={(e) => setRTime(e.target.value)}
                className="min-h-[42px] rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={rRepeat}
                onChange={(e) => setRRepeat(e.target.value as ReminderRepeat)}
                className="min-h-[40px] rounded-xl border border-border bg-paper-cream px-2 text-xs sm:text-sm"
              >
                {(["once", "monthly", "yearly"] as const).map((rr) => (
                  <option key={rr} value={rr}>
                    {dict.journey.repeats[rr]}
                  </option>
                ))}
              </select>
              <select
                value={rCategory}
                onChange={(e) => setRCategory(e.target.value as ReminderCategory)}
                className="min-h-[40px] rounded-xl border border-border bg-paper-cream px-2 text-xs sm:text-sm"
              >
                {(["love", "anniversary", "care", "call", "gift"] as const).map((c) => (
                  <option key={c} value={c}>
                    {dict.journey.categories[c]}
                  </option>
                ))}
              </select>
              <select
                value={rFor}
                onChange={(e) => setRFor(e.target.value as "both" | "vinay" | "ririn")}
                className="min-h-[40px] rounded-xl border border-border bg-paper-cream px-2 text-xs sm:text-sm"
              >
                {(["both", "vinay", "ririn"] as const).map((fp) => (
                  <option key={fp} value={fp}>
                    {dict.journey.forOptions[fp]}
                  </option>
                ))}
              </select>
            </div>
            <Textarea
              rows={2}
              value={rNote}
              onChange={(e) => setRNote(e.target.value)}
              placeholder={dict.journey.reminderNotePh}
              className="text-base sm:text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRemOpen(false)}
                className="rounded-full"
              >
                {dict.common.cancel}
              </Button>
              <Button
                type="submit"
                disabled={isPending || !rTitle.trim()}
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
