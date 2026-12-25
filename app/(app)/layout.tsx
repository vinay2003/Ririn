import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCachedUser } from "@/lib/supabase/auth-cache";
import { signSongRows } from "@/lib/actions/songs";
import { getSignedAvatars } from "@/lib/avatars";
import {
  COUPLE_PROFILES,
  resolveAllowedLanguage,
  resolveCoupleKeyFromEmail,
  resolvePersonFromEmail,
} from "@/lib/author";
import { getServerLanguage } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n";
import { LanguageProvider } from "@/lib/i18n/context";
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

  const user = await getCachedUser();
  if (!user) {
    redirect("/login");
  }

  const supabase = await createClient();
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

  try {
    // Only 3 lightweight queries on every route navigation (Calendar & Activity loads lazily on demand)
    const [
      { data: songRows },
      { count: entriesTotal },
      { count: photosTotal },
    ] = await Promise.all([
      supabase
        .from("songs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(80),
      supabase.from("diary_entries").select("id", { count: "exact", head: true }),
      supabase.from("photos").select("id", { count: "exact", head: true }),
    ]);

    if (songRows && songRows.length > 0) {
      initialSongs = await signSongRows(songRows);
    }
    entryCount = entriesTotal ?? 0;
    photoCount = photosTotal ?? 0;
  } catch {
    // Graceful empty defaults if query fails
  }

  const avatars = await getSignedAvatars(coupleKey);

  return (
    <LanguageProvider
      initialLang={lang}
      initialDict={getDictionary(lang)}
      allowedLanguages={coupleProfile.allowedLanguages}
    >
      <AvatarProvider avatars={avatars} currentPerson={currentPerson} coupleKey={coupleKey}>
        <MusicProvider initialSongs={initialSongs}>
          <LocationSyncAgent defaultPerson={currentPerson} />
          <FloatingParticles />
          <AppShell
            entryCount={entryCount}
            photoCount={photoCount}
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
