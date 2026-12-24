import { listJourneyDataAction } from "@/lib/actions/journey";
import { listMeetupDataAction } from "@/lib/actions/meetup";
import { JourneyView } from "@/components/journey/journey-view";

export default async function JourneyPage() {
  const [res, meetup] = await Promise.all([
    listJourneyDataAction(),
    listMeetupDataAction(),
  ]);
  const payload = res.data ?? {
    currentPerson: "vinay" as const,
    moments: [],
    reminders: [],
  };
  return (
    <JourneyView
      initialData={payload}
      initialMeetupSteps={meetup.steps}
      initialSavingsGoals={meetup.goals}
    />
  );
}
