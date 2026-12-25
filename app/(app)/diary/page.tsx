import { createClient } from "@/lib/supabase/server";
import { attachEntryEngagement } from "@/lib/actions/diary";
import { attachPhotoEngagement, signPhotoRows } from "@/lib/actions/photos";
import type { DiaryEntryWithPhotos, SignedPhoto } from "@/lib/types";
import { DiaryView } from "@/components/diary/diary-view";

const INITIAL_PAGE_SIZE = 30;

export default async function DiaryPage() {
  const supabase = await createClient();
  let entriesWithPhotos: DiaryEntryWithPhotos[] = [];
  let totalCount = 0;

  try {
    const { data: entries, count } = await supabase
      .from("diary_entries")
      .select("*", { count: "exact" })
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(0, INITIAL_PAGE_SIZE - 1);

    totalCount = count ?? (entries?.length ?? 0);

    if (entries && entries.length > 0) {
      const entryIds = entries.map((e) => e.id);
      const { data: photos } = await supabase
        .from("photos")
        .select("*")
        .in("entry_id", entryIds)
        .order("created_at", { ascending: false });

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

      const rawEntries: DiaryEntryWithPhotos[] = entries.map((entry) => ({
        ...entry,
        photos: byEntry.get(entry.id) ?? [],
      }));
      entriesWithPhotos = await attachEntryEngagement(rawEntries);
    }
  } catch {
    entriesWithPhotos = [];
    totalCount = 0;
  }

  return <DiaryView initialEntries={entriesWithPhotos} initialTotalCount={totalCount} />;
}
