"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookHeart,
  ChevronLeft,
  ChevronRight,
  Gift,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import {
  MOOD_OPTIONS,
  type ActivityFeedItem,
  type CalendarMemoryItem,
} from "@/lib/types";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile } from "@/components/avatar-context";
import { formatRelativeAge } from "@/lib/geo";
import { cn, formatFriendlyDate } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AuthorAvatarBadge } from "@/components/gallery/photo-reactions-bar";

function getSpecialDayKind(
  iso: string,
  anniversaryIso: string
): "wedding" | "monthly" | null {
  if (iso === anniversaryIso) return "wedding";
  const [ay, am, ad] = anniversaryIso.split("-").map(Number);
  const [y, m, d] = iso.split("-").map(Number);
  if (d === ad && (y > ay || (y === ay && m > am))) {
    return "monthly";
  }
  return null;
}

export function MeaningfulCalendar({
  memories,
  recentActivity,
  onNavigate,
}: {
  memories: CalendarMemoryItem[];
  recentActivity: ActivityFeedItem[];
  onNavigate?: () => void;
}) {
  const { lang, dict } = useLanguage();
  const profile = useCoupleProfile();
  const toIsoDate = (year: number, monthIndex: number, day: number): string =>
    `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const getMoodEmoji = (mood?: string): string =>
    MOOD_OPTIONS.find((m) => m.key === mood)?.emoji ?? "💛";
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedIso, setSelectedIso] = useState<string | null>(null);
  const [showActivity, setShowActivity] = useState(true);

  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());

  const { monthLabel, days, firstDayOffset, byDate } = useMemo(() => {
    const label = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-US", {
      month: "long",
      year: "numeric",
    }).format(new Date(viewYear, viewMonth, 1));

    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();

    const map = new Map<string, CalendarMemoryItem[]>();
    for (const item of memories) {
      if (!item.date) continue;
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }

    return {
      monthLabel: label,
      days: Array.from({ length: totalDays }, (_, i) => i + 1),
      firstDayOffset: firstDay,
      byDate: map,
    };
  }, [lang, memories, viewMonth, viewYear]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const weekdays =
    lang === "id"
      ? ["M", "S", "S", "R", "K", "J", "S"]
      : ["S", "M", "T", "W", "T", "F", "S"];

  const selectedItems = selectedIso ? byDate.get(selectedIso) ?? [] : [];
  const selectedEntries = selectedItems.filter((i) => i.type === "entry");
  const selectedPhotos = selectedItems.filter((i) => i.type === "photo");
  const selectedTreats = selectedItems.filter((i) => i.type === "treat");
  const selectedSpecial = selectedIso
    ? getSpecialDayKind(selectedIso, profile.anniversaryIso)
    : null;

  return (
    <>
      <div className="space-y-2.5 rounded-2xl border border-border/90 bg-paper/75 p-3">
        {/* Month Header with Prev / Next */}
        <div className="flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label={dict.calendar.prevMonth}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-foreground cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <p className="font-serif text-xs font-semibold capitalize text-foreground">
            {monthLabel}
          </p>
          <button
            type="button"
            onClick={goNextMonth}
            aria-label={dict.calendar.nextMonth}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-foreground cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Interactive Day Grid */}
        <div className="grid grid-cols-7 gap-y-1 text-center text-[10px] font-medium text-muted-foreground">
          {weekdays.map((w, i) => (
            <span key={i}>{w}</span>
          ))}
          {Array.from({ length: firstDayOffset }).map((_, i) => (
            <span key={`empty-${i}`} />
          ))}
          {days.map((d) => {
            const iso = toIsoDate(viewYear, viewMonth, d);
            const isToday = iso === todayIso;
            const items = byDate.get(iso) ?? [];
            const hasEntry = items.some((i) => i.type === "entry");
            const hasPhoto = items.some((i) => i.type === "photo");
            const hasTreat = items.some((i) => i.type === "treat");
            const special = getSpecialDayKind(iso, profile.anniversaryIso);

            return (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedIso(iso)}
                suppressHydrationWarning
                title={dict.calendar.openDayHint}
                className={cn(
                  "relative mx-auto flex h-7 w-7 flex-col items-center justify-center rounded-full text-[11px] tabular-nums transition-colors cursor-pointer",
                  isToday
                    ? "bg-ink-fixed font-semibold text-cream-fixed"
                    : special === "wedding"
                    ? "bg-amber-gold/25 font-bold text-foreground ring-1 ring-amber-gold"
                    : special === "monthly"
                    ? "font-semibold text-foreground ring-1 ring-amber-gold/55 hover:bg-amber-gold/15"
                    : hasEntry || hasPhoto || hasTreat
                    ? "bg-card font-semibold text-foreground hover:bg-amber-gold/20"
                    : "text-foreground/75 hover:bg-card"
                )}
              >
                <span className="leading-none">{d}</span>
                {(hasEntry || hasPhoto || hasTreat || special) && (
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex items-center gap-[2px]"
                  >
                    {special && (
                      <span className="h-1 w-1 rounded-full bg-amber-gold" />
                    )}
                    {hasEntry && (
                      <span
                        className={cn(
                          "h-1 w-1 rounded-full",
                          isToday ? "bg-amber-gold" : "bg-[#c88f2e]"
                        )}
                      />
                    )}
                    {hasPhoto && (
                      <span className="h-1 w-1 rounded-full bg-rose-400" />
                    )}
                    {hasTreat && (
                      <span className="h-1 w-1 rounded-full bg-emerald-500" />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tiny Legend */}
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 border-t border-border/60 pt-1.5 text-[9.5px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c88f2e]" />
            {dict.calendar.legendNote}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
            {dict.calendar.legendPhoto}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {dict.calendar.legendTreat}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full ring-1 ring-amber-gold bg-amber-gold/40" />
            {dict.calendar.legendSpecial}
          </span>
        </div>

        {/* Who Did What — Recent Activity Peek */}
        <div className="border-t border-border/60 pt-2">
          <button
            type="button"
            onClick={() => setShowActivity((prev) => !prev)}
            className="flex w-full items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-2.5 w-2.5 text-amber-gold" />
              {dict.calendar.recentTitle}
            </span>
            <span>{showActivity ? "−" : "+"}</span>
          </button>

          {showActivity && (
            <div className="mt-1.5 space-y-1">
              {recentActivity.length === 0 ? (
                <p className="text-[10px] italic text-muted-foreground">
                  {dict.calendar.recentEmpty}
                </p>
              ) : (
                recentActivity.slice(0, 4).map((act) => {
                  const Icon =
                    act.kind === "photo"
                      ? ImageIcon
                      : act.kind === "entry"
                      ? BookHeart
                      : act.kind === "treat"
                      ? Gift
                      : act.kind === "reaction"
                      ? Heart
                      : MessageCircle;
                  return (
                    <Link
                      key={act.id}
                      href={act.href}
                      onClick={onNavigate}
                      className="flex items-start gap-1.5 rounded-lg px-1.5 py-1 text-[10.5px] leading-snug text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
                    >
                      <Icon className="mt-0.5 h-3 w-3 shrink-0 text-amber-gold" />
                      <span className="min-w-0 flex-1 truncate">
                        <strong className="font-semibold text-foreground">
                          {act.author_key === "ririn"
                            ? profile.wifeName
                            : profile.husbandName}
                        </strong>{" "}
                        {act.summary}
                      </span>
                      <span className="shrink-0 text-[9px] opacity-75">
                        {formatRelativeAge(act.created_at, lang)}
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* Day Memories Dialog */}
      <Dialog
        open={selectedIso !== null}
        onOpenChange={(open) => !open && setSelectedIso(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {selectedIso ? formatFriendlyDate(selectedIso, lang) : ""}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            {selectedSpecial && (
              <div className="rounded-2xl border border-amber-gold/45 bg-gradient-to-br from-paper-cream to-card p-3">
                <p className="font-serif text-sm font-semibold text-foreground">
                  {selectedSpecial === "wedding"
                    ? dict.calendar.weddingTitle
                    : dict.calendar.monthlyTitle}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {selectedSpecial === "wedding"
                    ? dict.calendar.weddingSubtitle
                    : dict.calendar.monthlySubtitle}
                </p>
              </div>
            )}

            {selectedEntries.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {dict.calendar.notesOnDay} ({selectedEntries.length})
                </p>
                {selectedEntries.map((item) => (
                  <Link
                    key={item.id}
                    href="/diary"
                    onClick={() => {
                      setSelectedIso(null);
                      onNavigate?.();
                    }}
                    className="block rounded-xl border border-border bg-paper-cream/65 p-2.5 transition-colors hover:border-amber-gold/60"
                  >
                    <p className="text-xs font-semibold text-foreground">
                      {getMoodEmoji(item.mood)} {item.title}
                    </p>
                    {item.author_key && (
                      <div className="mt-1">
                        <AuthorAvatarBadge
                          authorKey={item.author_key}
                          size="xs"
                          prefix={dict.gallery.writtenBy}
                        />
                      </div>
                    )}
                  </Link>
                ))}
              </div>
            )}

            {selectedPhotos.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {dict.calendar.photosOnDay} ({selectedPhotos.length})
                </p>
                {selectedPhotos.map((item) => (
                  <Link
                    key={item.id}
                    href="/gallery"
                    onClick={() => {
                      setSelectedIso(null);
                      onNavigate?.();
                    }}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-paper-cream/65 p-2.5 transition-colors hover:border-amber-gold/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        📷 {item.title || dict.gallery.noCaption}
                      </p>
                      {item.author_key && (
                        <div className="mt-1">
                          <AuthorAvatarBadge
                            authorKey={item.author_key}
                            size="xs"
                            prefix={dict.gallery.addedBy}
                          />
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {selectedTreats.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {dict.calendar.treatsOnDay} ({selectedTreats.length})
                </p>
                {selectedTreats.map((item) => (
                  <Link
                    key={item.id}
                    href="/treats"
                    onClick={() => {
                      setSelectedIso(null);
                      onNavigate?.();
                    }}
                    className="block rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-2.5 transition-colors hover:border-emerald-500/60"
                  >
                    <p className="text-xs font-semibold text-foreground">
                      🎁 {item.title}
                    </p>
                  </Link>
                ))}
              </div>
            )}

            {selectedEntries.length === 0 &&
              selectedPhotos.length === 0 &&
              selectedTreats.length === 0 &&
              !selectedSpecial && (
                <div className="rounded-2xl border border-dashed border-border bg-paper-cream/40 px-4 py-6 text-center">
                  <p className="font-serif text-base font-semibold text-foreground">
                    {dict.calendar.dayEmptyTitle}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {dict.calendar.dayEmptyDesc}
                  </p>
                </div>
              )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                asChild
                variant="soft"
                size="sm"
                onClick={() => {
                  setSelectedIso(null);
                  onNavigate?.();
                }}
              >
                <Link href="/diary">
                  <BookHeart className="h-3.5 w-3.5" />
                  {dict.calendar.writeNoteBtn}
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedIso(null);
                  onNavigate?.();
                }}
              >
                <Link href="/gallery">
                  <ImageIcon className="h-3.5 w-3.5" />
                  {dict.calendar.addPhotoBtn}
                </Link>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
