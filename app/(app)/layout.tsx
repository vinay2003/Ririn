import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { signSongRows } from "@/lib/actions/songs";
import { getSignedAvatars } from "@/lib/avatars";
import {
  COUPLE_PROFILES,
  resolveAllowedLanguage,
  resolveCoupleKeyFromEmail,
  resolvePersonFromEmail,
} from "@/lib/author";
import { getServerLanguage } from "@/lib/i18n/server";
import { LanguageProvider } from "@/lib/i18n/context";
import type {
  ActivityFeedItem,
  CalendarMemoryItem,
  SignedSong,
} from "@/lib/types";
import { FloatingParticles } from "@/components/floating-particles";
import { MusicProvider } from "@/components/music-player-context";
import { AvatarProvider } from "@/components/avatar-context";
import { LocationSyncAgent } from "@/components/location/location-sync-agent";
import { MiniMusicBar } from "@/components/mini-music-bar";
import { AppShell } from "@/components/app-shell";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const rawLang = await getServerLanguage();
  const currentPerson = resolvePersonFromEmail(user.email);
  const coupleKey = resolveCoupleKeyFromEmail(user.email);
  const coupleProfile = COUPLE_PROFILES[coupleKey];
  const lang = resolveAllowedLanguage(
    rawLang,
    coupleProfile.allowedLanguages,
    coupleProfile.defaultLanguage
  );

  let initialSongs: SignedSong[] = [];
  let entryCount = 0;
  let photoCount = 0;
  const calendarMemories: CalendarMemoryItem[] = [];
  const activityPool: ActivityFeedItem[] = [];

  try {
    const [
      { data: songRows },
      { data: entries, count: entriesTotal },
      { data: photosRows, count: photosTotal },
      { data: rxRows },
      { data: cmRows },
      { data: treatRows },
      { data: momentRows },
      { data: remRows },
    ] = await Promise.all([
      supabase
        .from("songs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(80),
      supabase
        .from("diary_entries")
        .select("id, title, mood, entry_date, author_key, created_at", { count: "exact" })
        .order("entry_date", { ascending: false })
        .limit(100),
      supabase
        .from("photos")
        .select("id, caption, taken_on, author_key, created_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .limit(120),
      supabase
        .from("photo_reactions")
        .select("id, emoji, author_key, created_at")
        .order("created_at", { ascending: false })
        .limit(8),
      supabase
        .from("photo_comments")
        .select("id, body, author_key, created_at")
        .order("created_at", { ascending: false })
        .limit(8),
      supabase
        .from("treat_orders")
        .select("id, from_person, to_person, item_title, status, is_mystery, order_date, created_at")
        .order("order_date", { ascending: false })
        .limit(40),
      supabase
        .from("life_moments")
        .select("id, title, emoji, moment_date, author_key, created_at")
        .order("moment_date", { ascending: false })
        .limit(40),
      supabase
        .from("couple_reminders")
        .select("id, title, emoji, remind_date, is_done, author_key, created_at")
        .eq("is_done", false)
        .order("remind_date", { ascending: true })
        .limit(30),
    ]);

    if (songRows && songRows.length > 0) {
      initialSongs = await signSongRows(songRows);
    }
    if (entries) {
      entryCount = entriesTotal ?? entries.length;
      for (const e of entries) {
        calendarMemories.push({
          id: e.id,
          type: "entry",
          date: e.entry_date,
          title: e.title,
          mood: e.mood,
          author_key: e.author_key ?? null,
          created_at: e.created_at,
        });
        if (e.author_key) {
          activityPool.push({
            id: `entry-${e.id}`,
            kind: "entry",
            author_key: e.author_key,
            summary:
              lang === "id"
                ? `menulis "${e.title}"`
                : `wrote "${e.title}"`,
            created_at: e.created_at,
            href: "/diary",
          });
        }
      }
    }
    if (photosRows) {
      photoCount = photosTotal ?? photosRows.length;
      for (const p of photosRows) {
        const photoDate = p.taken_on ?? (p.created_at ?? "").slice(0, 10);
        calendarMemories.push({
          id: p.id,
          type: "photo",
          date: photoDate,
          title: p.caption ?? "",
          author_key: p.author_key ?? null,
          created_at: p.created_at,
        });
        if (p.author_key) {
          activityPool.push({
            id: `photo-${p.id}`,
            kind: "photo",
            author_key: p.author_key,
            summary:
              lang === "id" ? "mengunggah foto" : "added a photo",
            created_at: p.created_at,
            href: "/gallery",
          });
        }
      }
    }
    if (rxRows) {
      for (const r of rxRows) {
        activityPool.push({
          id: `rx-${r.id}`,
          kind: "reaction",
          author_key: r.author_key,
          summary:
            lang === "id"
              ? `bereaksi ${r.emoji} di foto`
              : `reacted ${r.emoji} on a photo`,
          created_at: r.created_at,
          href: "/gallery",
        });
      }
    }
    if (cmRows) {
      for (const c of cmRows) {
        activityPool.push({
          id: `cm-${c.id}`,
          kind: "comment",
          author_key: c.author_key,
          summary:
            lang === "id"
              ? `berkomentar: "${c.body.slice(0, 28)}"`
              : `commented: "${c.body.slice(0, 28)}"`,
          created_at: c.created_at,
          href: "/gallery",
        });
      }
    }
    if (treatRows) {
      for (const t of treatRows) {
        const revealed =
          t.status === "delivered" ||
          t.status === "loved" ||
          !t.is_mystery ||
          t.from_person === currentPerson;
        const safeLabel = revealed
          ? t.item_title
          : lang === "id"
          ? "Kejutan rahasia 🎁"
          : "Mystery surprise 🎁";
        calendarMemories.push({
          id: t.id,
          type: "treat",
          date: t.order_date,
          title: safeLabel,
          author_key: t.from_person,
          created_at: t.created_at,
        });
        activityPool.push({
          id: `treat-${t.id}`,
          kind: "treat",
          author_key: t.from_person,
          summary:
            lang === "id"
              ? `mencatat "${safeLabel.slice(0, 26)}"`
              : `sent "${safeLabel.slice(0, 26)}"`,
          created_at: t.created_at,
          href: "/treats",
        });
      }
    }
    if (momentRows) {
      for (const m of momentRows) {
        calendarMemories.push({
          id: `m-${m.id}`,
          type: "entry",
          date: m.moment_date,
          title: `${m.emoji} ${m.title}`,
          author_key: m.author_key,
          created_at: m.created_at,
        });
      }
    }
    if (remRows) {
      for (const r of remRows) {
        calendarMemories.push({
          id: `r-${r.id}`,
          type: "treat",
          date: r.remind_date,
          title: `${r.emoji} ${r.title}`,
          author_key: r.author_key,
          created_at: r.created_at,
        });
      }
    }
  } catch {
    // Graceful empty defaults if query fails
  }

  activityPool.sort((a, b) => b.created_at.localeCompare(a.created_at));
  const recentActivity = activityPool.slice(0, 6);

  const avatars = await getSignedAvatars(coupleKey);

  return (
    <LanguageProvider
      initialLang={lang}
      allowedLanguages={coupleProfile.allowedLanguages}
    >
      <AvatarProvider avatars={avatars} currentPerson={currentPerson} coupleKey={coupleKey}>
        <MusicProvider initialSongs={initialSongs}>
          <LocationSyncAgent defaultPerson={currentPerson} />
          <FloatingParticles />
          <AppShell
            entryCount={entryCount}
            photoCount={photoCount}
            calendarMemories={calendarMemories}
            recentActivity={recentActivity}
            currentPerson={currentPerson}
          >
            {children}
          </AppShell>
          <MiniMusicBar />
        </MusicProvider>
      </AvatarProvider>
    </LanguageProvider>
  );
}
