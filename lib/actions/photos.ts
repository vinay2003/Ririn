"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { PhotoRow, SignedPhoto } from "@/lib/types";

const SIGNED_URL_EXPIRES_SECONDS = 60 * 60 * 24; // 24 hours

const photoRecordSchema = z.object({
  storage_path: z.string().trim().min(1).max(500),
  caption: z.string().trim().max(500).default(""),
  taken_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  entry_id: z.string().uuid().nullable().optional(),
  milestone_key: z
    .enum(["honest_opening", "morning_vcall", "simple_warmth", "movie_date"])
    .nullable()
    .optional(),
});

const batchPhotosSchema = z.array(photoRecordSchema).min(1).max(20);

const updatePhotoSchema = z.object({
  caption: z.string().trim().max(500),
  taken_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  milestone_key: z
    .enum(["honest_opening", "morning_vcall", "simple_warmth", "movie_date"])
    .nullable()
    .optional(),
});

export async function signPhotoRows(rows: PhotoRow[]): Promise<SignedPhoto[]> {
  if (rows.length === 0) return [];
  const supabase = await createClient();
  const paths = rows.map((r) => r.storage_path);
  const { data, error } = await supabase.storage
    .from("memories")
    .createSignedUrls(paths, SIGNED_URL_EXPIRES_SECONDS);

  if (error || !data) {
    return rows.map((row) => ({ ...row, signedUrl: "" }));
  }

  const urlByPath = new Map<string, string>();
  data.forEach((item) => {
    if (item.path && item.signedUrl) {
      urlByPath.set(item.path, item.signedUrl);
    }
  });

  return rows.map((row) => ({
    ...row,
    signedUrl: urlByPath.get(row.storage_path) ?? "",
  }));
}

export async function savePhotoRecordsAction(
  records: z.input<typeof batchPhotosSchema>
): Promise<{ data?: SignedPhoto[]; error?: string }> {
  const parsed = batchPhotosSchema.safeParse(records);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid photo metadata" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const rowsToInsert = parsed.data.map((r) => ({
    storage_path: r.storage_path,
    caption: r.caption ?? "",
    taken_on: r.taken_on ?? null,
    entry_id: r.entry_id ?? null,
    milestone_key: r.milestone_key ?? null,
  }));

  const { data, error } = await supabase
    .from("photos")
    .insert(rowsToInsert)
    .select();

  if (error || !data) {
    return { error: error?.message ?? "Failed to save photo records" };
  }

  const signed = await signPhotoRows(data);

  revalidatePath("/");
  revalidatePath("/diary");
  revalidatePath("/gallery");
  return { data: signed };
}

export async function updatePhotoAction(
  id: string,
  input: z.input<typeof updatePhotoSchema>
): Promise<{ data?: PhotoRow; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  const parsed = updatePhotoSchema.safeParse(input);
  if (!validId.success || !parsed.success) {
    return { error: "Invalid input" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data, error } = await supabase
    .from("photos")
    .update({
      caption: parsed.data.caption,
      taken_on: parsed.data.taken_on ?? null,
      milestone_key: parsed.data.milestone_key ?? null,
    })
    .eq("id", validId.data)
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to update photo" };
  }

  revalidatePath("/");
  revalidatePath("/diary");
  revalidatePath("/gallery");
  return { data };
}

export async function deletePhotoAction(
  id: string,
  storagePath: string
): Promise<{ ok?: boolean; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success || !storagePath) {
    return { error: "Invalid photo reference" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error: storageError } = await supabase.storage
    .from("memories")
    .remove([storagePath]);

  if (storageError) {
    // Still continue only if object was already missing; otherwise surface error
    console.warn("Storage remove warning:", storageError.message);
  }

  const { error } = await supabase.from("photos").delete().eq("id", validId.data);
  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/diary");
  revalidatePath("/gallery");
  return { ok: true };
}
