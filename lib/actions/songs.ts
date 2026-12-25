"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCoupleStoragePrefix } from "@/lib/author";
import { isSafeHttpUrl, isSafeStoragePath, logSecurityEvent } from "@/lib/security";
import type { SignedSong, SongRow } from "@/lib/types";

const SIGNED_AUDIO_EXPIRES = 60 * 60 * 24; // 24 hours
const SIGNED_AUDIO_CACHE_MS = 15 * 60 * 1000; // 15 min in-memory cache per unique UUID storage path
const signedSongCache = new Map<string, { url: string; expiresAt: number }>();

const songUploadSchema = z.object({
  ext: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^(mp3|m4a|wav|ogg|aac|webm|mp4)$/),
});

/**
 * Generates a one-time signed upload token on the server (reads httpOnly auth cookie safely)
 * so large audio uploads (up to 25 MB) go directly to the private "songs" bucket.
 */
export async function createSongUploadUrlAction(
  ext: string
): Promise<{ data?: { path: string; token: string }; error?: string }> {
  const parsed = songUploadSchema.safeParse({ ext });
  if (!parsed.success) {
    return { error: "Unsupported audio format (use MP3, M4A, WAV, or OGG)" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in again before uploading." };

  const path = `${getCoupleStoragePrefix(user.email, "tracks")}${crypto.randomUUID()}.${parsed.data.ext}`;
  const { data, error } = await supabase.storage
    .from("songs")
    .createSignedUploadUrl(path);

  if (error || !data) {
    return { error: error?.message ?? "Could not prepare audio upload URL" };
  }

  return { data: { path: data.path, token: data.token } };
}

const createSongSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  artist: z.string().trim().max(120).default(""),
  note: z.string().trim().max(500).default(""),
  source_type: z.enum(["upload", "youtube", "spotify", "link"]),
  storage_path: z.string().trim().max(500).nullable().optional(),
  external_url: z.string().trim().max(1000).nullable().optional(),
});

export async function signSongRows(rows: SongRow[]): Promise<SignedSong[]> {
  const uploadPaths = rows
    .filter((r) => r.source_type === "upload" && r.storage_path)
    .map((r) => r.storage_path!);

  if (uploadPaths.length === 0) {
    return rows.map((row) => ({ ...row, signedUrl: row.external_url ?? "" }));
  }

  const now = Date.now();
  const urlByPath = new Map<string, string>();
  const missingPaths: string[] = [];

  for (const p of uploadPaths) {
    const cached = signedSongCache.get(p);
    if (cached && cached.expiresAt > now) {
      urlByPath.set(p, cached.url);
    } else {
      missingPaths.push(p);
    }
  }

  if (missingPaths.length > 0) {
    const supabase = await createClient();
    const { data, error } = await supabase.storage
      .from("songs")
      .createSignedUrls(missingPaths, SIGNED_AUDIO_EXPIRES);

    if (!error && data) {
      const expiresAt = Date.now() + SIGNED_AUDIO_CACHE_MS;
      for (const item of data) {
        if (item.path && item.signedUrl) {
          urlByPath.set(item.path, item.signedUrl);
          signedSongCache.set(item.path, { url: item.signedUrl, expiresAt });
        }
      }
      if (signedSongCache.size > 400) {
        for (const [k, v] of signedSongCache.entries()) {
          if (v.expiresAt <= now) signedSongCache.delete(k);
        }
      }
    }
  }

  return rows.map((row) => ({
    ...row,
    signedUrl:
      row.source_type === "upload" && row.storage_path
        ? urlByPath.get(row.storage_path) ?? ""
        : row.external_url ?? "",
  }));
}

export async function createSongAction(
  input: z.input<typeof createSongSchema>
): Promise<{ data?: SignedSong; error?: string }> {
  const parsed = createSongSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid song" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  if (
    parsed.data.source_type === "upload" &&
    (!parsed.data.storage_path ||
      !isSafeStoragePath(parsed.data.storage_path, getCoupleStoragePrefix(user.email, "tracks")))
  ) {
    logSecurityEvent("storage.invalid_path", { table: "songs" });
    return { error: "Invalid audio file path" };
  }

  if (
    parsed.data.source_type !== "upload" &&
    (!parsed.data.external_url || !isSafeHttpUrl(parsed.data.external_url))
  ) {
    logSecurityEvent("url.invalid_scheme", { table: "songs" });
    return { error: "Please provide a valid http/https song link" };
  }

  const { data, error } = await supabase
    .from("songs")
    .insert({
      title: parsed.data.title,
      artist: parsed.data.artist ?? "",
      note: parsed.data.note ?? "",
      source_type: parsed.data.source_type,
      storage_path: parsed.data.storage_path ?? null,
      external_url: parsed.data.external_url ?? null,
      created_by: user.id,
    })
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Could not save song" };
  }

  const [signed] = await signSongRows([data]);
  revalidatePath("/");
  return { data: signed };
}

export async function deleteSongAction(
  id: string,
  _storagePath?: string | null
): Promise<{ ok?: boolean; error?: string }> {
  void _storagePath;
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid song ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  // Fetch trusted storage_path from Postgres instead of trusting client input
  const { data: existing } = await supabase
    .from("songs")
    .select("storage_path")
    .eq("id", validId.data)
    .single();

  if (existing?.storage_path && isSafeStoragePath(existing.storage_path)) {
    signedSongCache.delete(existing.storage_path);
    const { error: removeError } = await supabase.storage
      .from("songs")
      .remove([existing.storage_path]);
    if (removeError) {
      console.warn("Song storage remove warning:", removeError.message);
    }
  }

  const { error } = await supabase.from("songs").delete().eq("id", validId.data);
  if (error) return { error: error.message };

  revalidatePath("/");
  return { ok: true };
}
