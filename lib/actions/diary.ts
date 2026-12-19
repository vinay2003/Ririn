"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { resolvePersonFromEmail } from "@/lib/author";
import type { DiaryEntry } from "@/lib/types";

const diarySchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  body: z.string().trim().min(1, "Body is required").max(10000),
  mood: z.string().trim().min(1).max(32),
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  language: z.enum(["id", "en"]),
});

const idSchema = z.string().uuid();

export async function createDiaryEntryAction(
  input: z.infer<typeof diarySchema>
): Promise<{ data?: DiaryEntry; error?: string }> {
  const parsed = diarySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data, error } = await supabase
    .from("diary_entries")
    .insert({
      title: parsed.data.title,
      body: parsed.data.body,
      mood: parsed.data.mood,
      entry_date: parsed.data.entry_date,
      language: parsed.data.language,
      created_by: user.id,
      author_key: resolvePersonFromEmail(user.email),
    })
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/diary");
  return { data };
}

export async function updateDiaryEntryAction(
  id: string,
  input: z.infer<typeof diarySchema>
): Promise<{ data?: DiaryEntry; error?: string }> {
  const validId = idSchema.safeParse(id);
  const parsed = diarySchema.safeParse(input);
  if (!validId.success || !parsed.success) {
    return { error: "Invalid input" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data, error } = await supabase
    .from("diary_entries")
    .update({
      title: parsed.data.title,
      body: parsed.data.body,
      mood: parsed.data.mood,
      entry_date: parsed.data.entry_date,
      language: parsed.data.language,
    })
    .eq("id", validId.data)
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/diary");
  return { data };
}

export async function deleteDiaryEntryAction(
  id: string
): Promise<{ ok?: boolean; error?: string }> {
  const validId = idSchema.safeParse(id);
  if (!validId.success) {
    return { error: "Invalid ID" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("diary_entries")
    .delete()
    .eq("id", validId.data);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/diary");
  revalidatePath("/gallery");
  return { ok: true };
}
