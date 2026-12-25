"use client";

import React, { useEffect, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookHeart,
  BookOpen,
  BookOpenText,
  CalendarHeart,
  Camera,
  Check,
  Gamepad2,
  Gift,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Music,
  Pause,
  Plane,
  Play,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/context";
import { useTheme, THEME_PALETTES } from "@/components/theme-context";
import { useMusicPlayer } from "@/components/music-player-context";
import { useAvatars, useCoupleProfile } from "@/components/avatar-context";
import { StickerEmojiProvider, useStickers } from "@/components/sticker-context";
import { LanguageSwitcher } from "@/components/language-switcher";
import { OfflineBanner } from "@/components/offline-banner";
import { AnniversaryMiniBadge } from "@/components/anniversary-mini-badge";

// Lazy-load heavy modals & calendar so shared bundle on every route stays lean
const SettingsModal = dynamic(
  () => import("@/components/settings-modal").then((m) => m.SettingsModal),
  { ssr: false }
);
const GlobalSearchDialog = dynamic(
  () => import("@/components/global-search-dialog").then((m) => m.GlobalSearchDialog),
  { ssr: false }
);
const ThemeCreatorModal = dynamic(
  () => import("@/components/theme-creator-modal").then((m) => m.ThemeCreatorModal),
  { ssr: false }
);
const MeaningfulCalendar = dynamic(
  () => import("@/components/meaningful-calendar").then((m) => m.MeaningfulCalendar),
  { ssr: false }
);
import {
  MagicHeaderPulseButton,
  MagicPulseProvider,
  MagicSidebarWidget,
} from "@/components/magic-pulse-provider";
import type { ActivityFeedItem, CalendarMemoryItem } from "@/lib/types";
import { logoutAction } from "@/lib/actions/auth";
import { getCalendarActivityAction } from "@/lib/actions/calendar";
import { YellowHeartSvg } from "@/components/illustrations";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: React.ReactNode;
  entryCount: number;
  photoCount: number;
  calendarMemories?: CalendarMemoryItem[];
  recentActivity?: ActivityFeedItem[];
  currentPerson?: "vinay" | "ririn";
}

function SidebarStickerLauncher({ onBeforeOpen }: { onBeforeOpen?: () => void }) {
  const { lang } = useLanguage();
  const { stickers, openMaker } = useStickers();
  return (
    <button
      type="button"
      onClick={() => {
        onBeforeOpen?.();
        openMaker("photo");
      }}
      className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/80 bg-paper/70 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-amber-gold/60 hover:text-foreground cursor-pointer"
    >
      <span className="inline-flex items-center gap-2 truncate">
        <Sparkles className="h-3.5 w-3.5 text-amber-gold" />
        <span>
          {lang === "id"
            ? "Stiker & Emoji Kita"
            : lang === "tl"
            ? "Mga Sticker at Emoji"
            : "Stickers & Emojis"}
        </span>
      </span>
      <span className="rounded-full bg-amber-gold/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-gold tabular-nums">
        {stickers.length}
      </span>
    </button>
  );
}

export function AppShell({
  children,
  entryCount,
  photoCount,
  calendarMemories: initialCalendarMemories = [],
  recentActivity: initialRecentActivity = [],
  currentPerson = "vinay",
}: AppShellProps) {
  const pathname = usePathname();
  const { lang, dict } = useLanguage();
  const { mode, palette, customThemes, activeThemeName, toggleMode, setPalette } =
    useTheme();
  const { activeTrack, isPlaying, songs, togglePlayPause } = useMusicPlayer();
  const avatars = useAvatars();
  const coupleProfile = useCoupleProfile();
  const selfName =
    currentPerson === "ririn" ? coupleProfile.wifeName : coupleProfile.husbandName;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [themeCreatorOpen, setThemeCreatorOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarMemories, setCalendarMemories] = useState<CalendarMemoryItem[]>(
    initialCalendarMemories
  );
  const [recentActivity, setRecentActivity] = useState<ActivityFeedItem[]>(
    initialRecentActivity
  );
  const [calendarLoaded, setCalendarLoaded] = useState(
    initialCalendarMemories.length > 0 || initialRecentActivity.length > 0
  );
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [isLoggingOut, startLogout] = useTransition();

  const handleToggleCalendar = () => {
    const next = !calendarOpen;
    setCalendarOpen(next);
    if (next && !calendarLoaded && !calendarLoading) {
      setCalendarLoading(true);
      void getCalendarActivityAction()
        .then((res) => {
          setCalendarMemories(res.calendarMemories);
          setRecentActivity(res.recentActivity);
          setCalendarLoaded(true);
        })
        .finally(() => setCalendarLoading(false));
    }
  };

  // Cmd+K / Ctrl+K global memory search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const moreRoutes = ["/gallery", "/booth", "/play", "/japan", "/journey", "/location"];
  const isMoreActive = moreRoutes.some((r) => pathname.startsWith(r));

  const dailyNav = [
    { href: "/", label: dict.nav.home, icon: BookOpen, badge: "10" },
    { href: "/diary", label: dict.nav.diary, icon: BookHeart, badge: String(entryCount) },
    { href: "/gallery", label: dict.nav.gallery, icon: ImageIcon, badge: String(photoCount) },
    { href: "/treats", label: dict.nav.treats, icon: Gift, badge: "🎁" },
    { href: "/dates", label: dict.nav.dates, icon: CalendarHeart, badge: "🎙️" },
  ];

  const worldNav = [
    { href: "/booth", label: dict.nav.booth, icon: Camera, badge: "CAM" },
    { href: "/play", label: dict.nav.play, icon: Gamepad2, badge: "24+" },
    { href: "/japan", label: dict.nav.japan, icon: Plane, badge: "🇯🇵" },
    { href: "/journey", label: dict.nav.journey, icon: BookOpenText, badge: "🔔" },
    { href: "/location", label: dict.nav.location, icon: MapPin, badge: "GPS" },
  ];

  const handleLogout = () => {
    startLogout(async () => {
      await logoutAction();
    });
  };

  const trackLabel =
    activeTrack && activeTrack !== "piano"
      ? activeTrack.title
      : dict.songs.pianoTitle;

  const SidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col justify-between gap-3 p-3.5">
      <div className="space-y-3.5">
        {/* Journal identity */}
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-2xl px-2 py-1.5 transition-colors hover:bg-paper/60"
        >
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-gold/75 bg-ink-fixed shadow-sm">
            {(currentPerson === "ririn" ? avatars.ririn : avatars.vinay) ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={
                  currentPerson === "ririn" ? avatars.ririn : avatars.vinay
                }
                alt={selfName}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <YellowHeartSvg className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate font-serif text-base font-semibold leading-tight text-foreground">
              {coupleProfile.hobbyEmoji
                ? `${coupleProfile.shortTitle} ${coupleProfile.hobbyEmoji}`
                : coupleProfile.shortTitle}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {currentPerson === "ririn"
                ? lang === "id"
                  ? `Halo, ${selfName} ${coupleProfile.hobbyEmoji ?? "💛"}`
                  : `Hi, ${selfName} ${coupleProfile.hobbyEmoji ?? "💛"}`
                : lang === "id"
                ? `Halo, ${selfName} ${coupleProfile.hobbyEmoji ?? "🤍"}`
                : `Hi, ${selfName} ${coupleProfile.hobbyEmoji ?? "🤍"}`}
            </p>
            {coupleProfile.hobby && (
              <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-gold/40 bg-amber-gold/15 px-2 py-0.5 text-[9.5px] font-semibold text-foreground">
                {coupleProfile.hobbyEmoji} {coupleProfile.hobby} Duo
              </span>
            )}
          </div>
        </Link>

        {/* Live Anniversary & Next Milestone Countdown Pill */}
        <AnniversaryMiniBadge />

        {/* Quick Memory Search (Ctrl+K / Cmd+K) & Sticker Studio */}
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              setSearchOpen(true);
            }}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/80 bg-paper/70 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-amber-gold/60 hover:text-foreground cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 text-amber-gold" />
              <span>
                {lang === "id"
                  ? "Cari kenangan..."
                  : lang === "tl"
                  ? "Maghanap ng alaala..."
                  : "Search memories..."}
              </span>
            </span>
            <kbd className="hidden rounded border border-border bg-card px-1.5 py-0.5 text-[9px] font-semibold lg:inline">
              ⌘K
            </kbd>
          </button>
          <SidebarStickerLauncher onBeforeOpen={onNavigate} />
        </div>

        {/* Quick Access tiles (mobile drawer fast jump to GPS, Gallery, Play) */}
        <div className="grid grid-cols-3 gap-1.5 lg:hidden">
          {[
            { href: "/location", label: "GPS", icon: MapPin },
            { href: "/gallery", label: dict.nav.gallery, icon: ImageIcon },
            { href: "/play", label: dict.nav.play, icon: Gamepad2 },
          ].map((q) => {
            const QIcon = q.icon;
            const active = pathname.startsWith(q.href);
            return (
              <Link
                key={q.href}
                href={q.href}
                onClick={onNavigate}
                className={cn(
                  "flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 text-[10px] font-semibold transition-colors",
                  active
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border/80 bg-paper/75 text-foreground hover:border-primary/50"
                )}
              >
                <QIcon className="h-4 w-4 text-primary" />
                <span className="max-w-full truncate">{q.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Grouped Journal Navigation */}
        <nav aria-label="Journal navigation" className="space-y-3">
          {[
            {
              label: lang === "id" ? "Harian" : lang === "tl" ? "Araw-araw" : "Daily",
              items: dailyNav,
            },
            {
              label: lang === "id" ? "Dunia Kita" : lang === "tl" ? "Ating Mundo" : "Our World",
              items: worldNav,
            },
          ].map((group) => (
            <div key={group.label} className="space-y-0.5">
              <p className="px-3 pb-0.5 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/75">
                {group.label}
              </p>
              {group.items.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 text-[13px] font-medium transition-colors",
                      active
                        ? "border border-border/80 bg-paper text-foreground shadow-[0_1px_4px_rgba(43,34,29,0.08)]"
                        : "text-muted-foreground hover:bg-paper/55 hover:text-foreground"
                    )}
                  >
                    <span className="inline-flex items-center gap-2.5 truncate">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-amber-gold" : "text-muted-foreground"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold tabular-nums",
                        active
                          ? "bg-amber-gold/15 text-amber-gold"
                          : "bg-secondary/80 text-muted-foreground"
                      )}
                    >
                      {item.badge}
                    </span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Thinking-of-You Pulse & Virtual Goodnight Lamp */}
        <MagicSidebarWidget />

        {/* Collapsible Meaningful Calendar & Activity Feed */}
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={handleToggleCalendar}
            className="flex w-full items-center justify-between rounded-xl border border-border/80 bg-paper/65 px-3 py-1.5 text-[11px] font-semibold text-foreground/85 transition-colors hover:bg-paper cursor-pointer"
          >
            <span>
              {lang === "id"
                ? "📅 Kalender & Aktivitas"
                : lang === "tl"
                ? "📅 Kalendaryo at Aktibidad"
                : "📅 Calendar & Activity"}
            </span>
            <span className="text-muted-foreground">{calendarOpen ? "−" : "+"}</span>
          </button>
          {calendarOpen && (
            calendarLoading ? (
              <div className="rounded-2xl border border-border/80 bg-paper/65 p-4 text-center text-[11px] text-muted-foreground">
                {lang === "id" ? "Memuat kalender..." : "Loading calendar..."}
              </div>
            ) : (
              <MeaningfulCalendar
                memories={calendarMemories}
                recentActivity={recentActivity}
                onNavigate={onNavigate}
              />
            )
          )}
        </div>

        {/* Quick Music Widget */}
        <div className="rounded-2xl border border-border/90 bg-paper/75 p-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? dict.songs.pause : dict.songs.play}
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer",
                isPlaying
                  ? "bg-amber-gold text-espresso"
                  : "bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
              )}
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 ml-0.5" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-foreground">
                {trackLabel}
              </p>
              <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <Music className="h-2.5 w-2.5 text-amber-gold" />
                {songs.length > 0
                  ? `${songs.length} ${lang === "id" ? "lagu" : "songs"}`
                  : isPlaying
                  ? dict.songs.playing
                  : dict.nav.musicOff}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom utilities: Theme swatches, Light/Dark mode, ID|EN & Logout */}
      <div className="space-y-2.5 border-t border-border/75 pt-3 pb-10 lg:pb-12">
        {/* Polished Theme Studio Card: active name + Light/Dark + non-overlapping swatches + Create (+) */}
        <div className="space-y-2 rounded-xl border border-border bg-paper/80 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate pl-0.5 text-[11px] font-medium text-muted-foreground">
              {dict.theme.label}:{" "}
              <strong className="font-semibold text-foreground">
                {activeThemeName}
              </strong>
            </span>

            <button
              type="button"
              onClick={toggleMode}
              aria-label={mode === "dark" ? "Light mode" : "Dark mode"}
              title={mode === "dark" ? "Light mode" : "Dark mode"}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-border bg-card px-2 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary cursor-pointer"
            >
              {mode === "dark" ? (
                <>
                  <Sun className="h-3 w-3 text-amber-gold" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3 w-3 text-amber-gold" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>

          <div
            className="flex flex-wrap items-center gap-2 pt-0.5"
            role="group"
            aria-label="Color theme"
          >
            {THEME_PALETTES.map((t) => {
              const active = palette === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPalette(t.id)}
                  title={lang === "id" ? t.labelId : t.labelEn}
                  aria-label={lang === "id" ? t.labelId : t.labelEn}
                  aria-pressed={active}
                  className={cn(
                    "relative flex h-6 w-6 items-center justify-center rounded-full border-2 transition-transform cursor-pointer hover:scale-105",
                    active ? "border-foreground/90" : "border-transparent"
                  )}
                  style={{ backgroundColor: t.swatch }}
                >
                  {active && (
                    <Check className="h-3.5 w-3.5 stroke-[3] text-white drop-shadow-xs" />
                  )}
                </button>
              );
            })}

            {customThemes.map((ct) => {
              const active = palette === ct.id;
              return (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => setPalette(ct.id)}
                  title={ct.name}
                  aria-label={ct.name}
                  aria-pressed={active}
                  className={cn(
                    "relative flex h-6 w-6 items-center justify-center rounded-full border-2 transition-transform cursor-pointer hover:scale-105",
                    active ? "border-foreground/90" : "border-transparent"
                  )}
                  style={{ backgroundColor: ct.accent }}
                >
                  {active && (
                    <Check className="h-3.5 w-3.5 stroke-[3] text-white drop-shadow-xs" />
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                onNavigate?.();
                setThemeCreatorOpen(true);
              }}
              title={dict.theme.createBtn}
              aria-label={dict.theme.createBtn}
              className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-muted-foreground/70 bg-card text-muted-foreground transition-colors hover:border-amber-gold hover:text-amber-gold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <LanguageSwitcher variant="full" />

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              setSettingsOpen(true);
            }}
            className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-border bg-paper/80 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-paper hover:text-foreground cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
            <span className="truncate">{dict.settings.button}</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-border bg-paper/80 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-paper hover:text-foreground cursor-pointer disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="truncate">
              {isLoggingOut ? dict.nav.loggingOut : dict.nav.logout}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <StickerEmojiProvider>
    <MagicPulseProvider currentPerson={currentPerson}>
      <div className="desk-surface flex h-[100dvh] w-full overflow-hidden overscroll-none">
      {/* Desktop persistent left sidebar — fixed inside 100dvh, zero window scroll */}
      <aside data-app-chrome="sidebar" className="hidden lg:flex lg:h-[100dvh] lg:w-[248px] lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-sidebar lg:overflow-y-auto pane-scroll">
        {SidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label={dict.common.close}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
          />
          <aside className="relative z-10 flex h-[100dvh] w-[276px] max-w-[85vw] flex-col border-r border-border bg-sidebar shadow-2xl pt-safe pb-safe overflow-y-auto pane-scroll">
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label={dict.common.close}
            className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-paper cursor-pointer"
          >
              <X className="h-4 w-4" />
            </button>
            <div className="pt-2 flex-1">{SidebarContent(() => setDrawerOpen(false))}</div>
          </aside>
        </div>
      )}

      {/* Locked 100dvh Main Content Pane */}
      <div className="flex h-[100dvh] min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Uncluttered Mobile/Tablet Header (44px tap targets) */}
        <header data-app-chrome="mobile" className="shrink-0 z-30 flex items-center justify-between gap-2 border-b border-border/80 bg-sidebar/95 px-2.5 py-1.5 backdrop-blur-md pt-safe lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-foreground hover:bg-paper/70 cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link
            href="/"
            className="inline-flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-1.5"
          >
            <YellowHeartSvg className="h-5 w-5 shrink-0" />
            <span className="truncate font-serif text-base font-semibold text-foreground">
              {dict.common.siteShort}
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search memories"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border/80 bg-paper/85 text-foreground/80 cursor-pointer"
            >
              <Search className="h-4 w-4 text-primary" />
            </button>
            <MagicHeaderPulseButton />
          </div>
        </header>

        <OfflineBanner />

        <main data-app-main="1" className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {children}
        </main>

        {/* Thumb-friendly Mobile Bottom Navigation Bar */}
        <nav
          data-app-chrome="mobile"
          aria-label="Mobile navigation"
          className="shrink-0 z-30 grid grid-cols-5 border-t border-border/85 bg-sidebar/95 backdrop-blur-md pb-safe lg:hidden"
        >
          {(
            [
              { href: "/", label: dict.nav.home, icon: BookOpen },
              { href: "/diary", label: dict.nav.diary, icon: BookHeart },
              { href: "/treats", label: dict.nav.treats, icon: Gift },
              { href: "/dates", label: dict.nav.dates, icon: CalendarHeart },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold transition-colors",
                  active
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-[19px] w-[19px]" />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            className={cn(
              "relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold transition-colors cursor-pointer",
              isMoreActive
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {isMoreActive && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-[26%] h-1.5 w-1.5 rounded-full bg-primary"
              />
            )}
            <Menu className="h-[19px] w-[19px]" />
            <span>
              {lang === "id" ? "Lainnya" : lang === "tl" ? "Higit pa" : "More"}
            </span>
          </button>
        </nav>
      </div>

      {searchOpen && (
        <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      )}
      {settingsOpen && (
        <SettingsModal
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          currentPerson={currentPerson}
        />
      )}
      {themeCreatorOpen && (
        <ThemeCreatorModal
          open={themeCreatorOpen}
          onOpenChange={setThemeCreatorOpen}
        />
      )}
    </div>
    </MagicPulseProvider>
    </StickerEmojiProvider>
  );
}
