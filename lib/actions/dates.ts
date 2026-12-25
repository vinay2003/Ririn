"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentCoupleId } from "@/lib/supabase/couple";
import { getCoupleStoragePrefix, resolvePersonFromEmail } from "@/lib/author";
import { isSafeStoragePath } from "@/lib/security";
import type {
  CheckinMood,
  CoupleCountdownRow,
  MoodCheckinRow,
  SignedVoiceNote,
  VoiceMood,
  VoiceNoteRow,
  WatchlistItemRow,
  WatchMediaType,
  WatchStatus,
} from "@/lib/types";

const SIGNED_TTL = 60 * 60 * 24;

async function signVoiceNotes(rows: VoiceNoteRow[]): Promise<SignedVoiceNote[]> {
  if (rows.length === 0) return [];
  const supabase = await createClient();
  const paths = rows.map((r) => r.storage_path).filter(Boolean);
  const urlMap = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await supabase.storage
      .from("songs")
      .createSignedUrls(paths, SIGNED_TTL);
    if (data) {
      for (const item of data) {
        if (item.path && item.signedUrl) urlMap.set(item.path, item.signedUrl);
      }
    }
  }
  return rows.map((row) => ({
    ...row,
    signedAudioUrl: urlMap.get(row.storage_path) ?? "",
  }));
}

export interface DatesPagePayload {
  currentPerson: "vinay" | "ririn";
  voiceNotes: SignedVoiceNote[];
  watchlist: WatchlistItemRow[];
  countdowns: CoupleCountdownRow[];
  checkins: Record<"vinay" | "ririn", MoodCheckinRow>;
}

function defaultCheckin(person: "vinay" | "ririn"): MoodCheckinRow {
  return {
    person_key: person,
    mood_key: person === "ririn" ? "calm" : "happy",
    note: "",
    updated_at: new Date().toISOString(),
  };
}

export async function listDatesDataAction(): Promise<{
  data?: DatesPagePayload;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const currentPerson = resolvePersonFromEmail(user.email);

  const [{ data: vRows }, { data: wRows }, { data: cRows }, { data: mRows }] =
    await Promise.all([
      supabase
        .from("voice_notes")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("watchlist_items")
        .select("*")
        .order("status", { ascending: true })
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("couple_countdowns")
        .select("*")
        .order("target_date", { ascending: true })
        .limit(100),
      supabase.from("mood_checkins").select("*").limit(10),
    ]);

  const checkins: Record<"vinay" | "ririn", MoodCheckinRow> = {
    vinay: defaultCheckin("vinay"),
    ririn: defaultCheckin("ririn"),
  };
  for (const row of mRows ?? []) {
    if (row.person_key === "vinay" || row.person_key === "ririn") {
      checkins[row.person_key] = row as MoodCheckinRow;
    }
  }

  return {
    data: {
      currentPerson,
      voiceNotes: await signVoiceNotes((vRows ?? []) as VoiceNoteRow[]),
      watchlist: (wRows ?? []) as WatchlistItemRow[],
      countdowns: (cRows ?? []) as CoupleCountdownRow[],
      checkins,
    },
  };
}

// ── VOICE LETTERS ───────────────────────────────────────────────────────────

export async function createVoiceUploadUrlAction(
  ext: string
): Promise<{ path?: string; token?: string; error?: string }> {
  const parsed = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^(webm|m4a|mp4|mp3|ogg|wav|aac)$/)
    .safeParse(ext);
  if (!parsed.success) return { error: "Unsupported audio format" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const path = `${getCoupleStoragePrefix(user.email, "voice-notes")}${crypto.randomUUID()}.${parsed.data}`;
  const { data, error } = await supabase.storage
    .from("songs")
    .createSignedUploadUrl(path);

  if (error || !data) {
    return { error: error?.message ?? "Could not prepare audio upload" };
  }
  return { path: data.path, token: data.token };
}

const createVoiceSchema = z.object({
  title: z.string().trim().min(1).max(120),
  mood: z.enum(["morning", "goodnight", "calm", "miss_you", "warm"]).default("warm"),
  storage_path: z
    .string()
    .max(300)
    .refine((p) => isSafeStoragePath(p), "Invalid audio path"),
  duration_sec: z.number().int().min(0).max(600).nullable().optional(),
});

export async function saveVoiceNoteAction(
  input: z.input<typeof createVoiceSchema>
): Promise<{ data?: SignedVoiceNote; error?: string }> {
  const parsed = createVoiceSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid voice note" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);
  if (
    !isSafeStoragePath(
      parsed.data.storage_path,
      getCoupleStoragePrefix(user.email, "voice-notes")
    )
  ) {
    return { error: "Invalid audio path" };
  }

  const { data, error } = await supabase
    .from("voice_notes")
    .insert({
      title: parsed.data.title,
      mood: parsed.data.mood as VoiceMood,
      storage_path: parsed.data.storage_path,
      duration_sec: parsed.data.duration_sec ?? null,
      author_key: authorKey,
      created_by: user.id,
    })
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not save voice note" };

  revalidatePath("/dates");
  const [signed] = await signVoiceNotes([data as VoiceNoteRow]);
  return { data: signed };
}

export async function deleteVoiceNoteAction(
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
    .from("voice_notes")
    .select("storage_path")
    .eq("id", validId.data)
    .single();

  if (existing?.storage_path) {
    await supabase.storage.from("songs").remove([existing.storage_path]);
  }

  const { error } = await supabase
    .from("voice_notes")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/dates");
  return { ok: true };
}

// ── SHARED WATCHLIST ────────────────────────────────────────────────────────

const createWatchSchema = z.object({
  title: z.string().trim().min(1).max(140),
  media_type: z.enum(["movie", "anime", "kdrama", "series"]).default("movie"),
  platform: z.string().trim().max(60).default(""),
  memory_note: z.string().trim().max(400).default(""),
});

export async function addWatchlistItemAction(
  input: z.input<typeof createWatchSchema>
): Promise<{ data?: WatchlistItemRow; error?: string }> {
  const parsed = createWatchSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid title" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("watchlist_items")
    .insert({
      title: parsed.data.title,
      media_type: parsed.data.media_type as WatchMediaType,
      platform: parsed.data.platform,
      memory_note: parsed.data.memory_note,
      status: "to_watch",
      author_key: authorKey,
      created_by: user.id,
    })
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not add item" };
  revalidatePath("/dates");
  return { data: data as WatchlistItemRow };
}

export async function updateWatchlistItemAction(
  id: string,
  patch: {
    status?: WatchStatus;
    rating?: number | null;
    memory_note?: string;
    watched_on?: string | null;
  }
): Promise<{ data?: WatchlistItemRow; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const payload: {
    status?: WatchStatus;
    rating?: number | null;
    memory_note?: string;
    watched_on?: string | null;
  } = {};
  if (patch.status) payload.status = patch.status;
  if (patch.rating !== undefined) payload.rating = patch.rating;
  if (patch.memory_note !== undefined) payload.memory_note = patch.memory_note.slice(0, 400);
  if (patch.watched_on !== undefined) payload.watched_on = patch.watched_on;
  if (patch.status === "watched" && patch.watched_on === undefined) {
    payload.watched_on = new Date().toISOString().slice(0, 10);
  }

  const { data, error } = await supabase
    .from("watchlist_items")
    .update(payload)
    .eq("id", validId.data)
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not update item" };
  revalidatePath("/dates");
  return { data: data as WatchlistItemRow };
}

export async function deleteWatchlistItemAction(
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
    .from("watchlist_items")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/dates");
  return { ok: true };
}

// ── COUPLE COUNTDOWNS ───────────────────────────────────────────────────────

const createCountdownSchema = z.object({
  title: z.string().trim().min(1).max(100),
  target_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  emoji: z.string().trim().max(16).default("💛"),
  is_yearly: z.boolean().default(false),
});

export async function addCountdownAction(
  input: z.input<typeof createCountdownSchema>
): Promise<{ data?: CoupleCountdownRow; error?: string }> {
  const parsed = createCountdownSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid countdown" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("couple_countdowns")
    .insert({
      title: parsed.data.title,
      target_date: parsed.data.target_date,
      emoji: parsed.data.emoji || "💛",
      is_yearly: parsed.data.is_yearly,
      author_key: authorKey,
      created_by: user.id,
    })
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not add countdown" };
  revalidatePath("/dates");
  return { data: data as CoupleCountdownRow };
}

export async function deleteCountdownAction(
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
    .from("couple_countdowns")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/dates");
  return { ok: true };
}

// ── DAILY MOOD CHECK-IN ─────────────────────────────────────────────────────

const checkinSchema = z.object({
  mood_key: z.enum([
    "calm",
    "happy",
    "tired",
    "overthinking",
    "missing",
    "craving",
  ]),
  note: z.string().trim().max(240).default(""),
});

export async function saveMoodCheckinAction(
  input: z.input<typeof checkinSchema>
): Promise<{ data?: MoodCheckinRow; error?: string }> {
  const parsed = checkinSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid mood check-in" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const personKey = resolvePersonFromEmail(user.email);
  const coupleId = await getCurrentCoupleId(supabase, user.id);

  const { data, error } = await supabase
    .from("mood_checkins")
    .upsert(
      {
        ...(coupleId ? { couple_id: coupleId } : {}),
        person_key: personKey,
        mood_key: parsed.data.mood_key as CheckinMood,
        note: parsed.data.note,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: coupleId ? "couple_id,person_key" : "person_key" }
    )
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not save check-in" };
  revalidatePath("/dates");
  return { data: data as MoodCheckinRow };
}
