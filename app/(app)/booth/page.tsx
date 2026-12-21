import { listBoothSessionsAction } from "@/lib/actions/booth";
import { PhotoBoothView } from "@/components/booth/photo-booth-view";

export default async function BoothPage() {
  const res = await listBoothSessionsAction();
  return <PhotoBoothView initialSharedSessions={res.data ?? []} />;
}
