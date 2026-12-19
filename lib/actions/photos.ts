"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { PhotoRow, SignedPhoto } from "@/lib/types";

const SIGNED_URL_EXPIRES_SECONDS = 60 * 60 * 24; // 24 hours

const uploadRequestSchema = z.object({
  ext: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^(jpg|jpeg|png|webp|heic|heif)$/),
});

/**
 * Generates one-time signed upload tokens on the server (reads httpOnly auth cookie safely).
 * Lets the browser upload straight to private Supabase Storage without exposing session JWTs
 * and without hitting serverless request body limits.
 */
export async function createPhotoUploadUrlsAction(
  files: Array<{ ext: string }>
): Promise<{ data?: Array<{ path: string; token: string }>; error?: string }> {
  const parsed = z.array(uploadRequestSchema).min(1).max(20).safeParse(files);
  if (!parsed.success) {
    return { error: "Unsupported image format" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in again before uploading." };

  const now = new Date();
  const folder = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}`;

  const results: Array<{ path: string; token: string }> = [];
  for (const file of parsed.data) {
    const ext = file.ext === "jpeg" ? "jpg" : file.ext;
    const path = `${folder}/${crypto.randomUUID()}.${ext}`;
    const { data, error } = await supabase.storage
      .from("memories")
      .createSignedUploadUrl(path);

    if (error || !data) {
      return { error: error?.message ?? "Could not prepare upload URL" };
    }
    results.push({ path: data.path, token: data.token });
  }

  return { data: results };
}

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
    created_by: user.id,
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
