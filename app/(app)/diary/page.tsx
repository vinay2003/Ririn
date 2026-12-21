import { createClient } from "@/lib/supabase/server";
import { attachEntryEngagement } from "@/lib/actions/diary";
import { attachPhotoEngagement, signPhotoRows } from "@/lib/actions/photos";
import type { DiaryEntryWithPhotos, SignedPhoto } from "@/lib/types";
import { DiaryView } from "@/components/diary/diary-view";

export default async function DiaryPage() {
  const supabase = await createClient();
  let entriesWithPhotos: DiaryEntryWithPhotos[] = [];

  try {
    const [{ data: entries }, { data: photos }] = await Promise.all([
      supabase
        .from("diary_entries")
        .select("*")
        .order("entry_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("photos")
        .select("*")
        .not("entry_id", "is", null)
        .order("created_at", { ascending: false }),
    ]);

    const signedPhotos: SignedPhoto[] =
      photos && photos.length > 0
        ? await attachPhotoEngagement(await signPhotoRows(photos))
        : [];

    const byEntry = new Map<string, SignedPhoto[]>();
    for (const p of signedPhotos) {
      if (!p.entry_id) continue;
      const list = byEntry.get(p.entry_id) ?? [];
      list.push(p);
      byEntry.set(p.entry_id, list);
    }

    const rawEntries: DiaryEntryWithPhotos[] = (entries ?? []).map((entry) => ({
      ...entry,
      photos: byEntry.get(entry.id) ?? [],
    }));
    entriesWithPhotos = await attachEntryEngagement(rawEntries);
  } catch {
    entriesWithPhotos = [];
  }

  return <DiaryView initialEntries={entriesWithPhotos} />;
}
