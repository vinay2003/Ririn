import { createClient } from "@/lib/supabase/server";
import type { GameHistoryRow, GamePromptRow } from "@/lib/types";
import { TruthOrDareView } from "@/components/game/truth-or-dare-view";

export default async function PlayPage() {
  const supabase = await createClient();
  let customPrompts: GamePromptRow[] = [];
  let history: GameHistoryRow[] = [];

  try {
    const [{ data: prompts }, { data: rounds }] = await Promise.all([
      supabase
        .from("game_prompts")
        .select("id, kind, level, text_id, text_en, author_key, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("game_history")
        .select("id, kind, level, prompt_text, player_key, outcome, note, created_at")
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    customPrompts = (prompts ?? []) as GamePromptRow[];
    history = (rounds ?? []) as GameHistoryRow[];
  } catch {
    customPrompts = [];
    history = [];
  }

  return (
    <TruthOrDareView
      initialCustomPrompts={customPrompts}
      initialHistory={history}
    />
  );
}
