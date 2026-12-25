"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageFlip } from "page-flip";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Compass,
  Gift,
  Heart,
  HeartHandshake,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Music,
  PenLine,
  Pencil,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile } from "@/components/avatar-context";
import {
  MOOD_OPTIONS,
  type ComfortKey,
  type ComfortNoteRow,
  type DiaryEntry,
  type MilestoneKey,
  type SignedPhoto,
} from "@/lib/types";
import { upsertComfortNoteAction } from "@/lib/actions/comfort";
import {
  PAGE_SOUND_PREF_KEY,
  playPageFlipSound,
} from "@/lib/page-flip-sound";
import { getDaysTogetherInfo } from "@/lib/couple-config";
import { cn, formatFriendlyDate } from "@/lib/utils";
import {
  BeachSunsetSvg,
  CinemaTicketsSvg,
  HeroEnvelopeSvg,
  MilestoneIconSvg,
  RingsSvg,
  WarmHugSvg,
  YellowHeartSvg,
} from "@/components/illustrations";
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
import { SongsSection } from "@/components/songs/songs-section";

const PhotoUploader = dynamic(
  () => import("@/components/photo-uploader").then((m) => m.PhotoUploader),
  { ssr: false }
);
const PhotoLightbox = dynamic(
  () => import("@/components/gallery/photo-lightbox").then((m) => m.PhotoLightbox),
  { ssr: false }
);
const DelightShelfDialog = dynamic(
  () => import("@/components/delight-shelf").then((m) => m.DelightShelfDialog),
  { ssr: false }
);

interface DiaryBookProps {
  milestonePhotos: SignedPhoto[];
  comfortNotes: ComfortNoteRow[];
  recentEntries: DiaryEntry[];
}

const STEP_ART = [WarmHugSvg, BeachSunsetSvg, RingsSvg, CinemaTicketsSvg];
const COMFORT_KEYS: ComfortKey[] = ["overthinking", "tired_home", "missing_me"];
const LETTER_ICONS = [Sparkles, HeartHandshake, ShieldCheck];

export function DiaryBook({
  milestonePhotos,
  comfortNotes: initialComfortNotes,
  recentEntries,
}: DiaryBookProps) {
  const router = useRouter();
  const { lang, dict } = useLanguage();
  const prefersReduced = useReducedMotion();
  const coupleProfile = useCoupleProfile();

  const stageRef = useRef<HTMLDivElement>(null);
  const bookElRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<PageFlip | null>(null);
  const [pageIdx, setPageIdx] = useState(0); // 0 = front cover, 1..10 = inner pages, 11 = back cover
  const [totalPages, setTotalPages] = useState(12);
  const [isPortrait, setIsPortrait] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [pageCanScroll, setPageCanScroll] = useState(false);
  const [delightOpen, setDelightOpen] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(PAGE_SOUND_PREF_KEY) === "1") {
        queueMicrotask(() => setSoundMuted(true));
      }
    } catch {
      // Ignore
    }
  }, []);

  const togglePageSound = () => {
    const next = !soundMuted;
    setSoundMuted(next);
    try {
      localStorage.setItem(PAGE_SOUND_PREF_KEY, next ? "1" : "0");
    } catch {
      // Ignore
    }
  };

  const daysInfo = getDaysTogetherInfo(
    new Date(),
    coupleProfile.anniversaryIso,
    coupleProfile.displayDate
  );

  // Interactive page states
  const [photos, setPhotos] = useState<SignedPhoto[]>(milestonePhotos);
  const [uploadMilestone, setUploadMilestone] = useState<MilestoneKey | null>(null);
  const [albumUploadOpen, setAlbumUploadOpen] = useState(false);
  const [albumMilestoneLink, setAlbumMilestoneLink] = useState<MilestoneKey | "">("");
  const [lightboxState, setLightboxState] = useState<{
    list: SignedPhoto[];
    index: number;
  } | null>(null);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [comfortNotes, setComfortNotes] = useState<ComfortNoteRow[]>(initialComfortNotes);
  const [activeComfort, setActiveComfort] = useState<ComfortKey>("overthinking");
  const [editingComfort, setEditingComfort] = useState<ComfortKey | null>(null);
  const [comfortDraft, setComfortDraft] = useState({
    title_id: "",
    body_id: "",
    title_en: "",
    body_en: "",
  });
  const [isSavingComfort, setIsSavingComfort] = useState(false);
  const [hugSent, setHugSent] = useState(false);
  const [burstHearts, setBurstHearts] = useState<
    Array<{ id: number; x: number; y: number; scale: number; rotate: number }>
  >([]);

  // Initialize StPageFlip cleanly — bulletproof against React 19 Strict Mode double-mount!
  useEffect(() => {
    const bookEl = bookElRef.current;
    const stageEl = stageRef.current;
    if (!bookEl || !stageEl) return;

    const bookParent = bookEl.parentElement;
    const nextSibling = bookEl.nextSibling;
    const originalSheets = Array.from(
      bookEl.querySelectorAll<HTMLElement>(".diary-sheet")
    );
    if (originalSheets.length === 0) return;

    // Save original class names & inline styles so cleanup restores DOM 100% intact
    const savedMeta = originalSheets.map((el) => ({
      el,
      className: el.className,
      style: el.getAttribute("style"),
    }));

    let pf: PageFlip | null = null;
    let rafId = 0;
    let ro: ResizeObserver | null = null;
    let disposed = false;

    const initBook = () => {
      if (disposed) return;
      const stageW = stageEl.clientWidth;
      const stageH = stageEl.clientHeight;

      // Wait one frame if flex layout hasn't painted dimensions yet
      if (stageW < 100 || stageH < 100) {
        rafId = requestAnimationFrame(initBook);
        return;
      }

      const mobileView = stageW < 820;
      const maxPageH = Math.max(380, Math.min(700, stageH - 20));
      const maxPageWByWidth = mobileView
        ? Math.max(280, Math.min(500, stageW - 20))
        : Math.max(320, Math.min(500, Math.floor((stageW - 44) / 2)));
      // Keep authentic portrait hardcover ratio (~3:4) so covers/pages never look squished or cut
      const pageWByHeight = Math.round(maxPageH * 0.76);
      const targetPageW = Math.max(260, Math.min(maxPageWByWidth, pageWByHeight));
      const targetH = Math.max(360, Math.min(maxPageH, Math.round(targetPageW / 0.76)));

      // Guarantee explicit dimensions before PageFlip reads them
      bookEl.style.width = `${mobileView ? targetPageW : targetPageW * 2}px`;
      bookEl.style.height = `${targetH}px`;

      try {
        pf = new PageFlip(bookEl, {
          width: targetPageW,
          height: targetH,
          size: "stretch",
          minWidth: 260,
          maxWidth: 520,
          minHeight: 360,
          maxHeight: 700,
          drawShadow: true,
          maxShadowOpacity: 0.45,
          flippingTime: prefersReduced ? 120 : 880,
          usePortrait: true,
          showCover: true,
          startZIndex: 1,
          autoSize: true,
          mobileScrollSupport: true,
          clickEventForward: true,
          useMouseEvents: true,
          showPageCorners: true,
          disableFlipByClick: true,
          swipeDistance: 75,
        });

        pf.loadFromHTML(originalSheets);
        flipRef.current = pf;
        setTotalPages(pf.getPageCount());
        setIsPortrait(pf.getOrientation() === "portrait");
        setPageIdx(pf.getCurrentPageIndex());

        pf.on("flip", (e) => {
          const nextIdx = Number(e.data);
          if (Number.isFinite(nextIdx)) {
            setPageIdx(nextIdx);
            playPageFlipSound();
          }
        });

        pf.on("changeOrientation", (e) => {
          setIsPortrait(String(e.data) === "portrait");
        });
      } catch (err) {
        console.warn("PageFlip init warning:", err);
      }

      ro = new ResizeObserver(() => {
        try {
          pf?.update();
        } catch {
          // Ignore resize during teardown
        }
      });
      ro.observe(stageEl);
    };

    rafId = requestAnimationFrame(initBook);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      flipRef.current = null;

      try {
        // StPageFlip.destroy() deletes `bookEl` itself — restore it + all sheets cleanly!
        pf?.clear();
        pf?.destroy();
      } catch {
        // Ignore teardown mismatch
      }

      if (bookParent && !bookParent.contains(bookEl)) {
        bookParent.insertBefore(bookEl, nextSibling);
      }
      bookEl.className = "mx-auto select-none";
      bookEl.removeAttribute("style");

      // Remove any leftover internal StPageFlip wrappers
      bookEl.querySelectorAll(".stf__wrapper, .stf__block").forEach((n) => n.remove());

      for (const { el, className, style } of savedMeta) {
        el.className = className;
        if (style === null) el.removeAttribute("style");
        else el.setAttribute("style", style);
        if (el.parentElement !== bookEl) {
          bookEl.appendChild(el);
        }
      }
    };
  }, [prefersReduced]);

  const flipPrev = useCallback(() => {
    flipRef.current?.flipPrev("bottom");
  }, []);

  const flipNext = useCallback(() => {
    flipRef.current?.flipNext("bottom");
  }, []);

  const flipTo = useCallback((idx: number) => {
    if (!flipRef.current) return;
    const clamped = Math.max(0, Math.min(11, idx));
    flipRef.current.flip(clamped, "bottom");
  }, []);

  // Keyboard arrow navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        document.querySelector('[role="dialog"]')
      ) {
        return;
      }
      if (e.key === "ArrowRight") flipNext();
      if (e.key === "ArrowLeft") flipPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flipNext, flipPrev]);

  // Detect vertical overflow inside the active diary sheet so mobile readers see a scroll hint
  useEffect(() => {
    const bookEl = bookElRef.current;
    if (!bookEl) return;

    const checkOverflow = () => {
      const sheets = Array.from(bookEl.querySelectorAll<HTMLElement>(".diary-sheet"));
      const activeIndices = isPortrait ? [pageIdx] : [pageIdx, pageIdx + 1];
      let hasMoreBelow = false;
      for (const idx of activeIndices) {
        const surf = sheets[idx]?.querySelector<HTMLElement>(".book-page-surface");
        if (!surf) continue;
        if (
          surf.scrollHeight > surf.clientHeight + 20 &&
          surf.scrollTop + surf.clientHeight < surf.scrollHeight - 16
        ) {
          hasMoreBelow = true;
          break;
        }
      }
      setPageCanScroll(hasMoreBelow);
    };

    const raf = requestAnimationFrame(checkOverflow);
    const surfaces = Array.from(bookEl.querySelectorAll<HTMLElement>(".book-page-surface"));
    surfaces.forEach((s) => s.addEventListener("scroll", checkOverflow, { passive: true }));
    window.addEventListener("resize", checkOverflow);
    return () => {
      cancelAnimationFrame(raf);
      surfaces.forEach((s) => s.removeEventListener("scroll", checkOverflow));
      window.removeEventListener("resize", checkOverflow);
    };
  }, [isPortrait, pageIdx]);

  const openComfortEditor = (key: ComfortKey) => {
    const existing = comfortNotes.find((n) => n.mood_key === key);
    setComfortDraft({
      title_id: existing?.title_id ?? dict.comfort.tabs[key].title,
      body_id: existing?.body_id ?? dict.comfort.tabs[key].body,
      title_en: existing?.title_en ?? dict.comfort.tabs[key].title,
      body_en: existing?.body_en ?? dict.comfort.tabs[key].body,
    });
    setEditingComfort(key);
  };

  const saveComfort = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingComfort) return;
    setIsSavingComfort(true);
    const res = await upsertComfortNoteAction({
      mood_key: editingComfort,
      ...comfortDraft,
    });
    setIsSavingComfort(false);
    if (res.error || !res.data) {
      toast.error(res.error ?? dict.common.errorGeneric);
      return;
    }
    setComfortNotes((prev) => [
      ...prev.filter((n) => n.mood_key !== editingComfort),
      res.data!,
    ]);
    toast.success(dict.common.savedToast);
    setEditingComfort(null);
  };

  const triggerHug = () => {
    setHugSent(true);
    if (!prefersReduced) {
      const batchId = Date.now();
      const burst = Array.from({ length: 12 }, (_, i) => ({
        id: batchId + i,
        x: (Math.random() - 0.5) * 200,
        y: -70 - Math.random() * 110,
        scale: 0.7 + Math.random() * 0.7,
        rotate: (Math.random() - 0.5) * 45,
      }));
      setBurstHearts((prev) => [...prev.slice(-10), ...burst]);
      window.setTimeout(() => {
        setBurstHearts((prev) =>
          prev.filter((h) => h.id < batchId || h.id >= batchId + 12)
        );
      }, 1500);
    }
  };

  const stopFlip = (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
  };

  const chapters = [
    { page: 1, label: dict.book.tabs.letter, icon: Sparkles },
    { page: 3, label: dict.book.tabs.timeline, icon: Compass },
    { page: 5, label: dict.book.tabs.dreams, icon: Sun },
    { page: 6, label: dict.book.tabs.comfort, icon: CloudSun },
    { page: 7, label: dict.book.tabs.songs, icon: Music },
    { page: 8, label: dict.book.tabs.album, icon: ImageIcon },
    { page: 9, label: dict.book.tabs.entries, icon: PenLine },
    { page: 10, label: dict.book.tabs.closing, icon: Heart },
  ];

  const activeMilestoneMeta = dict.timeline.milestones.find(
    (m) => m.key === uploadMilestone
  );

  const currentNote = comfortNotes.find((n) => n.mood_key === activeComfort);
  const noteTitle = currentNote
    ? lang === "id"
      ? currentNote.title_id
      : currentNote.title_en
    : dict.comfort.tabs[activeComfort].title;
  const noteBody = currentNote
    ? lang === "id"
      ? currentNote.body_id
      : currentNote.body_en
    : dict.comfort.tabs[activeComfort].body;

  const headerStamp = (label: string, dateNote: string) => (
    <div className="mb-3 flex items-baseline justify-between gap-2 border-b border-border/80 pb-2">
      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-gold">
        {label}
      </span>
      <span className="font-hand text-sm text-muted-foreground">{dateNote}</span>
    </div>
  );

  const pageNumFooter = (num: number) => (
    <div className="mt-auto pt-3 text-center font-serif text-[11px] text-muted-foreground/75">
      — {num} —
    </div>
  );

  const pageLabelText =
    pageIdx === 0
      ? dict.book.coverOpen.replace(" 💛", "")
      : pageIdx >= 11
      ? lang === "id"
        ? "Sampul Belakang"
        : "Back Cover"
      : isPortrait
      ? `${pageIdx} / 10`
      : `${pageIdx}–${Math.min(10, pageIdx + 1)} / 10`;

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[1180px] flex-col overflow-hidden px-3 py-2 sm:px-5 sm:py-3">
      {/* Top Chapter Bookmarks */}
      <div className="mb-2 flex shrink-0 items-center justify-start gap-1.5 overflow-x-auto pb-0.5 no-scrollbar lg:justify-center">
        <button
          type="button"
          onClick={() => setDelightOpen(true)}
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border border-primary/45 bg-primary/12 px-3 text-xs font-semibold text-foreground transition-colors hover:bg-primary/20 cursor-pointer"
        >
          <Sparkles className="h-3 w-3 text-primary" />
          {lang === "id" ? "Momen" : lang === "tl" ? "Sandali" : "Moments"}
        </button>
        <button
          type="button"
          onClick={() => flipTo(0)}
          className={cn(
            "inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer",
            pageIdx === 0
              ? "border-amber-gold bg-ink-fixed text-cream-fixed"
              : "border-border bg-paper/85 text-muted-foreground hover:text-foreground"
          )}
        >
          <BookOpen className="h-3 w-3" />
          {lang === "id" ? "Sampul" : "Cover"}
        </button>
        {chapters.map((ch) => {
          const Icon = ch.icon;
          const active = isPortrait
            ? pageIdx === ch.page
            : pageIdx === ch.page || (ch.page % 2 === 1 && pageIdx === ch.page + 1);
          return (
            <button
              key={ch.page}
              type="button"
              onClick={() => flipTo(ch.page)}
              className={cn(
                "inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer",
                active
                  ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                  : "border-border bg-paper/85 text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className={cn("h-3 w-3", active && "text-amber-gold")} />
              {ch.label}
            </button>
          );
        })}
      </div>

      {/* ===== STPAGEFLIP PHYSICAL BOOK STAGE ===== */}
      <div
        ref={stageRef}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-2 sm:p-3"
      >
        <div
          className="flex h-full w-full items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transform: isPortrait
              ? "translateX(0%)"
              : pageIdx === 0
              ? "translateX(-25%)"
              : pageIdx >= totalPages - 1 && totalPages > 1
              ? "translateX(25%)"
              : "translateX(0%)",
          }}
        >
          <div
            ref={bookElRef}
            className="mx-auto select-none"
            aria-label="Our Keepsake Diary Book"
          >
          {/* PAGE 0: HARDCOVER FRONT COVER */}
          <div
            data-density="hard"
            className="diary-sheet overflow-hidden rounded-r-2xl rounded-l-md border border-[#5d4739] bg-[linear-gradient(145deg,#3e3028_0%,#2b221d_52%,#3a2b23_100%)] text-cream-fixed shadow-[0_24px_60px_-20px_rgba(43,34,29,0.58)]"
          >
            <div className="relative flex h-full flex-col items-center justify-center p-6 text-center sm:p-9">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-black/45 via-white/[0.05] to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-5 left-6 border-l border-dashed border-amber-gold/35"
              />
              <div className="relative flex h-full w-full flex-col items-center justify-center rounded-2xl border border-amber-gold/45 px-5 py-6">
                <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-gold/45 bg-amber-gold/15 px-3 py-1 text-[10px] font-medium text-[#ffdf94]">
                  <Gift className="h-3 w-3" />
                  {dict.book.giftBadge}
                </span>
                <HeroEnvelopeSvg className="mb-2 h-16 w-24 sm:h-20 sm:w-28" />
                <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-amber-gold">
                  {dict.book.coverEyebrow}
                </p>
                <h1 className="mt-3 whitespace-pre-line font-serif text-2xl font-semibold leading-[1.2] text-[#fff6e4] sm:text-3xl">
                  {dict.book.coverTitle}
                </h1>
                <div className="mx-auto my-4 flex items-center justify-center gap-3">
                  <span className="h-px w-8 bg-amber-gold/45" />
                  <YellowHeartSvg className="h-4 w-4" />
                  <span className="h-px w-8 bg-amber-gold/45" />
                </div>
                <p className="max-w-xs text-xs leading-[1.75] text-cream-fixed/80 sm:text-sm">
                  {dict.book.coverSubtitle}
                </p>
                <Button
                  type="button"
                  onClick={flipNext}
                  onPointerDown={stopFlip}
                  onMouseDown={stopFlip}
                  className="mt-6"
                >
                  <BookOpen className="h-4 w-4" />
                  {dict.book.coverOpen}
                </Button>
                <p className="mt-3 text-[10px] text-cream-fixed/50">
                  {dict.book.coverHint}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-gold/35 bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-[#ffe3a3]">
                  <Heart className="h-3 w-3 fill-amber-gold text-amber-gold" />
                  {lang === "id" ? daysInfo.labelId : daysInfo.labelEn}
                </span>
              </div>
            </div>
          </div>

          {/* PAGE 1: SURAT UNTUKMU (LEFT RULED) */}
          <div className="diary-sheet overflow-hidden border border-border bg-paper">
            <div className="paper-ruled book-page-surface flex flex-col px-5 py-4 sm:px-7 sm:py-5">
              {headerStamp(
                dict.letter.eyebrow,
                lang === "id" ? daysInfo.labelId : daysInfo.labelEn
              )}
              <div className="margin-line pl-3.5 sm:pl-4 flex-1">
                <p className="font-hand text-xl text-amber-gold">
                  {dict.hero.eyebrow}
                </p>
                <h2 className="mt-1 font-serif text-xl font-semibold leading-snug text-foreground sm:text-2xl">
                  {dict.hero.headline}
                </h2>
                <p className="mt-3 text-[13px] leading-[1.78] text-espresso/90">
                  {dict.hero.subtitle}
                </p>
                <p className="mt-2.5 text-[13px] leading-[1.78] text-espresso/85">
                  {dict.letter.intro}
                </p>
                <blockquote className="mt-4 rounded-xl border border-amber-gold/30 bg-card/70 px-3.5 py-3 font-serif text-[13px] italic leading-[1.7] text-foreground">
                  “{dict.letter.signatureLine}”
                </blockquote>
                <p className="mt-4 font-hand text-2xl text-espresso">
                  {dict.footer.signoff} 💛
                </p>
              </div>
              {pageNumFooter(1)}
            </div>
          </div>

          {/* PAGE 2: 3 EDITORIAL CARDS (RIGHT DOTTED) */}
          <div className="diary-sheet overflow-hidden border border-border bg-paper">
            <div className="paper-dotted book-page-surface flex flex-col px-5 py-4 sm:px-7 sm:py-5">
              {headerStamp(
                dict.letter.title,
                lang === "id" ? "Untuk Hatimu" : "For Your Heart"
              )}
              <div className="flex-1 space-y-2.5">
                {dict.letter.cards.map((card, i) => {
                  const Icon = LETTER_ICONS[i] ?? Sparkles;
                  return (
                    <div
                      key={card.tag}
                      className="rounded-xl border border-border/85 bg-paper-cream/75 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[9px] font-semibold uppercase tracking-widest text-amber-gold">
                          {card.tag}
                        </span>
                        <Icon className="h-3.5 w-3.5 text-amber-gold" />
                      </div>
                      <h3 className="mt-1 font-serif text-[15px] font-semibold text-foreground">
                        {card.title}
                      </h3>
                      <p className="mt-1 text-[12px] leading-[1.62] text-espresso/85">
                        {card.body}
                      </p>
                    </div>
                  );
                })}
              </div>
              {pageNumFooter(2)}
            </div>
          </div>

          {/* PAGE 3: JEJAK KECIL KITA (COMPACT — NO CUTOFF, ZERO MIDDLE SCROLLBAR!) */}
          <div className="diary-sheet overflow-hidden border border-border bg-paper">
            <div className="paper-ruled book-page-surface flex flex-col px-5 py-4 sm:px-6 sm:py-5">
              {headerStamp(dict.timeline.eyebrow, dict.timeline.title)}
              <div className="relative flex-1 space-y-2.5">
                <div
                  aria-hidden="true"
                  className="absolute bottom-3 left-4 top-3 w-px bg-amber-gold/35"
                />
                {dict.timeline.milestones.map((item) => {
                  const attached = photos.filter(
                    (p) => p.milestone_key === item.key
                  );
                  return (
                    <div key={item.key} className="relative flex gap-2.5">
                      <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-gold/35 bg-paper shadow-sm">
                        <MilestoneIconSvg type={item.key} className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1 rounded-xl border border-border/80 bg-paper-cream/65 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[9px] font-semibold uppercase tracking-wider text-amber-gold">
                            {item.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => setUploadMilestone(item.key)}
                            onPointerDown={stopFlip}
                            onMouseDown={stopFlip}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-paper px-2 py-0.5 text-[10px] font-medium text-foreground hover:border-amber-gold cursor-pointer"
                          >
                            <ImagePlus className="h-2.5 w-2.5 text-amber-gold" />
                            +
                          </button>
                        </div>
                        <h3 className="font-serif text-[13.5px] font-semibold leading-snug text-foreground">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-[11px] leading-[1.48] text-muted-foreground line-clamp-2">
                          {item.description}
                        </p>
                        {attached.length > 0 && (
                          <div className="mt-1.5 flex gap-1.5">
                            {attached.slice(0, 4).map((p, idx) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() =>
                                  setLightboxState({ list: attached, index: idx })
                                }
                                onPointerDown={stopFlip}
                                onMouseDown={stopFlip}
                                className="h-9 w-9 overflow-hidden rounded-md border border-paper shadow-sm cursor-pointer"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={p.signedUrl}
                                  alt={p.caption || item.title}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {pageNumFooter(3)}
            </div>
          </div>

          {/* PAGE 4: 4 TAP-TO-FLIP PROMISE CARDS */}
          <div className="diary-sheet overflow-hidden border border-border bg-paper">
            <div className="paper-dotted book-page-surface flex flex-col px-5 py-4 sm:px-6 sm:py-5">
              {headerStamp(
                dict.promises.eyebrow,
                lang === "id" ? "Ketuk kartu" : "Tap cards"
              )}
              <h2 className="font-serif text-lg font-semibold text-foreground sm:text-xl">
                {dict.promises.title}
              </h2>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                {dict.promises.subtitle}
              </p>
              <div className="mt-3 grid flex-1 grid-cols-2 gap-2.5 content-start">
                {dict.promises.cards.map((card, idx) => {
                  const isFlipped = Boolean(flipped[idx]);
                  return (
                    <button
                      key={card.number}
                      type="button"
                      onClick={() =>
                        setFlipped((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      onPointerDown={stopFlip}
                      onMouseDown={stopFlip}
                      className="flip-perspective block h-[155px] w-full rounded-xl text-left cursor-pointer sm:h-[175px]"
                      aria-pressed={isFlipped}
                    >
                      <div
                        className={cn(
                          "flip-inner h-full w-full",
                          isFlipped && "is-flipped"
                        )}
                      >
                        <div className="flip-face absolute inset-0 flex flex-col justify-between rounded-xl border border-amber-gold/35 bg-paper-cream p-3">
                          <div className="flex items-center justify-between">
                            <span className="font-hand text-lg font-bold text-amber-gold">
                              #{card.number}
                            </span>
                            <YellowHeartSvg className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <h3 className="font-serif text-[13.5px] font-semibold leading-snug text-foreground">
                              {card.frontTitle}
                            </h3>
                            <p className="mt-0.5 text-[10px] text-muted-foreground">
                              {card.frontSub}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[9.5px] font-medium text-amber-gold">
                            <RotateCw className="h-2.5 w-2.5" />
                            {dict.promises.tapHint}
                          </span>
                        </div>
                        <div className="flip-face flip-back absolute inset-0 flex flex-col justify-between rounded-xl border border-amber-gold/50 bg-ink-fixed p-3 text-cream-fixed">
                          <span className="font-serif text-[11px] font-medium text-amber-gold">
                            {card.frontTitle}
                          </span>
                          <p className="text-[10.5px] leading-[1.52] text-cream-fixed/90">
                            {card.backBody}
                          </p>
                          <span className="text-[9px] text-cream-fixed/55">
                            {dict.promises.tapClose}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              {pageNumFooter(4)}
            </div>
          </div>

          {/* PAGE 5: MIMPI KITA STORYBOARD */}
          <div className="diary-sheet overflow-hidden border border-border bg-paper">
            <div className="paper-ruled book-page-surface flex flex-col px-5 py-4 sm:px-6 sm:py-5">
              {headerStamp(
                dict.dreams.eyebrow,
                lang === "id" ? "Nanti, bersama" : "One day"
              )}
              <h2 className="font-serif text-lg font-semibold text-foreground sm:text-xl">
                {dict.dreams.title}
              </h2>
              <div className="mt-3 grid flex-1 grid-cols-2 gap-2.5 content-start">
                {dict.dreams.steps.map((step, idx) => {
                  const Art = STEP_ART[idx] ?? WarmHugSvg;
                  return (
                    <div
                      key={step.step}
                      className="rounded-xl border border-border/80 bg-paper-cream/65 p-2.5"
                    >
                      <div className="overflow-hidden rounded-lg">
                        <Art className="h-20 w-full sm:h-24" />
                      </div>
                      <p className="mt-1.5 font-hand text-[15px] leading-tight text-amber-gold">
                        {step.step}. {step.title}
                      </p>
                      <p className="mt-0.5 text-[10.5px] leading-[1.45] text-muted-foreground line-clamp-3">
                        {step.description}
                      </p>
                    </div>
                  );
                })}
              </div>
              {pageNumFooter(5)}
            </div>
          </div>

          {/* PAGE 6: COMFORT NOTES ("OPEN WHEN...") */}
          <div className="diary-sheet overflow-hidden border border-border bg-paper">
            <div className="paper-dotted book-page-surface flex flex-col px-5 py-4 sm:px-6 sm:py-5">
              {headerStamp(
                dict.comfort.eyebrow,
                lang === "id" ? "Buka pelan" : "Read slowly"
              )}
              <h2 className="font-serif text-lg font-semibold text-foreground sm:text-xl">
                {dict.comfort.title}
              </h2>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {COMFORT_KEYS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveComfort(key)}
                    onPointerDown={stopFlip}
                    onMouseDown={stopFlip}
                    className={cn(
                      "min-h-[32px] rounded-full border px-3 text-[11px] font-medium transition-colors cursor-pointer",
                      activeComfort === key
                        ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                        : "border-border bg-paper-cream text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {dict.comfort.tabs[key].label}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex-1 rounded-2xl border border-amber-gold/35 bg-paper-cream/80 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-serif text-lg font-semibold text-foreground">
                    {noteTitle}
                  </h3>
                  <button
                    type="button"
                    onClick={() => openComfortEditor(activeComfort)}
                    onPointerDown={stopFlip}
                    onMouseDown={stopFlip}
                    aria-label={dict.comfort.editButton}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-paper text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-2.5 whitespace-pre-line text-[13px] leading-[1.82] text-espresso/90">
                  {noteBody}
                </p>
              </div>
              {pageNumFooter(6)}
            </div>
          </div>

          {/* PAGE 7: LAGU KITA (SONGS) */}
          <div className="diary-sheet overflow-hidden border border-border bg-paper">
            <div
              onPointerDown={stopFlip}
              onMouseDown={stopFlip}
              className="paper-ruled book-page-surface flex flex-col px-5 py-4 sm:px-6 sm:py-5"
            >
              {headerStamp(
                dict.songs.eyebrow,
                lang === "id" ? "Playlist kita" : "Soundtrack"
              )}
              <div className="flex-1">
                <SongsSection />
              </div>
              {pageNumFooter(7)}
            </div>
          </div>

          {/* PAGE 8: CONNECTED PHOTO ALBUM (POLAROID SCRAPBOOK) */}
          <div className="diary-sheet overflow-hidden border border-border bg-paper">
            <div className="paper-dotted book-page-surface flex flex-col px-5 py-4 sm:px-6 sm:py-5">
              {headerStamp(dict.book.albumTitle, `${photos.length} ${dict.gallery.photosCount}`)}
              <div className="flex items-start justify-between gap-2">
                <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                  {dict.book.albumSubtitle}
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setAlbumMilestoneLink("");
                    setAlbumUploadOpen(true);
                  }}
                  onPointerDown={stopFlip}
                  onMouseDown={stopFlip}
                  className="shrink-0 min-h-[34px] px-3 text-xs"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {dict.book.albumAdd}
                </Button>
              </div>

              {photos.length === 0 ? (
                <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-amber-gold/45 bg-paper-cream/55 px-4 py-8 text-center">
                  <ImageIcon className="h-9 w-9 text-amber-gold" />
                  <p className="mt-3 max-w-xs text-xs leading-relaxed text-muted-foreground">
                    {dict.book.albumEmpty}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setAlbumUploadOpen(true)}
                    onPointerDown={stopFlip}
                    onMouseDown={stopFlip}
                    className="mt-4"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    {dict.book.albumAdd}
                  </Button>
                </div>
              ) : (
                <div className="mt-3 grid flex-1 grid-cols-2 gap-3 content-start">
                  {photos.slice(0, 6).map((photo, idx) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => setLightboxState({ list: photos, index: idx })}
                      onPointerDown={stopFlip}
                      onMouseDown={stopFlip}
                      className={cn(
                        "polaroid-card relative rounded-xl p-1.5 pb-2.5 text-left transition-transform hover:scale-[1.03] hover:rotate-0 cursor-pointer",
                        idx % 2 === 0 ? "-rotate-[1deg]" : "rotate-[1deg]"
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="washi-tape pointer-events-none absolute -top-1.5 left-1/2 h-3 w-10 -translate-x-1/2 rounded-[2px]"
                      />
                      <div className="aspect-[4/3] overflow-hidden rounded-lg bg-card">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.signedUrl}
                          alt={photo.caption || dict.gallery.noCaption}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <p className="mt-1 truncate px-0.5 font-hand text-[14px] text-foreground">
                        {photo.caption || dict.gallery.noCaption}
                      </p>
                      {((photo.reactions?.length ?? 0) > 0 ||
                        (photo.comments?.length ?? 0) > 0 ||
                        photo.author_key) && (
                        <div className="mt-0.5 flex items-center justify-between gap-1 px-0.5 text-[9.5px] text-muted-foreground">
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

              <div className="mt-2 flex justify-end">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  onPointerDown={stopFlip}
                  onMouseDown={stopFlip}
                  className="min-h-[30px] text-[11px]"
                >
                  <Link href="/gallery">{dict.book.albumOpenGallery}</Link>
                </Button>
              </div>
              {pageNumFooter(8)}
            </div>
          </div>

          {/* PAGE 9: RECENT DIARY NOTES */}
          <div className="diary-sheet overflow-hidden border border-border bg-paper">
            <div className="paper-ruled book-page-surface flex flex-col px-5 py-4 sm:px-6 sm:py-5">
              {headerStamp(dict.book.entriesPeekTitle, `${recentEntries.length} ${dict.diary.entriesCount}`)}
              <div className="flex-1 space-y-2.5">
                {recentEntries.length === 0 ? (
                  <div className="flex h-full min-h-[200px] flex-col items-center justify-center rounded-2xl border border-dashed border-amber-gold/40 bg-paper-cream/55 px-4 py-6 text-center">
                    <PenLine className="h-8 w-8 text-amber-gold" />
                    <p className="mt-3 max-w-xs text-xs leading-relaxed text-muted-foreground">
                      {dict.book.entriesPeekEmpty}
                    </p>
                    <Button
                      asChild
                      variant="soft"
                      size="sm"
                      className="mt-4"
                      onPointerDown={stopFlip}
                      onMouseDown={stopFlip}
                    >
                      <Link href="/diary">
                        <PenLine className="h-3.5 w-3.5" />
                        {dict.book.entriesOpenFull}
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <>
                    {recentEntries.slice(0, 4).map((entry) => {
                      const mood =
                        MOOD_OPTIONS.find((m) => m.key === entry.mood) ??
                        MOOD_OPTIONS[1];
                      return (
                        <Link
                          key={entry.id}
                          href="/diary"
                          onPointerDown={stopFlip}
                          onMouseDown={stopFlip}
                          className="block rounded-xl border border-border/80 bg-paper-cream/70 p-3 hover:border-amber-gold/60"
                        >
                          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                            <span>
                              {mood.emoji}{" "}
                              {lang === "id" ? mood.labelId : mood.labelEn}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-2.5 w-2.5 text-amber-gold" />
                              {formatFriendlyDate(entry.entry_date, lang)}
                            </span>
                          </div>
                          <p className="mt-1 truncate font-serif text-sm font-semibold text-foreground">
                            {entry.title}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                            {entry.body}
                          </p>
                        </Link>
                      );
                    })}
                    <div className="flex justify-end pt-1">
                      <Button
                        asChild
                        variant="soft"
                        size="sm"
                        onPointerDown={stopFlip}
                        onMouseDown={stopFlip}
                      >
                        <Link href="/diary">
                          <PenLine className="h-3.5 w-3.5" />
                          {dict.book.entriesOpenFull}
                        </Link>
                      </Button>
                    </div>
                  </>
                )}
              </div>
              {pageNumFooter(9)}
            </div>
          </div>

          {/* PAGE 10: CLOSING LOVE LETTER & HUG */}
          <div className="diary-sheet overflow-hidden border border-border bg-paper">
            <div className="paper-dotted book-page-surface flex flex-col px-5 py-4 sm:px-6 sm:py-5">
              {headerStamp(
                dict.book.tabs.closing,
                lang === "id" ? "Sampai bertemu" : "Always yours"
              )}
              <div className="relative flex flex-1 flex-col items-center justify-center rounded-2xl border border-amber-gold/35 bg-gradient-to-b from-paper-cream to-card px-5 py-8 text-center">
                <YellowHeartSvg className="mb-3 h-10 w-10" />
                <p className="font-serif text-xl font-semibold leading-snug text-foreground sm:text-2xl">
                  {dict.footer.quote}
                </p>
                <p className="mt-2 font-hand text-3xl text-muted-foreground">
                  {dict.footer.signoff}
                </p>

                <div className="relative mt-6 inline-flex flex-col items-center">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2"
                  >
                    <AnimatePresence>
                      {burstHearts.map((h) => (
                        <motion.div
                          key={h.id}
                          initial={{ opacity: 0, x: 0, y: 0, scale: 0.3 }}
                          animate={{
                            opacity: [0, 1, 0],
                            x: h.x,
                            y: h.y,
                            scale: h.scale,
                            rotate: h.rotate,
                          }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
                          className="absolute"
                        >
                          <YellowHeartSvg className="h-5 w-5" />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                  <Button
                    type="button"
                    size="lg"
                    onClick={triggerHug}
                    onPointerDown={stopFlip}
                    onMouseDown={stopFlip}
                  >
                    {dict.footer.hugButton}
                  </Button>
                </div>

                {hugSent && (
                  <p className="mt-4 max-w-xs text-xs leading-relaxed text-espresso/90">
                    {dict.footer.hugMessage}
                  </p>
                )}

                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  <Button
                    asChild
                    variant="soft"
                    size="sm"
                    onPointerDown={stopFlip}
                    onMouseDown={stopFlip}
                  >
                    <Link href="/diary">{dict.footer.diaryLink}</Link>
                  </Button>
                  <Button
                    asChild
                    variant="soft"
                    size="sm"
                    onPointerDown={stopFlip}
                    onMouseDown={stopFlip}
                  >
                    <Link href="/gallery">{dict.footer.galleryLink}</Link>
                  </Button>
                </div>
              </div>
              {pageNumFooter(10)}
            </div>
          </div>

          {/* PAGE 11: HARDCOVER BACK COVER */}
          <div
            data-density="hard"
            className="diary-sheet overflow-hidden rounded-l-2xl rounded-r-md border border-[#5d4739] bg-[linear-gradient(145deg,#3e3028_0%,#2b221d_52%,#3a2b23_100%)] text-cream-fixed shadow-[0_24px_60px_-20px_rgba(43,34,29,0.58)]"
          >
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <YellowHeartSvg className="mb-3 h-10 w-10" />
              <p className="font-serif text-xl font-semibold text-[#fff6e4]">
                {dict.common.siteShort} 💛
              </p>
              <p className="mt-1 font-hand text-2xl text-amber-gold">
                Always & Forever
              </p>
              <Button
                type="button"
                variant="soft"
                size="sm"
                onClick={() => flipTo(0)}
                onPointerDown={stopFlip}
                onMouseDown={stopFlip}
                className="mt-6"
              >
                <BookOpen className="h-3.5 w-3.5" />
                {dict.book.closeBook}
              </Button>
            </div>
          </div>
        </div>
        </div>

        {/* Subtle scroll-down hint when active book page overflows vertically */}
        {pageCanScroll && pageIdx > 0 && pageIdx < totalPages - 1 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-border/80 bg-paper/92 px-3 py-1 text-[10.5px] font-medium text-muted-foreground shadow-sm backdrop-blur-xs"
          >
            <ChevronDown className="h-3 w-3 text-primary animate-bounce" />
            <span>{lang === "id" ? "Gulir ke bawah" : lang === "tl" ? "Mag-scroll pababa" : "Scroll down"}</span>
          </div>
        )}
      </div>

      {/* Bottom Page-Turner Controls */}
      <div className="mt-2 flex shrink-0 items-center justify-between gap-2 rounded-2xl border border-border bg-paper/92 px-3 py-1.5 soft-shadow-sm sm:px-5">
        <Button
          type="button"
          variant="soft"
          size="sm"
          onClick={flipPrev}
          disabled={pageIdx <= 0}
          className="min-h-[38px] px-3 sm:px-4"
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">{dict.book.prevPage}</span>
        </Button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => flipTo(0)}
            className="min-h-[36px] rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-card hover:text-foreground cursor-pointer"
          >
            {pageLabelText}
            {totalPages > 0 && pageIdx > 0 && pageIdx < totalPages - 1
              ? ` · ${dict.book.closeBook}`
              : ""}
          </button>
          <button
            type="button"
            onClick={togglePageSound}
            aria-label={soundMuted ? "Unmute page flip sound" : "Mute page flip sound"}
            title={soundMuted ? "Page sound off" : "Page sound on"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground cursor-pointer"
          >
            {soundMuted ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-amber-gold" />
            )}
          </button>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={flipNext}
          disabled={pageIdx >= totalPages - 1}
          className="min-h-[38px] px-3 sm:px-4"
        >
          <span className="hidden sm:inline">{dict.book.nextPage}</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Album photo upload dialog with optional milestone connection */}
      <Dialog open={albumUploadOpen} onOpenChange={setAlbumUploadOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{dict.book.albumTitle}</DialogTitle>
            <DialogDescription>{dict.book.albumSubtitle}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="album-milestone">{dict.book.albumLinkLabel}</Label>
            <select
              id="album-milestone"
              value={albumMilestoneLink}
              onChange={(e) =>
                setAlbumMilestoneLink(e.target.value as MilestoneKey | "")
              }
              className="flex min-h-[44px] w-full rounded-2xl border border-input bg-paper px-4 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">{dict.gallery.milestoneNone}</option>
              {dict.timeline.milestones.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label} — {m.title}
                </option>
              ))}
            </select>
          </div>
          <PhotoUploader
            milestoneKey={albumMilestoneLink || null}
            compact
            onUploaded={(newPhotos) => {
              setPhotos((prev) => [...newPhotos, ...prev]);
              setAlbumUploadOpen(false);
              router.refresh();
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Milestone photo upload dialog */}
      <Dialog
        open={uploadMilestone !== null}
        onOpenChange={(open) => !open && setUploadMilestone(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{activeMilestoneMeta?.title}</DialogTitle>
            <DialogDescription>{dict.gallery.uploadDesc}</DialogDescription>
          </DialogHeader>
          {uploadMilestone && (
            <PhotoUploader
              milestoneKey={uploadMilestone}
              compact
              onUploaded={(newPhotos) => {
                setPhotos((prev) => [...newPhotos, ...prev]);
                setUploadMilestone(null);
                router.refresh();
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Comfort note editor dialog */}
      <Dialog
        open={editingComfort !== null}
        onOpenChange={(open) => !open && setEditingComfort(null)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{dict.comfort.editTitle}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveComfort} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="c-tid">{dict.comfort.titleLabel}</Label>
              <Input
                id="c-tid"
                value={comfortDraft.title_id}
                onChange={(e) =>
                  setComfortDraft((p) => ({ ...p, title_id: e.target.value }))
                }
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-bid">{dict.comfort.bodyLabel}</Label>
              <Textarea
                id="c-bid"
                value={comfortDraft.body_id}
                onChange={(e) =>
                  setComfortDraft((p) => ({ ...p, body_id: e.target.value }))
                }
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-ten">{dict.comfort.titleEnLabel}</Label>
              <Input
                id="c-ten"
                value={comfortDraft.title_en}
                onChange={(e) =>
                  setComfortDraft((p) => ({ ...p, title_en: e.target.value }))
                }
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-ben">{dict.comfort.bodyEnLabel}</Label>
              <Textarea
                id="c-ben"
                value={comfortDraft.body_en}
                onChange={(e) =>
                  setComfortDraft((p) => ({ ...p, body_en: e.target.value }))
                }
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingComfort(null)}
              >
                {dict.common.cancel}
              </Button>
              <Button type="submit" disabled={isSavingComfort}>
                {isSavingComfort && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {isSavingComfort ? dict.common.saving : dict.common.save}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PhotoLightbox
        photos={lightboxState?.list ?? []}
        activeIndex={lightboxState?.index ?? null}
        onClose={() => setLightboxState(null)}
        onNavigate={(nextIndex) =>
          setLightboxState((prev) =>
            prev ? { ...prev, index: nextIndex } : null
          )
        }
        onUpdateEngagement={(photoId, next) => {
          const patch = (list: SignedPhoto[]) =>
            list.map((p) =>
              p.id === photoId
                ? {
                    ...p,
                    reactions: next.reactions ?? p.reactions ?? [],
                    comments: next.comments ?? p.comments ?? [],
                  }
                : p
            );
          setPhotos((prev) => patch(prev));
          setLightboxState((prev) =>
            prev ? { ...prev, list: patch(prev.list) } : null
          );
        }}
      />
      {delightOpen && (
        <DelightShelfDialog open={delightOpen} onOpenChange={setDelightOpen} />
      )}
    </div>
  );
}
