import { createClient } from "@/lib/supabase/server";
import { signPhotoRows } from "@/lib/actions/photos";
import type { SignedPhoto } from "@/lib/types";
import { GalleryView } from "@/components/gallery/gallery-view";

export default async function GalleryPage() {
  const supabase = await createClient();
  let signedPhotos: SignedPhoto[] = [];

  try {
    const { data: rows } = await supabase
      .from("photos")
      .select("*")
      .order("taken_on", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (rows && rows.length > 0) {
      signedPhotos = await signPhotoRows(rows);
    }
  } catch {
    signedPhotos = [];
  }

  return <GalleryView initialPhotos={signedPhotos} />;
}
