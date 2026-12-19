import { createClient } from "@/lib/supabase/server";
import { attachPhotoEngagement, signPhotoRows } from "@/lib/actions/photos";
import type { ComfortNoteRow, DiaryEntry, SignedPhoto } from "@/lib/types";
import { DiaryBook } from "@/components/diary-book/diary-book";

export default async function HomePage() {
  const supabase = await createClient();

  let allPhotos: SignedPhoto[] = [];
  let comfortNotes: ComfortNoteRow[] = [];
  let recentEntries: DiaryEntry[] = [];

  try {
    const [{ data: photoRows }, { data: noteRows }, { data: entryRows }] =
      await Promise.all([
        supabase
          .from("photos")
          .select("*")
          .order("taken_on", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false }),
        supabase.from("comfort_notes").select("*"),
        supabase
          .from("diary_entries")
          .select("*")
          .order("entry_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

    if (photoRows && photoRows.length > 0) {
      const signed = await signPhotoRows(photoRows);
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
    <DiaryBook
      milestonePhotos={allPhotos}
      comfortNotes={comfortNotes}
      recentEntries={recentEntries}
    />
  );
}
