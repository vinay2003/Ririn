"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCoupleStoragePrefix, resolvePersonFromEmail } from "@/lib/author";
import { isSafeStoragePath, logSecurityEvent } from "@/lib/security";
import type { CustomStickerRow, SignedCustomSticker } from "@/lib/types";

const SIGNED_TTL = 60 * 60 * 24;
const MISSING_TABLE_CODE = "MISSING_CUSTOM_STICKERS_TABLE";

function isMissingCustomStickersTable(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = (err.code ?? "").toUpperCase();
  const msg = (err.message ?? "").toLowerCase();
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    (msg.includes("custom_stickers") &&
      (msg.includes("does not exist") ||
        msg.includes("schema cache") ||
        msg.includes("could not find")))
  );
}

async function signStickers(
  rows: CustomStickerRow[],
  storagePrefix = "stickers/"
): Promise<SignedCustomSticker[]> {
  if (rows.length === 0) return [];
  const paths = rows
    .map((r) => r.storage_path)
    .filter((p): p is string => Boolean(p) && isSafeStoragePath(p, storagePrefix));

  const urlMap = new Map<string, string>();
  if (paths.length > 0) {
    const supabase = await createClient();
    const { data } = await supabase.storage
      .from("memories")
      .createSignedUrls(paths, SIGNED_TTL);
    if (data) {
      for (const item of data) {
        if (item.path && item.signedUrl) urlMap.set(item.path, item.signedUrl);
      }
    }
  }

  return rows.map((row) => ({
    ...row,
    signedUrl: row.storage_path ? urlMap.get(row.storage_path) ?? "" : "",
  }));
}

export async function listCustomStickersAction(): Promise<{
  stickers: SignedCustomSticker[];
  error?: string;
  missingTable?: boolean;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { stickers: [], error: "Unauthorized" };

  const { data, error } = await supabase
    .from("custom_stickers")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(120);

  if (error) {
    if (isMissingCustomStickersTable(error)) {
      return {
        stickers: [],
        error: MISSING_TABLE_CODE,
        missingTable: true,
      };
    }
    return { stickers: [], error: error.message };
  }
  return {
    stickers: await signStickers(
      (data ?? []) as CustomStickerRow[],
      getCoupleStoragePrefix(user.email, "stickers")
    ),
  };
}

export async function createStickerUploadUrlAction(
  ext: string
): Promise<{ path?: string; token?: string; error?: string; missingTable?: boolean }> {
  const parsed = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^(png|webp|jpg|jpeg)$/)
    .safeParse(ext);
  if (!parsed.success) return { error: "Unsupported format" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  // Pre-check table availability BEFORE issuing an upload URL to avoid orphan PNGs
  const { error: probeError } = await supabase
    .from("custom_stickers")
    .select("id")
    .limit(1);
  if (isMissingCustomStickersTable(probeError)) {
    return { error: MISSING_TABLE_CODE, missingTable: true };
  }

  const cleanExt = parsed.data === "jpeg" ? "jpg" : parsed.data;
  const path = `${getCoupleStoragePrefix(user.email, "stickers")}${crypto.randomUUID()}.${cleanExt}`;

  const { data, error } = await supabase.storage
    .from("memories")
    .createSignedUploadUrl(path);

  if (error || !data) {
    return { error: error?.message ?? "Could not prepare upload" };
  }
  return { path: data.path, token: data.token };
}

const createStickerSchema = z.object({
  kind: z.enum(["sticker", "emoji"]).default("sticker"),
  label: z.string().trim().min(1, "Label is required").max(32),
  shortcode: z
    .string()
    .trim()
    .toLowerCase()
    .max(24)
    .regex(/^[a-z0-9_-]*$/, "Shortcode may only use letters, numbers, - and _")
    .default(""),
  emoji_char: z.string().trim().max(16).nullable().optional(),
  storage_path: z.string().trim().nullable().optional(),
  style_tag: z.string().trim().max(32).default("purikura"),
  bg_color: z.string().trim().max(24).default("#fce7f3"),
});

export async function saveCustomStickerAction(
  input: z.input<typeof createStickerSchema>
): Promise<{ data?: SignedCustomSticker; error?: string; missingTable?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const stickerPrefix = getCoupleStoragePrefix(user.email, "stickers");
  const rawPath =
    typeof input?.storage_path === "string" && isSafeStoragePath(input.storage_path, stickerPrefix)
      ? input.storage_path
      : null;

  const parsed = createStickerSchema.safeParse(input);
  if (!parsed.success) {
    if (rawPath) {
      await supabase.storage.from("memories").remove([rawPath]);
    }
    return { error: parsed.error.issues[0]?.message ?? "Invalid sticker data" };
  }

  if (
    parsed.data.storage_path &&
    !isSafeStoragePath(parsed.data.storage_path, stickerPrefix)
  ) {
    logSecurityEvent("storage.invalid_path", { table: "custom_stickers" });
    return { error: "Invalid storage path" };
  }

  if (parsed.data.kind === "sticker" && !parsed.data.storage_path) {
    return { error: "Sticker image is required." };
  }

  const authorKey = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("custom_stickers")
    .insert({
      kind: parsed.data.kind,
      label: parsed.data.label,
      shortcode:
        parsed.data.shortcode ||
        parsed.data.label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "")
          .slice(0, 18),
      emoji_char: parsed.data.emoji_char ?? null,
      storage_path: parsed.data.storage_path ?? null,
      style_tag: parsed.data.style_tag,
      bg_color: parsed.data.bg_color,
      author_key: authorKey,
      created_by: user.id,
    })
    .select("*")
    .single();

  if (error || !data) {
    // Prevent orphaned sticker files in private Storage if the DB insert fails
    if (
      parsed.data.storage_path &&
      isSafeStoragePath(parsed.data.storage_path, stickerPrefix)
    ) {
      await supabase.storage.from("memories").remove([parsed.data.storage_path]);
    }
    if (isMissingCustomStickersTable(error)) {
      return { error: MISSING_TABLE_CODE, missingTable: true };
    }
    return { error: error?.message ?? "Could not save sticker" };
  }

  const [signed] = await signStickers([data as CustomStickerRow], stickerPrefix);
  revalidatePath("/", "layout");
  return { data: signed };
}

export async function deleteCustomStickerAction(
  id: string
): Promise<{ ok?: boolean; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  // Trusted DB lookup for storage cleanup
  const { data: existing } = await supabase
    .from("custom_stickers")
    .select("storage_path")
    .eq("id", validId.data)
    .single();

  const { error } = await supabase
    .from("custom_stickers")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };

  if (
    existing?.storage_path &&
    isSafeStoragePath(existing.storage_path, getCoupleStoragePrefix(user.email, "stickers"))
  ) {
    await supabase.storage.from("memories").remove([existing.storage_path]);
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
