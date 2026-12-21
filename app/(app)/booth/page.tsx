import { createClient } from "@/lib/supabase/server";
import { listBoothSessionsAction } from "@/lib/actions/booth";
import { signPhotoRows } from "@/lib/actions/photos";
import type { SignedPhoto } from "@/lib/types";
import { PhotoBoothView } from "@/components/booth/photo-booth-view";

export default async function BoothPage() {
  const supabase = await createClient();
  const [sessionsRes, photosRes] = await Promise.all([
    listBoothSessionsAction(),
    supabase
      .from("photos")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(24),
  ]);

  let galleryPhotos: SignedPhoto[] = [];
  if (photosRes.data && photosRes.data.length > 0) {
    galleryPhotos = await signPhotoRows(photosRes.data);
  }

  return (
    <PhotoBoothView
      initialSharedSessions={sessionsRes.data ?? []}
      galleryPhotos={galleryPhotos}
    />
  );
}
