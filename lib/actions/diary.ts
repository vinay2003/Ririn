"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCoupleProfileFromEmail, resolvePersonFromEmail } from "@/lib/author";
import { sendPushToPerson } from "@/lib/push";
import { isValidReactionEmoji } from "@/lib/emojis";
import { attachPhotoEngagement, signPhotoRows } from "@/lib/actions/photos";
import {
  type DiaryEntry,
  type DiaryEntryWithPhotos,
  type EntryComment,
  type EntryReaction,
  type SignedPhoto,
} from "@/lib/types";

const diarySchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  body: z.string().trim().min(1, "Body is required").max(10000),
  mood: z.string().trim().min(1).max(32),
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  language: z.enum(["id", "en", "tl"]),
});

const idSchema = z.string().uuid();

export async function createDiaryEntryAction(
  input: z.infer<typeof diarySchema>
): Promise<{ data?: DiaryEntry; error?: string }> {
  const parsed = diarySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);
  const { data, error } = await supabase
    .from("diary_entries")
    .insert({
      title: parsed.data.title,
      body: parsed.data.body,
      mood: parsed.data.mood,
      entry_date: parsed.data.entry_date,
      language: parsed.data.language === "tl" ? "en" : parsed.data.language,
      created_by: user.id,
      author_key: authorKey,
    })
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  // Non-blocking consent-based push nudge to partner
  const profile = getCoupleProfileFromEmail(user.email);
  const fromName = authorKey === "ririn" ? profile.wifeName : profile.husbandName;
  const toPerson: "vinay" | "ririn" = authorKey === "vinay" ? "ririn" : "vinay";
  void sendPushToPerson(toPerson, {
    title: `${fromName} wrote a new note 💛`,
    body: parsed.data.title.slice(0, 120),
    url: "/diary",
    tag: "new-diary-entry",
  }).catch(() => {});

  revalidatePath("/");
  revalidatePath("/diary");
  return { data };
}

export async function updateDiaryEntryAction(
  id: string,
  input: z.infer<typeof diarySchema>
): Promise<{ data?: DiaryEntry; error?: string }> {
  const validId = idSchema.safeParse(id);
  const parsed = diarySchema.safeParse(input);
  if (!validId.success || !parsed.success) {
    return { error: "Invalid input" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data, error } = await supabase
    .from("diary_entries")
    .update({
      title: parsed.data.title,
      body: parsed.data.body,
      mood: parsed.data.mood,
      entry_date: parsed.data.entry_date,
      language: parsed.data.language === "tl" ? "en" : parsed.data.language,
    })
    .eq("id", validId.data)
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/diary");
  return { data };
}

export async function deleteDiaryEntryAction(
  id: string
): Promise<{ ok?: boolean; error?: string }> {
  const validId = idSchema.safeParse(id);
  if (!validId.success) {
    return { error: "Invalid ID" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("diary_entries")
    .delete()
    .eq("id", validId.data);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/diary");
  revalidatePath("/gallery");
  return { ok: true };
}

/**
 * Attaches reactions & comments to diary entries in 2 parallel queries.
 */
export async function attachEntryEngagement(
  entries: DiaryEntryWithPhotos[]
): Promise<DiaryEntryWithPhotos[]> {
  if (entries.length === 0) return [];
  const supabase = await createClient();
  const ids = entries.map((e) => e.id);

  try {
    const [{ data: rxRows }, { data: cmRows }] = await Promise.all([
      supabase
        .from("entry_reactions")
        .select("id, entry_id, emoji, author_key, created_at")
        .in("entry_id", ids)
        .order("created_at", { ascending: true }),
      supabase
        .from("entry_comments")
        .select("id, entry_id, body, author_key, created_at")
        .in("entry_id", ids)
        .order("created_at", { ascending: true }),
    ]);

    const rxByEntry = new Map<string, EntryReaction[]>();
    for (const r of (rxRows ?? []) as EntryReaction[]) {
      const list = rxByEntry.get(r.entry_id) ?? [];
      list.push(r);
      rxByEntry.set(r.entry_id, list);
    }

    const cmByEntry = new Map<string, EntryComment[]>();
    for (const c of (cmRows ?? []) as EntryComment[]) {
      const list = cmByEntry.get(c.entry_id) ?? [];
      list.push(c);
      cmByEntry.set(c.entry_id, list);
    }

    return entries.map((e) => ({
      ...e,
      reactions: rxByEntry.get(e.id) ?? [],
      comments: cmByEntry.get(e.id) ?? [],
    }));
  } catch {
    return entries.map((e) => ({ ...e, reactions: [], comments: [] }));
  }
}

export async function toggleEntryReactionAction(
  entryId: string,
  emoji: string
): Promise<{
  action?: "added" | "removed";
  reaction?: EntryReaction;
  author_key?: "vinay" | "ririn";
  error?: string;
}> {
  const validId = idSchema.safeParse(entryId);
  if (!validId.success || !isValidReactionEmoji(emoji)) {
    return { error: "Invalid reaction" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const authorKey = resolvePersonFromEmail(user.email);

  const { data: existing } = await supabase
    .from("entry_reactions")
    .select("id")
    .eq("entry_id", validId.data)
    .eq("author_key", authorKey)
    .eq("emoji", emoji)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from("entry_reactions")
      .delete()
      .eq("id", existing.id);
    if (error) return { error: error.message };
    revalidatePath("/");
    revalidatePath("/diary");
    return { action: "removed", author_key: authorKey };
  }

  const { data, error } = await supabase
    .from("entry_reactions")
    .insert({
      entry_id: validId.data,
      emoji,
      author_key: authorKey,
      created_by: user.id,
    })
    .select("id, entry_id, emoji, author_key, created_at")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to react" };
  }

  revalidatePath("/");
  revalidatePath("/diary");
  return {
    action: "added",
    reaction: data as EntryReaction,
    author_key: authorKey,
  };
}

const entryCommentSchema = z.object({
  entry_id: z.string().uuid(),
  body: z.string().trim().min(1, "Comment cannot be empty").max(800),
});

export async function addEntryCommentAction(
  entryId: string,
  body: string
): Promise<{ data?: EntryComment; error?: string }> {
  const parsed = entryCommentSchema.safeParse({ entry_id: entryId, body });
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
    .from("entry_comments")
    .insert({
      entry_id: parsed.data.entry_id,
      body: parsed.data.body,
      author_key: authorKey,
      created_by: user.id,
    })
    .select("id, entry_id, body, author_key, created_at")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Failed to add comment" };
  }

  // Non-blocking consent-based push nudge for new diary comment
  const profile = getCoupleProfileFromEmail(user.email);
  const fromName = authorKey === "ririn" ? profile.wifeName : profile.husbandName;
  const toPerson: "vinay" | "ririn" = authorKey === "vinay" ? "ririn" : "vinay";
  void sendPushToPerson(toPerson, {
    title: `${fromName} commented on a note 💬`,
    body: parsed.data.body.slice(0, 120),
    url: "/diary",
    tag: "new-diary-comment",
  }).catch(() => {});

  revalidatePath("/");
  revalidatePath("/diary");
  return { data: data as EntryComment };
}

export async function deleteEntryCommentAction(
  commentId: string
): Promise<{ ok?: boolean; error?: string }> {
  const validId = idSchema.safeParse(commentId);
  if (!validId.success) return { error: "Invalid comment" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("entry_comments")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };

  revalidatePath("/");
  revalidatePath("/diary");
  return { ok: true };
}

export async function loadMoreDiaryEntriesAction(
  offset: number,
  limit = 30
): Promise<{ data?: DiaryEntryWithPhotos[]; total?: number; error?: string }> {
  const safeOffset = Math.max(0, Math.floor(Number.isFinite(offset) ? offset : 0));
  const safeLimit = Math.min(50, Math.max(1, Math.floor(Number.isFinite(limit) ? limit : 30)));

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data: entries, count, error } = await supabase
    .from("diary_entries")
    .select("*", { count: "exact" })
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    .range(safeOffset, safeOffset + safeLimit - 1);

  if (error) return { error: error.message };
  if (!entries || entries.length === 0) {
    return { data: [], total: count ?? safeOffset };
  }

  const entryIds = entries.map((e) => e.id);
  const { data: photos } = await supabase
    .from("photos")
    .select("*")
    .in("entry_id", entryIds)
    .order("created_at", { ascending: false });

  const signedPhotos: SignedPhoto[] =
    photos && photos.length > 0
      ? await attachPhotoEngagement(await signPhotoRows(photos))
      : [];

  const byEntry = new Map<string, SignedPhoto[]>();
  for (const p of signedPhotos) {
    if (!p.entry_id) continue;
    const list = byEntry.get(p.entry_id) ?? [];
    list.push(p);
    byEntry.set(p.entry_id, list);
  }

  const rawEntries: DiaryEntryWithPhotos[] = entries.map((entry) => ({
    ...entry,
    photos: byEntry.get(entry.id) ?? [],
  }));
  const enriched = await attachEntryEngagement(rawEntries);
  return { data: enriched, total: count ?? safeOffset + enriched.length };
}
