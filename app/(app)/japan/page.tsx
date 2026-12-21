import { listDreamItemsAction } from "@/lib/actions/japan";
import { JapanDreamView } from "@/components/japan/japan-dream-view";

export default async function JapanPage() {
  const res = await listDreamItemsAction();
  return <JapanDreamView initialItems={res.data ?? []} />;
}
