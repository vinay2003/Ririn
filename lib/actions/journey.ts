"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCoupleStoragePrefix, resolvePersonFromEmail } from "@/lib/author";
import { isSafeStoragePath, logSecurityEvent } from "@/lib/security";
import type {
  CoupleReminderRow,
  LifeChapter,
  LifeMomentRow,
  ReminderCategory,
  ReminderRepeat,
  SignedLifeMoment,
} from "@/lib/types";

const SIGNED_TTL = 60 * 60 * 24;

async function signMoments(rows: LifeMomentRow[]): Promise<SignedLifeMoment[]> {
  if (rows.length === 0) return [];
  const paths = rows.map((r) => r.photo_path).filter((p): p is string => Boolean(p));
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

export interface JourneyPagePayload {
  currentPerson: "vinay" | "ririn";
  moments: SignedLifeMoment[];
  reminders: CoupleReminderRow[];
}

export async function listJourneyDataAction(): Promise<{
  data?: JourneyPagePayload;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const currentPerson = resolvePersonFromEmail(user.email);

  const [{ data: mRows }, { data: rRows }] = await Promise.all([
    supabase
      .from("life_moments")
      .select("*")
      .order("moment_date", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(300),
    supabase
      .from("couple_reminders")
      .select("*")
      .order("is_done", { ascending: true })
      .order("remind_date", { ascending: true })
      .limit(200),
  ]);

  return {
    data: {
      currentPerson,
      moments: await signMoments((mRows ?? []) as LifeMomentRow[]),
      reminders: (rRows ?? []) as CoupleReminderRow[],
    },
  };
}

// ── LIFE MOMENTS ────────────────────────────────────────────────────────────

const momentSchema = z.object({
  chapter: z.enum([
    "beginning",
    "long_distance",
    "wedding",
    "first_home",
    "adventures",
    "forever",
  ]),
  title: z.string().trim().min(1).max(140),
  story: z.string().trim().max(1500).default(""),
  moment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  emoji: z.string().trim().max(16).default("💛"),
  is_milestone: z.boolean().default(false),
});

export async function addLifeMomentAction(
  input: z.input<typeof momentSchema>
): Promise<{ data?: SignedLifeMoment; error?: string }> {
  const parsed = momentSchema.safeParse(input);
  if (!parsed.success) return { error: "Please fill title and date." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("life_moments")
    .insert({
      chapter: parsed.data.chapter as LifeChapter,
      title: parsed.data.title,
      story: parsed.data.story,
      moment_date: parsed.data.moment_date,
      emoji: parsed.data.emoji || "💛",
      is_milestone: parsed.data.is_milestone,
      author_key: authorKey,
      created_by: user.id,
    })
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not save moment" };
  revalidatePath("/journey");
  const [signed] = await signMoments([data as LifeMomentRow]);
  return { data: signed };
}

export async function updateLifeMomentAction(
  id: string,
  input: z.input<typeof momentSchema>
): Promise<{ data?: SignedLifeMoment; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  const parsed = momentSchema.safeParse(input);
  if (!validId.success || !parsed.success) return { error: "Invalid moment data" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data, error } = await supabase
    .from("life_moments")
    .update({
      chapter: parsed.data.chapter as LifeChapter,
      title: parsed.data.title,
      story: parsed.data.story,
      moment_date: parsed.data.moment_date,
      emoji: parsed.data.emoji || "💛",
      is_milestone: parsed.data.is_milestone,
    })
    .eq("id", validId.data)
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not update moment" };
  revalidatePath("/journey");
  const [signed] = await signMoments([data as LifeMomentRow]);
  return { data: signed };
}

export async function createMomentPhotoUploadUrlAction(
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
  const path = `${getCoupleStoragePrefix(user.email, "journey")}${crypto.randomUUID()}.${cleanExt}`;
  const { data, error } = await supabase.storage
    .from("memories")
    .createSignedUploadUrl(path);

  if (error || !data) return { error: error?.message ?? "Upload failed" };
  return { path: data.path, token: data.token };
}

export async function attachMomentPhotoAction(
  id: string,
  storagePath: string
): Promise<{ signedPhotoUrl?: string; galleryPhotoId?: string | null; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) {
    return { error: "Invalid input" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  if (!isSafeStoragePath(storagePath, getCoupleStoragePrefix(user.email, "journey"))) {
    logSecurityEvent("storage.invalid_path", { table: "life_moments" });
    return { error: "Invalid input" };
  }

  const authorKey = resolvePersonFromEmail(user.email);

  const { data: existing } = await supabase
    .from("life_moments")
    .select("photo_path, gallery_photo_id, title, moment_date")
    .eq("id", validId.data)
    .single();

  let galleryPhotoId: string | null = existing?.gallery_photo_id ?? null;
  const caption = existing?.title ? `📖 ${existing.title}` : "📖 Our Story";

  if (galleryPhotoId) {
    await supabase
      .from("photos")
      .update({ storage_path: storagePath, caption })
      .eq("id", galleryPhotoId);
  } else {
    const { data: newPhoto } = await supabase
      .from("photos")
      .insert({
        storage_path: storagePath,
        caption,
        taken_on: existing?.moment_date ?? new Date().toISOString().slice(0, 10),
        author_key: authorKey,
        created_by: user.id,
      })
      .select("id")
      .single();
    galleryPhotoId = newPhoto?.id ?? null;
  }

  const { error } = await supabase
    .from("life_moments")
    .update({ photo_path: storagePath, gallery_photo_id: galleryPhotoId })
    .eq("id", validId.data);

  if (error) return { error: error.message };

  if (existing?.photo_path && existing.photo_path !== storagePath) {
    void supabase.storage.from("memories").remove([existing.photo_path]);
  }

  const { data: signed } = await supabase.storage
    .from("memories")
    .createSignedUrl(storagePath, SIGNED_TTL);

  revalidatePath("/journey");
  revalidatePath("/gallery");
  return { signedPhotoUrl: signed?.signedUrl ?? "", galleryPhotoId };
}

export async function deleteLifeMomentAction(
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
    .from("life_moments")
    .select("photo_path, gallery_photo_id")
    .eq("id", validId.data)
    .single();

  if (existing?.photo_path && !existing.gallery_photo_id) {
    await supabase.storage.from("memories").remove([existing.photo_path]);
  }

  const { error } = await supabase
    .from("life_moments")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/journey");
  return { ok: true };
}

// ── COUPLE REMINDERS ────────────────────────────────────────────────────────

const reminderSchema = z.object({
  title: z.string().trim().min(1).max(140),
  note: z.string().trim().max(400).default(""),
  remind_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  remind_time: z.string().trim().max(10).default(""),
  repeat_rule: z.enum(["once", "monthly", "yearly"]).default("once"),
  category: z.enum(["love", "anniversary", "care", "call", "gift"]).default("love"),
  emoji: z.string().trim().max(16).default("🔔"),
  for_person: z.enum(["both", "vinay", "ririn"]).default("both"),
});

export async function addReminderAction(
  input: z.input<typeof reminderSchema>
): Promise<{ data?: CoupleReminderRow; error?: string }> {
  const parsed = reminderSchema.safeParse(input);
  if (!parsed.success) return { error: "Please fill title and date." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("couple_reminders")
    .insert({
      title: parsed.data.title,
      note: parsed.data.note,
      remind_date: parsed.data.remind_date,
      remind_time: parsed.data.remind_time,
      repeat_rule: parsed.data.repeat_rule as ReminderRepeat,
      category: parsed.data.category as ReminderCategory,
      emoji: parsed.data.emoji || "🔔",
      for_person: parsed.data.for_person,
      author_key: authorKey,
      created_by: user.id,
    })
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not add reminder" };
  revalidatePath("/journey");
  return { data: data as CoupleReminderRow };
}

export async function toggleReminderDoneAction(
  id: string,
  nextDone: boolean,
  repeatRule: ReminderRepeat
): Promise<{ data?: CoupleReminderRow; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const todayIso = new Date().toISOString().slice(0, 10);
  const update =
    repeatRule === "once"
      ? { is_done: nextDone, last_done_date: nextDone ? todayIso : null }
      : { is_done: false, last_done_date: nextDone ? todayIso : null };

  const { data, error } = await supabase
    .from("couple_reminders")
    .update(update)
    .eq("id", validId.data)
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not update reminder" };
  revalidatePath("/journey");
  return { data: data as CoupleReminderRow };
}

export async function deleteReminderAction(
  id: string
): Promise<{ ok?: boolean; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("couple_reminders")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/journey");
  return { ok: true };
}
