"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCoupleStoragePrefix, resolvePersonFromEmail } from "@/lib/author";
import { isSafeStoragePath, logSecurityEvent } from "@/lib/security";
import type { DreamItemRow, SignedDreamItem } from "@/lib/types";

const SIGNED_TTL = 60 * 60 * 24;

async function signDreamItems(rows: DreamItemRow[]): Promise<SignedDreamItem[]> {
  if (rows.length === 0) return [];
  const paths = rows
    .map((r) => r.photo_path)
    .filter((p): p is string => Boolean(p));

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
    signedPhotoUrl: row.photo_path ? urlMap.get(row.photo_path) ?? "" : "",
  }));
}

export async function listDreamItemsAction(): Promise<{
  data?: SignedDreamItem[];
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data, error } = await supabase
    .from("dream_items")
    .select("*")
    .order("is_done", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(250);

  if (error) return { error: error.message };
  return { data: await signDreamItems((data ?? []) as DreamItemRow[]) };
}

const createDreamSchema = z.object({
  category: z.enum(["japan_place", "food_dish"]),
  region: z.string().trim().max(40).default(""),
  title: z.string().trim().min(1, "Title is required").max(140),
  note: z.string().trim().max(500).default(""),
  halal_friendly: z.boolean().default(false),
  give_voucher: z.boolean().default(false),
});

export async function addDreamItemAction(
  input: z.input<typeof createDreamSchema>
): Promise<{ data?: SignedDreamItem; error?: string }> {
  const parsed = createDreamSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid item" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("dream_items")
    .insert({
      category: parsed.data.category,
      region: parsed.data.region,
      title: parsed.data.title,
      note: parsed.data.note,
      halal_friendly: parsed.data.halal_friendly,
      voucher_from: parsed.data.give_voucher ? authorKey : null,
      author_key: authorKey,
      created_by: user.id,
    })
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Could not add item" };
  }

  revalidatePath("/japan");
  return { data: (await signDreamItems([data as DreamItemRow]))[0] };
}

export async function toggleDreamDoneAction(
  id: string,
  nextDone: boolean
): Promise<{ ok?: boolean; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("dream_items")
    .update({ is_done: nextDone })
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/japan");
  return { ok: true };
}

export async function updateDreamRatingAction(
  id: string,
  rating: number | null
): Promise<{ ok?: boolean; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (
    !validId.success ||
    (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5))
  ) {
    return { error: "Invalid rating" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("dream_items")
    .update({ rating })
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/japan");
  return { ok: true };
}

export async function toggleDreamVoucherAction(
  id: string,
  claim: boolean
): Promise<{ voucher_from?: "vinay" | "ririn" | null; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const nextVal = claim ? resolvePersonFromEmail(user.email) : null;
  const { error } = await supabase
    .from("dream_items")
    .update({ voucher_from: nextVal })
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/japan");
  return { voucher_from: nextVal };
}

export async function createDreamPhotoUploadUrlAction(
  ext: string
): Promise<{ path?: string; token?: string; error?: string }> {
  const parsed = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^(jpg|jpeg|png|webp)$/)
    .safeParse(ext);
  if (!parsed.success) return { error: "Unsupported format" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const cleanExt = parsed.data === "jpeg" ? "jpg" : parsed.data;
  const path = `${getCoupleStoragePrefix(user.email, "food-japan")}${crypto.randomUUID()}.${cleanExt}`;
  const { data, error } = await supabase.storage
    .from("memories")
    .createSignedUploadUrl(path);

  if (error || !data) {
    return { error: error?.message ?? "Could not prepare upload" };
  }
  return { path: data.path, token: data.token };
}

export async function attachDreamPhotoAction(
  id: string,
  storagePath: string
): Promise<{ signedPhotoUrl?: string; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) {
    return { error: "Invalid input" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  if (!isSafeStoragePath(storagePath, getCoupleStoragePrefix(user.email, "food-japan"))) {
    logSecurityEvent("storage.invalid_path", { table: "dream_items" });
    return { error: "Invalid input" };
  }

  const { data: existing } = await supabase
    .from("dream_items")
    .select("photo_path")
    .eq("id", validId.data)
    .single();

  const { error } = await supabase
    .from("dream_items")
    .update({ photo_path: storagePath })
    .eq("id", validId.data);

  if (error) return { error: error.message };

  if (existing?.photo_path && existing.photo_path !== storagePath) {
    void supabase.storage.from("memories").remove([existing.photo_path]);
  }

  const { data: signed } = await supabase.storage
    .from("memories")
    .createSignedUrl(storagePath, SIGNED_TTL);

  revalidatePath("/japan");
  return { signedPhotoUrl: signed?.signedUrl ?? "" };
}

export async function deleteDreamItemAction(
  id: string
): Promise<{ ok?: boolean; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data: existing } = await supabase
    .from("dream_items")
    .select("photo_path")
    .eq("id", validId.data)
    .single();

  if (existing?.photo_path) {
    await supabase.storage.from("memories").remove([existing.photo_path]);
  }

  const { error } = await supabase
    .from("dream_items")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/japan");
  return { ok: true };
}
