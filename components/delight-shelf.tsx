"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarHeart,
  ChevronRight,
  Heart,
  Lock,
  MailOpen,
  Sparkles,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import {
  getDelightSummaryAction,
  type DelightSummaryPayload,
} from "@/lib/actions/delight";
import { getMilestoneCountdown } from "@/lib/couple-config";
import { formatFriendlyDate } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const MOOD_WHISPER: Record<
  string,
  {
    emoji: string;
    labelEn: string;
    labelId: string;
    labelTl: string;
    careEn: string;
    careId: string;
    careTl: string;
    href: string;
  }
> = {
  calm: {
    emoji: "🌿",
    labelEn: "Calm",
    labelId: "Tenang",
    labelTl: "Kalmado",
    careEn: "Enjoy a soft quiet talk together.",
    careId: "Nikmati obrolan tenang berdua.",
    careTl: "Mag-enjoy sa tahimik na kwentuhan.",
    href: "/dates",
  },
  happy: {
    emoji: "☀️",
    labelEn: "Happy",
    labelId: "Bahagia",
    labelTl: "Masaya",
    careEn: "Save this smile in the diary!",
    careId: "Abadikan senyum ini di diary!",
    careTl: "I-save ang ngiting ito sa diary!",
    href: "/diary",
  },
  tired: {
    emoji: "🥱",
    labelEn: "Tired",
    labelId: "Lelah",
    labelTl: "Pagod",
    careEn: "Maybe surprise them with a warm drink?",
    careId: "Mungkin traktir minuman hangat?",
    careTl: "Baka gusto mo siyang i-treat ng mainit na inumin?",
    href: "/treats",
  },
  overthinking: {
    emoji: "🌧️",
    labelEn: "Overthinking",
    labelId: "Banyak pikiran",
    labelTl: "Nag-iisip nang sobra",
    careEn: "Leave a gentle reassurance note.",
    careId: "Kirim pelukan atau catatan tenang.",
    careTl: "Mag-iwan ng malambing na mensahe.",
    href: "/diary",
  },
  missing: {
    emoji: "🥺",
    labelEn: "Missing you",
    labelId: "Kangen kamu",
    labelTl: "Nami-miss ka",
    careEn: "Send a warm heart pulse or call!",
    careId: "Kirim pulse atau telepon sebentar!",
    careTl: "Magpadala ng heart pulse o tumawag!",
    href: "/dates",
  },
  craving: {
    emoji: "🍜",
    labelEn: "Craving food",
    labelId: "Lagi ngidam",
    labelTl: "Nag-crave",
    careEn: "Open Treats to send a quick snack!",
    careId: "Buka Kejutan untuk kirim camilan!",
    careTl: "Buksan ang Treats para sa mabilis na meryenda!",
    href: "/treats",
  },
};

function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.round((b - a) / (24 * 60 * 60 * 1000)));
}

export function AnniversaryMiniBadge() {
  const { lang } = useLanguage();
  const profile = useCoupleProfile();
  const info = getMilestoneCountdown(new Date(), profile.anniversaryIso);
  const label = info.isUpcomingWedding
    ? lang === "id"
      ? `${info.daysFromAnniversary}h menuju ${profile.displayDate}`
      : lang === "tl"
      ? `${info.daysFromAnniversary}d bago ang ${profile.displayDate}`
      : `${info.daysFromAnniversary}d to ${profile.displayDate}`
    : lang === "id"
    ? `Hari ${info.daysFromAnniversary} · ${info.daysUntilNextMonthly}h ke bulanan`
    : lang === "tl"
    ? `Araw ${info.daysFromAnniversary} · ${info.daysUntilNextMonthly}d sa buwanan`
    : `Day ${info.daysFromAnniversary} · ${info.daysUntilNextMonthly}d to monthly`;

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/35 bg-primary/10 px-3 py-1.5 text-[11px] font-medium text-foreground">
      <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
        <Heart className="h-3 w-3 shrink-0 fill-primary text-primary" />
        <span className="truncate tabular-nums">{label}</span>
      </span>
      <span className="shrink-0 rounded-full bg-paper/90 px-1.5 py-0.5 text-[9.5px] font-semibold text-primary tabular-nums">
        {info.yearProgressPct}%
      </span>
    </div>
  );
}

export function DelightShelfDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { lang } = useLanguage();
  const profile = useCoupleProfile();
  const currentPerson = useCurrentPerson();
  const partnerName =
    currentPerson === "ririn" ? profile.husbandName : profile.wifeName;
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<DelightSummaryPayload | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setLoading(true);
    });
    void getDelightSummaryAction()
      .then((res) => {
        if (active && res.data) setData(res.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const milestone = getMilestoneCountdown(new Date(), profile.anniversaryIso);
  const moodMeta = data?.partnerMood
    ? MOOD_WHISPER[data.partnerMood.mood_key] ?? MOOD_WHISPER.calm
    : null;

  const isId = lang === "id";
  const isTl = lang === "tl";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-xl">
            <Sparkles className="h-5 w-5 text-primary" />
            {isId
              ? "Kenangan & Momen Kita"
              : isTl
              ? "Mga Alaala at Sandali"
              : "Keepsakes & Moments"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* #3 Anniversary & Milestone Countdown Card */}
          <div className="flex items-center gap-3.5 rounded-2xl border border-primary/40 bg-gradient-to-br from-paper-cream to-card p-3.5">
            <div
              className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full"
              style={{
                background: `conic-gradient(var(--primary) ${milestone.yearProgressPct * 3.6}deg, var(--border) 0deg)`,
              }}
            >
              <div className="flex h-11 w-11 flex-col items-center justify-center rounded-full bg-paper text-center">
                <span className="font-serif text-sm font-bold leading-none text-foreground tabular-nums">
                  {milestone.daysFromAnniversary}
                </span>
                <span className="text-[8px] font-semibold uppercase text-muted-foreground">
                  {isId ? "hari" : isTl ? "araw" : "days"}
                </span>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-primary">
                <CalendarHeart className="h-3 w-3" />
                {milestone.isUpcomingWedding
                  ? isId
                    ? "Menuju Hari Istimewa"
                    : isTl
                    ? "Papalapit na Araw"
                    : "Counting Down"
                  : isId
                  ? "Perjalanan Bersama"
                  : isTl
                  ? "Ating Paglalakbay"
                  : "Together"}
              </p>
              <p className="mt-0.5 font-serif text-base font-semibold text-foreground">
                {profile.displayDate}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {isId
                  ? `${milestone.daysUntilNextMonthly} hari ke bulanan · ${milestone.daysUntilNextYearly} hari ke tahunan`
                  : isTl
                  ? `${milestone.daysUntilNextMonthly} araw sa buwanan · ${milestone.daysUntilNextYearly} araw sa anibersaryo`
                  : `${milestone.daysUntilNextMonthly}d to monthly · ${milestone.daysUntilNextYearly}d to yearly`}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              <Skeleton className="h-16 w-full rounded-2xl" />
              <Skeleton className="h-24 w-full rounded-2xl" />
            </div>
          ) : (
            <>
              {/* #5 Partner Mood Whisper */}
              {data?.partnerMood && moodMeta && (
                <Link
                  href={moodMeta.href}
                  onClick={() => onOpenChange(false)}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-paper-cream/70 p-3 transition-colors hover:border-primary/50"
                >
                  <span className="text-2xl">{moodMeta.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground">
                      {partnerName}:{" "}
                      {isId
                        ? moodMeta.labelId
                        : isTl
                        ? moodMeta.labelTl
                        : moodMeta.labelEn}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {data.partnerMood.note ||
                        (isId
                          ? moodMeta.careId
                          : isTl
                          ? moodMeta.careTl
                          : moodMeta.careEn)}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              )}

              {/* #1 On This Day Memories */}
              <div className="space-y-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {isId
                    ? "Di Hari Ini"
                    : isTl
                    ? "Sa Araw na Ito"
                    : "On This Day"}
                </p>
                {!data || data.onThisDay.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-border bg-paper-cream/40 px-3.5 py-3 text-xs text-muted-foreground">
                    {isId
                      ? "Belum ada kenangan lama di tanggal ini — tulis satu hari ini agar tahun depan penuh kejutan! 💛"
                      : isTl
                      ? "Wala pang lumang alaala sa petsang ito — magsulat ng isa ngayon para sa susunod na taon! 💛"
                      : "No earlier memories on this date yet — write one today so future-you gets a warm surprise! 💛"}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {data.onThisDay.map((m) => (
                      <Link
                        key={m.id}
                        href={m.href}
                        onClick={() => onOpenChange(false)}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-paper p-2.5 transition-colors hover:border-primary/50"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-foreground">
                            {m.kind === "photo" ? "📷 " : "📝 "}
                            {m.title}
                          </p>
                          <p className="truncate text-[10.5px] text-muted-foreground">
                            {formatFriendlyDate(m.date, lang)}
                            {m.matchType === "yearly"
                              ? isId
                                ? " · Tahun lalu"
                                : " · Past year"
                              : isId
                              ? " · Bulan lalu"
                              : " · Past month"}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* #6 Time-Locked Love Letters Teaser Shelf */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {isId
                      ? "Surat Kapsul Waktu"
                      : isTl
                      ? "Mga Liham sa Time Capsule"
                      : "Time-Locked Letters"}
                  </p>
                  <Link
                    href="/dates?tab=capsules"
                    onClick={() => onOpenChange(false)}
                    className="text-[11px] font-semibold text-primary hover:underline"
                  >
                    {isId ? "Lihat semua" : isTl ? "Tingnan lahat" : "Open shelf"}
                  </Link>
                </div>

                {!data || data.capsules.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-border bg-paper-cream/40 px-3.5 py-3 text-xs text-muted-foreground">
                    {isId
                      ? "Belum ada surat tersegel. Tulis surat masa depan di tab Tanggal → Kapsul."
                      : isTl
                      ? "Wala pang nakasarang liham. Gumawa sa Dates → Capsules."
                      : "No sealed letters yet. Seal a future love letter in Dates → Capsules."}
                  </p>
                ) : (
                  <div className="grid gap-1.5">
                    {data.capsules.map((cap) => {
                      const daysLeft = daysBetween(data.todayIso, cap.unlock_date);
                      const isReady = data.todayIso >= cap.unlock_date;
                      return (
                        <Link
                          key={cap.id}
                          href="/dates?tab=capsules"
                          onClick={() => onOpenChange(false)}
                          className="flex items-center gap-2.5 rounded-xl border border-border/80 bg-paper-cream/65 p-2.5 transition-colors hover:border-primary/60"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper text-lg shadow-xs">
                            {cap.seal_emoji || "💌"}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-foreground">
                              {cap.title}
                            </p>
                            <p className="flex items-center gap-1 text-[10.5px] text-muted-foreground tabular-nums">
                              {isReady ? (
                                <>
                                  <MailOpen className="h-3 w-3 text-status-online" />
                                  <span className="font-semibold text-status-online">
                                    {isId
                                      ? "Siap dibuka!"
                                      : isTl
                                      ? "Handa nang buksan!"
                                      : "Ready to open!"}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Lock className="h-3 w-3 text-primary" />
                                  <span>
                                    {isId
                                      ? `Terbuka dalam ${daysLeft} hari (${cap.unlock_date})`
                                      : isTl
                                      ? `Bubukas sa ${daysLeft} araw (${cap.unlock_date})`
                                      : `Opens in ${daysLeft} days (${cap.unlock_date})`}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
