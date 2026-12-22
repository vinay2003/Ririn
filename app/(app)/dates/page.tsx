import { listDatesDataAction } from "@/lib/actions/dates";
import { DatesView } from "@/components/dates/dates-view";

export default async function DatesPage() {
  const res = await listDatesDataAction();
  const payload = res.data ?? {
    currentPerson: "vinay" as const,
    voiceNotes: [],
    watchlist: [],
    countdowns: [],
    checkins: {
      vinay: { person_key: "vinay" as const, mood_key: "happy" as const, note: "", updated_at: "" },
      ririn: { person_key: "ririn" as const, mood_key: "calm" as const, note: "", updated_at: "" },
    },
  };

  return <DatesView initialData={payload} />;
}
