"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { SignedSong, SongRow } from "@/lib/types";

const SIGNED_AUDIO_EXPIRES = 60 * 60 * 24; // 24 hours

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

  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from("songs")
    .createSignedUrls(uploadPaths, SIGNED_AUDIO_EXPIRES);

  const urlByPath = new Map<string, string>();
  if (!error && data) {
    for (const item of data) {
      if (item.path && item.signedUrl) {
        urlByPath.set(item.path, item.signedUrl);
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
    !parsed.data.storage_path
  ) {
    return { error: "Missing audio file path" };
  }

  if (
    parsed.data.source_type !== "upload" &&
    !parsed.data.external_url
  ) {
    return { error: "Missing song link" };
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
  storagePath?: string | null
): Promise<{ ok?: boolean; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid song ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  if (storagePath) {
    const { error: removeError } = await supabase.storage
      .from("songs")
      .remove([storagePath]);
    if (removeError) {
      console.warn("Song storage remove warning:", removeError.message);
    }
  }

  const { error } = await supabase.from("songs").delete().eq("id", validId.data);
  if (error) return { error: error.message };

  revalidatePath("/");
  return { ok: true };
}
