import { createClient } from "@/lib/supabase/server";
import type { GameHistoryRow } from "@/lib/types";
import { StatsDashboardView } from "@/components/game/hub/stats-dashboard-view";

export default async function PlayStatsPage() {
  const supabase = await createClient();
  let rows: GameHistoryRow[] = [];

  try {
    const { data } = await supabase
      .from("game_history")
      .select("id, kind, level, prompt_text, player_key, outcome, note, created_at")
      .order("created_at", { ascending: false })
      .limit(500);

    rows = (data ?? []) as GameHistoryRow[];
  } catch {
    rows = [];
  }

  return <StatsDashboardView rows={rows} />;
}
