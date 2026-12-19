import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { signSongRows } from "@/lib/actions/songs";
import { getSignedAvatars } from "@/lib/avatars";
import { resolvePersonFromEmail } from "@/lib/author";
import type { SignedSong } from "@/lib/types";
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

  let initialSongs: SignedSong[] = [];
  let entryCount = 0;
  let photoCount = 0;
  let entryDates: string[] = [];

  try {
    const [{ data: songRows }, { data: entries }, { count: photosTotal }] =
      await Promise.all([
        supabase
          .from("songs")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("diary_entries")
          .select("entry_date")
          .order("entry_date", { ascending: false }),
        supabase.from("photos").select("id", { count: "exact", head: true }),
      ]);

    if (songRows && songRows.length > 0) {
      initialSongs = await signSongRows(songRows);
    }
    if (entries) {
      entryCount = entries.length;
      entryDates = entries.map((e) => e.entry_date);
    }
    if (typeof photosTotal === "number") {
      photoCount = photosTotal;
    }
  } catch {
    // Graceful empty defaults if query fails
  }

  const avatars = await getSignedAvatars();
  const currentPerson = resolvePersonFromEmail(user.email);

  return (
    <AvatarProvider avatars={avatars}>
      <MusicProvider initialSongs={initialSongs}>
        <LocationSyncAgent defaultPerson={currentPerson} />
        <FloatingParticles />
        <AppShell
          entryCount={entryCount}
          photoCount={photoCount}
          entryDates={entryDates}
          currentPerson={currentPerson}
        >
          {children}
        </AppShell>
        <MiniMusicBar />
      </MusicProvider>
    </AvatarProvider>
  );
}
