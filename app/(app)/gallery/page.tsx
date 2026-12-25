import { createClient } from "@/lib/supabase/server";
import { attachPhotoEngagement, signPhotoRows } from "@/lib/actions/photos";
import type { SignedPhoto } from "@/lib/types";
import { GalleryView } from "@/components/gallery/gallery-view";

const INITIAL_PAGE_SIZE = 24;

export default async function GalleryPage() {
  const supabase = await createClient();
  let signedPhotos: SignedPhoto[] = [];
  let totalCount = 0;

  try {
    const { data: rows, count } = await supabase
      .from("photos")
      .select("*", { count: "exact" })
      .order("taken_on", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .range(0, INITIAL_PAGE_SIZE - 1);

    totalCount = count ?? (rows?.length ?? 0);
    if (rows && rows.length > 0) {
      const signed = await signPhotoRows(rows);
      signedPhotos = await attachPhotoEngagement(signed);
    }
  } catch {
    signedPhotos = [];
    totalCount = 0;
  }

  return <GalleryView initialPhotos={signedPhotos} initialTotalCount={totalCount} />;
}
