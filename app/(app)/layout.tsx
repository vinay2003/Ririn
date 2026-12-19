import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { signSongRows } from "@/lib/actions/songs";
import { getSignedAvatars } from "@/lib/avatars";
import { resolvePersonFromEmail } from "@/lib/author";
import { getServerLanguage } from "@/lib/i18n/server";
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

  const lang = await getServerLanguage();

  let initialSongs: SignedSong[] = [];
  let entryCount = 0;
  let photoCount = 0;
  const calendarMemories: CalendarMemoryItem[] = [];
  const activityPool: ActivityFeedItem[] = [];

  try {
    const [
      { data: songRows },
      { data: entries },
      { data: photosRows },
      { data: rxRows },
      { data: cmRows },
    ] = await Promise.all([
      supabase
        .from("songs")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("diary_entries")
        .select("id, title, mood, entry_date, author_key, created_at")
        .order("entry_date", { ascending: false }),
      supabase
        .from("photos")
        .select("id, caption, taken_on, author_key, created_at")
        .order("created_at", { ascending: false }),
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
    ]);

    if (songRows && songRows.length > 0) {
      initialSongs = await signSongRows(songRows);
    }
    if (entries) {
      entryCount = entries.length;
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
      photoCount = photosRows.length;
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
  } catch {
    // Graceful empty defaults if query fails
  }

  activityPool.sort((a, b) => b.created_at.localeCompare(a.created_at));
  const recentActivity = activityPool.slice(0, 6);

  const avatars = await getSignedAvatars();
  const currentPerson = resolvePersonFromEmail(user.email);

  return (
    <AvatarProvider avatars={avatars} currentPerson={currentPerson}>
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
  );
}
