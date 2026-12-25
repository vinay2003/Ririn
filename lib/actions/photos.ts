"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  getCoupleProfileFromEmail,
  getCoupleStoragePrefix,
  resolvePersonFromEmail,
} from "@/lib/author";
import { sendPushToPerson } from "@/lib/push";
import {
  isSafeCoupleStoragePath,
  isSafeStoragePath,
  logSecurityEvent,
} from "@/lib/security";
import { isValidReactionEmoji } from "@/lib/emojis";
import {
  type PhotoComment,
  type PhotoReaction,
  type PhotoRow,
  type SignedPhoto,
} from "@/lib/types";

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
  const folder = getCoupleStoragePrefix(
    user.email,
    `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`
  );

  const results: Array<{ path: string; token: string }> = [];
  for (const file of parsed.data) {
    const ext = file.ext === "jpeg" ? "jpg" : file.ext;
    const path = `${folder}${crypto.randomUUID()}.${ext}`;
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
  storage_path: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine((p) => isSafeStoragePath(p), "Invalid storage path"),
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
  const useTransform = process.env.NEXT_PUBLIC_SUPABASE_IMAGE_TRANSFORM === "1";

  const [{ data, error }, thumbByPath] = await Promise.all([
    supabase.storage
      .from("memories")
      .createSignedUrls(paths, SIGNED_URL_EXPIRES_SECONDS),
    useTransform
      ? Promise.all(
          paths.map(async (p) => {
            const { data: t } = await supabase.storage
              .from("memories")
              .createSignedUrl(p, SIGNED_URL_EXPIRES_SECONDS, {
                transform: { width: 480, quality: 72, resize: "contain" },
              });
            return [p, t?.signedUrl ?? ""] as const;
          })
        ).then((entries) => {
          const map = new Map<string, string>();
          for (const [k, v] of entries) {
            if (v) map.set(k, v);
          }
          return map;
        })
      : Promise.resolve(new Map<string, string>()),
  ]);

  if (error || !data) {
    return rows.map((row) => ({ ...row, signedUrl: "", thumbUrl: "" }));
  }

  const urlByPath = new Map<string, string>();
  data.forEach((item) => {
    if (item.path && item.signedUrl) {
      urlByPath.set(item.path, item.signedUrl);
    }
  });

  return rows.map((row) => {
    const signedUrl = urlByPath.get(row.storage_path) ?? "";
    return {
      ...row,
      signedUrl,
      thumbUrl: thumbByPath.get(row.storage_path) ?? signedUrl,
    };
  });
}

export async function loadMorePhotosAction(
  offset: number,
  limit = 24
): Promise<{ data?: SignedPhoto[]; total?: number; error?: string }> {
  const safeOffset = Math.max(0, Math.floor(Number.isFinite(offset) ? offset : 0));
  const safeLimit = Math.min(48, Math.max(1, Math.floor(Number.isFinite(limit) ? limit : 24)));

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data: rows, count, error } = await supabase
    .from("photos")
    .select("*", { count: "exact" })
    .order("taken_on", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(safeOffset, safeOffset + safeLimit - 1);

  if (error) return { error: error.message };
  if (!rows || rows.length === 0) {
    return { data: [], total: count ?? safeOffset };
  }
  const signed = await attachPhotoEngagement(await signPhotoRows(rows));
  return { data: signed, total: count ?? safeOffset + signed.length };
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

  const authorKey = resolvePersonFromEmail(user.email);
  const coupleBasePrefix = getCoupleStoragePrefix(user.email, "").replace(/\/+$/, "");
  if (
    parsed.data.some((r) => !isSafeCoupleStoragePath(r.storage_path, coupleBasePrefix))
  ) {
    logSecurityEvent("storage.invalid_path", { table: "photos" });
    return { error: "Invalid storage path" };
  }
  const rowsToInsert = parsed.data.map((r) => ({
    storage_path: r.storage_path,
    caption: r.caption ?? "",
    taken_on: r.taken_on ?? null,
    entry_id: r.entry_id ?? null,
    milestone_key: r.milestone_key ?? null,
    created_by: user.id,
    author_key: authorKey,
  }));

  const { data, error } = await supabase
    .from("photos")
    .insert(rowsToInsert)
    .select();

  if (error || !data) {
    return { error: error?.message ?? "Failed to save photo records" };
  }

  const signed = await signPhotoRows(data);

  // Non-blocking consent-based push nudge when partner uploads memories
  const profile = getCoupleProfileFromEmail(user.email);
  const fromName = authorKey === "ririn" ? profile.wifeName : profile.husbandName;
  const toPerson: "vinay" | "ririn" = authorKey === "vinay" ? "ririn" : "vinay";
  void sendPushToPerson(toPerson, {
    title: `${fromName} added ${signed.length} photo${signed.length > 1 ? "s" : ""} 📷`,
    body: parsed.data[0]?.caption?.slice(0, 120) || "Open Gallery to see the new memory.",
    url: "/gallery",
    tag: "new-photo",
  }).catch(() => {});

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
  _storagePath?: string
): Promise<{ ok?: boolean; error?: string }> {
  void _storagePath;
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) {
    return { error: "Invalid photo reference" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  // Fetch trusted storage_path from Postgres instead of trusting client input
  const { data: existing } = await supabase
    .from("photos")
    .select("storage_path")
    .eq("id", validId.data)
    .single();

  if (!existing) {
    return { error: "Photo not found" };
  }

  // Clear any auto-synced photo_path references on treats/journey before deleting storage
  await Promise.all([
    supabase
      .from("treat_orders")
      .update({ photo_path: null, gallery_photo_id: null })
      .eq("gallery_photo_id", validId.data),
    supabase
      .from("life_moments")
      .update({ photo_path: null, gallery_photo_id: null })
      .eq("gallery_photo_id", validId.data),
  ]);

  if (existing.storage_path && isSafeStoragePath(existing.storage_path)) {
    const { error: storageError } = await supabase.storage
      .from("memories")
      .remove([existing.storage_path]);

    if (storageError) {
      console.warn("Storage remove warning:", storageError.message);
    }
  } else if (existing.storage_path) {
    logSecurityEvent("storage.invalid_path", { table: "photos" });
  }

  const { error } = await supabase.from("photos").delete().eq("id", validId.data);
  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/diary");
  revalidatePath("/gallery");
  revalidatePath("/treats");
  revalidatePath("/journey");
  return { ok: true };
}

/**
 * Attaches reactions & comments to a list of SignedPhotos in 2 fast parallel queries.
 */
export async function attachPhotoEngagement(
  photos: SignedPhoto[]
): Promise<SignedPhoto[]> {
  if (photos.length === 0) return [];
  const supabase = await createClient();
  const ids = photos.map((p) => p.id);

  try {
    const [{ data: rxRows }, { data: cmRows }] = await Promise.all([
      supabase
        .from("photo_reactions")
        .select("id, photo_id, emoji, author_key, created_at")
        .in("photo_id", ids)
        .order("created_at", { ascending: true }),
      supabase
        .from("photo_comments")
        .select("id, photo_id, body, author_key, created_at")
        .in("photo_id", ids)
        .order("created_at", { ascending: true }),
    ]);

    const rxByPhoto = new Map<string, PhotoReaction[]>();
    for (const r of (rxRows ?? []) as PhotoReaction[]) {
      const list = rxByPhoto.get(r.photo_id) ?? [];
      list.push(r);
      rxByPhoto.set(r.photo_id, list);
    }

    const cmByPhoto = new Map<string, PhotoComment[]>();
    for (const c of (cmRows ?? []) as PhotoComment[]) {
      const list = cmByPhoto.get(c.photo_id) ?? [];
      list.push(c);
      cmByPhoto.set(c.photo_id, list);
    }

    return photos.map((p) => ({
      ...p,
      reactions: rxByPhoto.get(p.id) ?? [],
      comments: cmByPhoto.get(p.id) ?? [],
    }));
  } catch {
    return photos.map((p) => ({ ...p, reactions: [], comments: [] }));
  }
}

export async function togglePhotoReactionAction(
  photoId: string,
  emoji: string
): Promise<{
  action?: "added" | "removed";
  reaction?: PhotoReaction;
  author_key?: "vinay" | "ririn";
  error?: string;
}> {
  const validId = z.string().uuid().safeParse(photoId);
  if (!validId.success || !isValidReactionEmoji(emoji)) {
    return { error: "Invalid reaction" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);

  // Check if this user already reacted with this emoji
  const { data: existing } = await supabase
    .from("photo_reactions")
    .select("id")
    .eq("photo_id", validId.data)
    .eq("author_key", authorKey)
    .eq("emoji", emoji)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from("photo_reactions")
      .delete()
      .eq("id", existing.id);
    if (error) return { error: error.message };
    revalidatePath("/");
    revalidatePath("/gallery");
    revalidatePath("/diary");
    return { action: "removed", author_key: authorKey };
  }

  const { data, error } = await supabase
    .from("photo_reactions")
    .insert({
      photo_id: validId.data,
      emoji,
      author_key: authorKey,
      created_by: user.id,
    })
    .select("id, photo_id, emoji, author_key, created_at")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to react" };
  }

  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/diary");
  return {
    action: "added",
    reaction: data as PhotoReaction,
    author_key: authorKey,
  };
}

const commentSchema = z.object({
  photo_id: z.string().uuid(),
  body: z.string().trim().min(1, "Comment cannot be empty").max(600),
});

export async function addPhotoCommentAction(
  photoId: string,
  body: string
): Promise<{ data?: PhotoComment; error?: string }> {
  const parsed = commentSchema.safeParse({ photo_id: photoId, body });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid comment" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("photo_comments")
    .insert({
      photo_id: parsed.data.photo_id,
      body: parsed.data.body,
      author_key: authorKey,
      created_by: user.id,
    })
    .select("id, photo_id, body, author_key, created_at")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to add comment" };
  }

  // Non-blocking consent-based push nudge for new photo comment
  const profile = getCoupleProfileFromEmail(user.email);
  const fromName = authorKey === "ririn" ? profile.wifeName : profile.husbandName;
  const toPerson: "vinay" | "ririn" = authorKey === "vinay" ? "ririn" : "vinay";
  void sendPushToPerson(toPerson, {
    title: `${fromName} commented on a photo 💬`,
    body: parsed.data.body.slice(0, 120),
    url: "/gallery",
    tag: "new-photo-comment",
  }).catch(() => {});

  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/diary");
  return { data: data as PhotoComment };
}

export async function deletePhotoCommentAction(
  commentId: string
): Promise<{ ok?: boolean; error?: string }> {
  const validId = z.string().uuid().safeParse(commentId);
  if (!validId.success) return { error: "Invalid comment" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("photo_comments")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };

  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/diary");
  return { ok: true };
}
