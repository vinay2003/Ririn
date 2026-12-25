import { createClient } from "@/lib/supabase/server";
import { attachPhotoEngagement, signPhotoRows } from "@/lib/actions/photos";
import type { ComfortNoteRow, DiaryEntry, PhotoRow, SignedPhoto } from "@/lib/types";
import { DiaryBookLazy } from "@/components/diary-book/diary-book-lazy";

export default async function HomePage() {
  const supabase = await createClient();

  let allPhotos: SignedPhoto[] = [];
  let comfortNotes: ComfortNoteRow[] = [];
  let recentEntries: DiaryEntry[] = [];

  try {
    // Only fetch milestone photos + latest 12 album photos (not the entire photos table!)
    const [
      { data: milestoneRows },
      { data: latestRows },
      { data: noteRows },
      { data: entryRows },
    ] = await Promise.all([
      supabase
        .from("photos")
        .select("*")
        .not("milestone_key", "is", null)
        .order("taken_on", { ascending: false, nullsFirst: false })
        .limit(24),
      supabase
        .from("photos")
        .select("*")
        .order("taken_on", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .limit(12),
      supabase.from("comfort_notes").select("*"),
      supabase
        .from("diary_entries")
        .select("*")
        .order("entry_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    const seen = new Set<string>();
    const combined: PhotoRow[] = [];
    for (const row of [...(latestRows ?? []), ...(milestoneRows ?? [])]) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      combined.push(row);
    }

    if (combined.length > 0) {
      const signed = await signPhotoRows(combined);
      allPhotos = await attachPhotoEngagement(signed);
    }
    if (noteRows) {
      comfortNotes = noteRows as ComfortNoteRow[];
    }
    if (entryRows) {
      recentEntries = entryRows;
    }
  } catch {
    // Gracefully show diary cover & dictionary fallback copy
  }

  return (
    <DiaryBookLazy
      milestonePhotos={allPhotos}
      comfortNotes={comfortNotes}
      recentEntries={recentEntries}
    />
  );
}
