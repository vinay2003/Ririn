import { listJourneyDataAction } from "@/lib/actions/journey";
import { JourneyView } from "@/components/journey/journey-view";

export default async function JourneyPage() {
  const res = await listJourneyDataAction();
  const payload = res.data ?? {
    currentPerson: "vinay" as const,
    moments: [],
    reminders: [],
  };
  return <JourneyView initialData={payload} />;
}
