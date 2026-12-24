import { createClient } from "@/lib/supabase/server";
import type { GameHistoryRow } from "@/lib/types";
import { CoupleProfileView } from "@/components/game/hub/couple-profile-view";

export default async function CoupleProfilePage() {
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

  return <CoupleProfileView rows={rows} />;
}
