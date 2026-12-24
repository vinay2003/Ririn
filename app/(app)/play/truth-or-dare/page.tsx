import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getServerLanguage } from "@/lib/i18n/server";
import type { GameHistoryRow, GamePromptRow } from "@/lib/types";
import { TruthOrDareView } from "@/components/game/truth-or-dare-view";

export default async function TruthOrDarePage() {
  const supabase = await createClient();
  const lang = await getServerLanguage();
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
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="mx-auto flex w-full max-w-4xl shrink-0 items-center px-3 pt-2 sm:px-4">
        <Link
          href="/play"
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:border-amber-gold/60 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {lang === "id" ? "Hub Game" : "Games Hub"}
        </Link>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <TruthOrDareView
          initialCustomPrompts={customPrompts}
          initialHistory={history}
        />
      </div>
    </div>
  );
}
