"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { resolvePersonFromEmail } from "@/lib/author";
import type { MeetupPhase, MeetupStepRow, SavingsCurrency, SavingsGoalRow } from "@/lib/types";

export async function listMeetupDataAction(): Promise<{
  steps: MeetupStepRow[];
  goals: SavingsGoalRow[];
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { steps: [], goals: [], error: "Unauthorized" };

  const [{ data: stepRows }, { data: goalRows }] = await Promise.all([
    supabase
      .from("meetup_steps")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(150),
    supabase
      .from("savings_goals")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(100),
  ]);

  return {
    steps: (stepRows ?? []) as MeetupStepRow[],
    goals: (goalRows ?? []).map((g) => ({
      ...(g as SavingsGoalRow),
      target_amount: Number(g.target_amount),
      saved_amount: Number(g.saved_amount),
    })),
  };
}

const stepSchema = z.object({
  phase: z.enum(["prep", "travel", "first_day", "dream"]).default("prep"),
  title: z.string().trim().min(1).max(140),
  note: z.string().trim().max(400).default(""),
  emoji: z.string().trim().max(16).default("💛"),
  target_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

export async function addMeetupStepAction(
  input: z.input<typeof stepSchema>
): Promise<{ data?: MeetupStepRow; error?: string }> {
  const parsed = stepSchema.safeParse(input);
  if (!parsed.success) return { error: "Please enter a step title." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("meetup_steps")
    .insert({
      phase: parsed.data.phase as MeetupPhase,
      title: parsed.data.title,
      note: parsed.data.note,
      emoji: parsed.data.emoji || "💛",
      target_date: parsed.data.target_date ?? null,
      author_key: authorKey,
      created_by: user.id,
      sort_order: 99,
    })
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not add step" };
  revalidatePath("/journey");
  return { data: data as MeetupStepRow };
}

export async function toggleMeetupStepAction(
  id: string,
  nextDone: boolean
): Promise<{ data?: MeetupStepRow; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data, error } = await supabase
    .from("meetup_steps")
    .update({ is_done: nextDone })
    .eq("id", validId.data)
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not update step" };
  revalidatePath("/journey");
  return { data: data as MeetupStepRow };
}

export async function deleteMeetupStepAction(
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
    .from("meetup_steps")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/journey");
  return { ok: true };
}

const goalSchema = z.object({
  title: z.string().trim().min(1).max(120),
  emoji: z.string().trim().max(16).default("🫙"),
  currency: z.enum(["INR", "IDR", "USD", "JPY"]).default("INR"),
  target_amount: z.number().finite().positive().max(1000000000),
  saved_amount: z.number().finite().min(0).max(1000000000).default(0),
  note: z.string().trim().max(300).default(""),
});

export async function addSavingsGoalAction(
  input: z.input<typeof goalSchema>
): Promise<{ data?: SavingsGoalRow; error?: string }> {
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return { error: "Please enter a valid title and target amount." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("savings_goals")
    .insert({
      title: parsed.data.title,
      emoji: parsed.data.emoji || "🫙",
      currency: parsed.data.currency as SavingsCurrency,
      target_amount: parsed.data.target_amount,
      saved_amount: parsed.data.saved_amount,
      note: parsed.data.note,
      author_key: authorKey,
      created_by: user.id,
    })
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not create jar" };
  revalidatePath("/journey");
  return {
    data: {
      ...(data as SavingsGoalRow),
      target_amount: Number(data.target_amount),
      saved_amount: Number(data.saved_amount),
    },
  };
}

export async function updateSavingsAmountAction(
  id: string,
  delta: number
): Promise<{ data?: SavingsGoalRow; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  const validDelta = z.number().finite().min(-100000000).max(100000000).safeParse(delta);
  if (!validId.success || !validDelta.success) return { error: "Invalid amount" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data: existing } = await supabase
    .from("savings_goals")
    .select("saved_amount")
    .eq("id", validId.data)
    .single();

  if (!existing) return { error: "Goal not found" };
  const nextSaved = Math.max(0, Number(existing.saved_amount) + validDelta.data);

  const { data, error } = await supabase
    .from("savings_goals")
    .update({
      saved_amount: nextSaved,
      updated_at: new Date().toISOString(),
    })
    .eq("id", validId.data)
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not update jar" };
  revalidatePath("/journey");
  return {
    data: {
      ...(data as SavingsGoalRow),
      target_amount: Number(data.target_amount),
      saved_amount: Number(data.saved_amount),
    },
  };
}

export async function deleteSavingsGoalAction(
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
    .from("savings_goals")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/journey");
  return { ok: true };
}
