import { createClient } from "@/lib/supabase/server";
import { GamingHubView } from "@/components/game/hub/gaming-hub-view";

export default async function PlayHubPage() {
  const supabase = await createClient();
  let totalCompleted = 0;
  let vinayCompleted = 0;
  let ririnCompleted = 0;

  try {
    const [{ count: vCount }, { count: rCount }] = await Promise.all([
      supabase
        .from("game_history")
        .select("id", { count: "exact", head: true })
        .eq("outcome", "done")
        .eq("player_key", "vinay"),
      supabase
        .from("game_history")
        .select("id", { count: "exact", head: true })
        .eq("outcome", "done")
        .eq("player_key", "ririn"),
    ]);
    vinayCompleted = vCount ?? 0;
    ririnCompleted = rCount ?? 0;
    totalCompleted = vinayCompleted + ririnCompleted;
  } catch {
    totalCompleted = 0;
    vinayCompleted = 0;
    ririnCompleted = 0;
  }

  return (
    <GamingHubView
      stats={{ totalCompleted, vinayCompleted, ririnCompleted }}
    />
  );
}
