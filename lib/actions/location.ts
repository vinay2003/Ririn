"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentCoupleId } from "@/lib/supabase/couple";
import type { SharedLocationRow } from "@/lib/types";

const sharedLocationSchema = z.object({
  person_key: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .transform((v) => v.toLowerCase().replace(/[^a-z0-9_-]/g, "_")),
  display_name: z.string().trim().min(1).max(60),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(20000000).nullable().optional(),
  place_label: z.string().trim().max(120).default(""),
});

export async function listSharedLocationsAction(): Promise<{
  data?: SharedLocationRow[];
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data, error } = await supabase
    .from("shared_locations")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) return { error: error.message };
  return { data: (data ?? []) as SharedLocationRow[] };
}

export async function saveSharedLocationAction(
  input: z.input<typeof sharedLocationSchema>
): Promise<{ data?: SharedLocationRow; error?: string }> {
  const parsed = sharedLocationSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid location" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const coupleId = await getCurrentCoupleId(supabase, user.id);

  const { data, error } = await supabase
    .from("shared_locations")
    .upsert(
      {
        ...(coupleId ? { couple_id: coupleId } : {}),
        person_key: parsed.data.person_key,
        display_name: parsed.data.display_name,
        lat: parsed.data.lat,
        lng: parsed.data.lng,
        accuracy: parsed.data.accuracy ?? null,
        place_label: parsed.data.place_label ?? "",
        updated_at: new Date().toISOString(),
      },
      { onConflict: coupleId ? "couple_id,person_key" : "person_key" }
    )
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to share location" };
  }

  revalidatePath("/location");
  return { data: data as SharedLocationRow };
}

export async function removeSharedLocationAction(
  personKey: string
): Promise<{ ok?: boolean; error?: string }> {
  const validKey = z
    .string()
    .trim()
    .min(1)
    .max(40)
    .safeParse(personKey.toLowerCase());
  if (!validKey.success) return { error: "Invalid key" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("shared_locations")
    .delete()
    .eq("person_key", validKey.data);

  if (error) return { error: error.message };
  revalidatePath("/location");
  return { ok: true };
}
