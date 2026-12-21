"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { resolvePersonFromEmail } from "@/lib/author";
import type { GameHistoryRow, GamePromptRow } from "@/lib/types";

const promptSchema = z.object({
  kind: z.enum(["truth", "dare"]),
  level: z.enum(["sweet", "deep", "flirty"]),
  text_id: z.string().trim().min(3, "Please write a prompt").max(400),
  text_en: z.string().trim().max(400).default(""),
});

const historySchema = z.object({
  kind: z.enum(["truth", "dare"]),
  level: z.enum(["sweet", "deep", "flirty"]),
  prompt_text: z.string().trim().min(1).max(400),
  player_key: z.enum(["vinay", "ririn"]),
  outcome: z.enum(["done", "skipped"]),
  note: z.string().trim().max(300).default(""),
});

export async function addGamePromptAction(
  input: z.input<typeof promptSchema>
): Promise<{ data?: GamePromptRow; error?: string }> {
  const parsed = promptSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid card" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("game_prompts")
    .insert({
      kind: parsed.data.kind,
      level: parsed.data.level,
      text_id: parsed.data.text_id,
      text_en: parsed.data.text_en || parsed.data.text_id,
      author_key: authorKey,
      created_by: user.id,
    })
    .select("id, kind, level, text_id, text_en, author_key, created_at")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to save card" };
  }

  revalidatePath("/play");
  return { data: data as GamePromptRow };
}

export async function deleteGamePromptAction(
  id: string
): Promise<{ ok?: boolean; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("game_prompts")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/play");
  return { ok: true };
}

export async function recordGameRoundAction(
  input: z.input<typeof historySchema>
): Promise<{ data?: GameHistoryRow; error?: string }> {
  const parsed = historySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid round" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data, error } = await supabase
    .from("game_history")
    .insert({
      kind: parsed.data.kind,
      level: parsed.data.level,
      prompt_text: parsed.data.prompt_text,
      player_key: parsed.data.player_key,
      outcome: parsed.data.outcome,
      note: parsed.data.note,
      created_by: user.id,
    })
    .select("id, kind, level, prompt_text, player_key, outcome, note, created_at")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to record round" };
  }

  revalidatePath("/play");
  return { data: data as GameHistoryRow };
}

export async function deleteGameHistoryAction(
  id: string
): Promise<{ ok?: boolean; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("game_history")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/play");
  return { ok: true };
}

export async function getGameStateAction(): Promise<{
  customPrompts?: GamePromptRow[];
  history?: GameHistoryRow[];
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const [{ data: prompts, error: pErr }, { data: rounds, error: hErr }] =
    await Promise.all([
      supabase
        .from("game_prompts")
        .select("id, kind, level, text_id, text_en, author_key, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("game_history")
        .select(
          "id, kind, level, prompt_text, player_key, outcome, note, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

  if (pErr || hErr) {
    return { error: pErr?.message ?? hErr?.message ?? "Sync failed" };
  }

  return {
    customPrompts: (prompts ?? []) as GamePromptRow[],
    history: (rounds ?? []) as GameHistoryRow[],
  };
}
