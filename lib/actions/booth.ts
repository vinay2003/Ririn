"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCoupleStoragePrefix, resolvePersonFromEmail } from "@/lib/author";
import { isSafeStoragePath } from "@/lib/security";
import { getDefaultOwnersForSharedLayout } from "@/lib/booth-utils";
import type {
  BoothSessionRow,
  BoothSlotItem,
  SharedBoothLayout,
  SignedBoothSession,
  SignedBoothSlotItem,
} from "@/lib/types";
import type { Json } from "@/lib/supabase/types";

const SIGNED_TTL_SECONDS = 60 * 60 * 24;

function normalizeSlots(raw: unknown, totalSlots: number): Array<BoothSlotItem | null> {
  const arr = Array.isArray(raw) ? raw : [];
  const result: Array<BoothSlotItem | null> = [];
  for (let i = 0; i < totalSlots; i++) {
    const item = arr[i];
    if (
      item &&
      typeof item === "object" &&
      "storage_path" in item &&
      typeof (item as BoothSlotItem).storage_path === "string"
    ) {
      result.push(item as BoothSlotItem);
    } else {
      result.push(null);
    }
  }
  return result;
}

function slotCount(layout: SharedBoothLayout): number {
  return layout === "split2" ? 2 : 4;
}

async function signSessions(rows: BoothSessionRow[]): Promise<SignedBoothSession[]> {
  if (rows.length === 0) return [];
  const allPaths: string[] = [];
  for (const row of rows) {
    for (const s of row.slots) {
      if (s?.storage_path) allPaths.push(s.storage_path);
    }
  }

  const urlMap = new Map<string, string>();
  if (allPaths.length > 0) {
    const supabase = await createClient();
    const { data } = await supabase.storage
      .from("memories")
      .createSignedUrls(allPaths, SIGNED_TTL_SECONDS);
    if (data) {
      for (const item of data) {
        if (item.path && item.signedUrl) {
          urlMap.set(item.path, item.signedUrl);
        }
      }
    }
  }

  return rows.map((row) => {
    const total = slotCount(row.layout);
    const signedSlots: Array<SignedBoothSlotItem | null> = [];
    for (let i = 0; i < total; i++) {
      const slot = row.slots[i] ?? null;
      if (!slot) {
        signedSlots.push(null);
      } else {
        signedSlots.push({
          ...slot,
          signedUrl: urlMap.get(slot.storage_path) ?? "",
        });
      }
    }
    return { ...row, slots: signedSlots };
  });
}

export async function listBoothSessionsAction(): Promise<{
  data?: SignedBoothSession[];
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data, error } = await supabase
    .from("booth_sessions")
    .select("*")
    .eq("status", "open")
    .order("updated_at", { ascending: false })
    .limit(12);

  if (error) return { error: error.message };

  const normalized: BoothSessionRow[] = (data ?? []).map((r) => ({
    id: r.id,
    layout: r.layout,
    slots: normalizeSlots(r.slots, slotCount(r.layout)),
    filter_key: r.filter_key,
    frame_key: r.frame_key,
    stamp_key: r.stamp_key,
    caption: r.caption,
    status: r.status,
    created_by_key: r.created_by_key,
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));

  return { data: await signSessions(normalized) };
}

export async function createBoothSlotUploadUrlAction(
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

  const now = new Date();
  const folder = getCoupleStoragePrefix(
    user.email,
    `booth-drafts/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`
  );
  const cleanExt = parsed.data === "jpeg" ? "jpg" : parsed.data;
  const path = `${folder}${crypto.randomUUID()}.${cleanExt}`;

  const { data, error } = await supabase.storage
    .from("memories")
    .createSignedUploadUrl(path);

  if (error || !data) {
    return { error: error?.message ?? "Could not prepare upload URL" };
  }

  return { path: data.path, token: data.token };
}

const createSessionSchema = z.object({
  layout: z.enum(["split2", "grid4", "strip4"]),
  filter_key: z.string().trim().max(32).default("warm"),
  frame_key: z.string().trim().max(32).default("ivory"),
  stamp_key: z.string().trim().max(32).default("none"),
  caption: z.string().trim().max(160).default(""),
});

export async function createBoothSessionAction(
  input: z.input<typeof createSessionSchema>
): Promise<{ data?: SignedBoothSession; error?: string }> {
  const parsed = createSessionSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid booth session" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const creator = resolvePersonFromEmail(user.email);
  const total = slotCount(parsed.data.layout);
  const emptySlots: Array<null> = Array.from({ length: total }, () => null);

  const { data, error } = await supabase
    .from("booth_sessions")
    .insert({
      layout: parsed.data.layout,
      slots: emptySlots as unknown as Json,
      filter_key: parsed.data.filter_key,
      frame_key: parsed.data.frame_key,
      stamp_key: parsed.data.stamp_key,
      caption: parsed.data.caption,
      status: "open",
      created_by_key: creator,
      created_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Could not start strip" };
  }

  revalidatePath("/booth");
  const normalized: BoothSessionRow = {
    id: data.id,
    layout: data.layout,
    slots: normalizeSlots(data.slots, total),
    filter_key: data.filter_key,
    frame_key: data.frame_key,
    stamp_key: data.stamp_key,
    caption: data.caption,
    status: data.status,
    created_by_key: data.created_by_key,
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
  return { data: (await signSessions([normalized]))[0] };
}

const saveSlotSchema = z.object({
  sessionId: z.string().uuid(),
  slotIndex: z.number().int().min(0).max(3),
  storagePath: z
    .string()
    .trim()
    .min(1)
    .max(400)
    .refine((p) => isSafeStoragePath(p), "Invalid storage path"),
});

export async function saveBoothSlotAction(
  input: z.input<typeof saveSlotSchema>
): Promise<{ data?: SignedBoothSession; error?: string }> {
  const parsed = saveSlotSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid slot" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const uploader = resolvePersonFromEmail(user.email);
  if (
    !isSafeStoragePath(
      parsed.data.storagePath,
      getCoupleStoragePrefix(user.email, "booth-drafts")
    )
  ) {
    return { error: "Invalid storage path" };
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("booth_sessions")
    .select("*")
    .eq("id", parsed.data.sessionId)
    .single();

  if (fetchErr || !existing) {
    return { error: fetchErr?.message ?? "Session not found" };
  }

  const total = slotCount(existing.layout);
  if (parsed.data.slotIndex >= total) {
    return { error: "Slot out of range" };
  }

  const slots = normalizeSlots(existing.slots, total);
  const oldPath = slots[parsed.data.slotIndex]?.storage_path;
  const owners = getDefaultOwnersForSharedLayout(
    existing.layout,
    existing.created_by_key
  );

  slots[parsed.data.slotIndex] = {
    index: parsed.data.slotIndex,
    owner: owners[parsed.data.slotIndex] ?? uploader,
    storage_path: parsed.data.storagePath,
    uploaded_by: uploader,
    uploaded_at: new Date().toISOString(),
  };

  const { data: updated, error: updErr } = await supabase
    .from("booth_sessions")
    .update({
      slots: slots as unknown as Json,
      updated_at: new Date().toISOString(),
    })
    .eq("id", existing.id)
    .select()
    .single();

  if (updErr || !updated) {
    return { error: updErr?.message ?? "Could not save slot" };
  }

  // Clean up overwritten draft photo silently
  if (oldPath && oldPath !== parsed.data.storagePath) {
    void supabase.storage.from("memories").remove([oldPath]);
  }

  revalidatePath("/booth");
  const normalized: BoothSessionRow = {
    id: updated.id,
    layout: updated.layout,
    slots: normalizeSlots(updated.slots, total),
    filter_key: updated.filter_key,
    frame_key: updated.frame_key,
    stamp_key: updated.stamp_key,
    caption: updated.caption,
    status: updated.status,
    created_by_key: updated.created_by_key,
    created_at: updated.created_at,
    updated_at: updated.updated_at,
  };
  return { data: (await signSessions([normalized]))[0] };
}

const styleUpdateSchema = z.object({
  sessionId: z.string().uuid(),
  filter_key: z.string().trim().max(32),
  frame_key: z.string().trim().max(32),
  stamp_key: z.string().trim().max(32),
  caption: z.string().trim().max(160),
});

export async function updateBoothSessionStyleAction(
  input: z.input<typeof styleUpdateSchema>
): Promise<{ ok?: boolean; error?: string }> {
  const parsed = styleUpdateSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid style" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("booth_sessions")
    .update({
      filter_key: parsed.data.filter_key,
      frame_key: parsed.data.frame_key,
      stamp_key: parsed.data.stamp_key,
      caption: parsed.data.caption,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.sessionId);

  if (error) return { error: error.message };
  revalidatePath("/booth");
  return { ok: true };
}

export async function deleteBoothSessionAction(
  sessionId: string
): Promise<{ ok?: boolean; error?: string }> {
  const validId = z.string().uuid().safeParse(sessionId);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data: existing } = await supabase
    .from("booth_sessions")
    .select("layout, slots")
    .eq("id", validId.data)
    .single();

  if (existing) {
    const slots = normalizeSlots(existing.slots, slotCount(existing.layout));
    const paths = slots.map((s) => s?.storage_path).filter((p): p is string => Boolean(p));
    if (paths.length > 0) {
      await supabase.storage.from("memories").remove(paths);
    }
  }

  const { error } = await supabase
    .from("booth_sessions")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/booth");
  return { ok: true };
}
