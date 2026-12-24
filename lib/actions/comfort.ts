"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentCoupleId } from "@/lib/supabase/couple";
import type { ComfortNoteRow } from "@/lib/types";

const comfortUpdateSchema = z.object({
  mood_key: z.enum(["overthinking", "tired_home", "missing_me"]),
  title_id: z.string().trim().min(1).max(120),
  body_id: z.string().trim().min(1).max(2000),
  title_en: z.string().trim().min(1).max(120),
  body_en: z.string().trim().min(1).max(2000),
});

export async function upsertComfortNoteAction(
  input: z.infer<typeof comfortUpdateSchema>
): Promise<{ data?: ComfortNoteRow; error?: string }> {
  const parsed = comfortUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid note" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const coupleId = await getCurrentCoupleId(supabase, user.id);

  const { data, error } = await supabase
    .from("comfort_notes")
    .upsert(
      {
        ...(coupleId ? { couple_id: coupleId } : {}),
        mood_key: parsed.data.mood_key,
        title_id: parsed.data.title_id,
        body_id: parsed.data.body_id,
        title_en: parsed.data.title_en,
        body_en: parsed.data.body_en,
        updated_at: new Date().toISOString(),
        created_by: user.id,
      },
      { onConflict: coupleId ? "couple_id,mood_key" : "mood_key" }
    )
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Could not save note" };
  }

  revalidatePath("/");
  return { data: data as ComfortNoteRow };
}
