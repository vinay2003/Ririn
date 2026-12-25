"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentCoupleId } from "@/lib/supabase/couple";
import { getCoupleProfileFromEmail, resolvePersonFromEmail } from "@/lib/author";
import { sendPushToPerson } from "@/lib/push";
import type { SleepState, SleepStatusRow, TimeCapsuleRow } from "@/lib/types";

export interface MagicBarState {
  todayCount: number;
  lastPulseFrom: "vinay" | "ririn" | null;
  lastPulseAt: string | null;
  sleep: Record<"vinay" | "ririn", SleepStatusRow>;
}

function defaultSleep(person: "vinay" | "ririn"): SleepStatusRow {
  return {
    person_key: person,
    state: "awake",
    updated_at: new Date().toISOString(),
  };
}

export async function getMagicBarStateAction(): Promise<{
  data?: MagicBarState;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [{ count }, { data: latestRows }, { data: sleepRows }] =
    await Promise.all([
      supabase
        .from("love_pulses")
        .select("id", { count: "exact", head: true })
        .gte("created_at", startOfDay.toISOString()),
      supabase
        .from("love_pulses")
        .select("from_person, created_at")
        .order("created_at", { ascending: false })
        .limit(1),
      supabase.from("sleep_status").select("*"),
    ]);

  const sleepMap: Record<"vinay" | "ririn", SleepStatusRow> = {
    vinay: defaultSleep("vinay"),
    ririn: defaultSleep("ririn"),
  };
  for (const row of sleepRows ?? []) {
    if (row.person_key === "vinay" || row.person_key === "ririn") {
      sleepMap[row.person_key] = row as SleepStatusRow;
    }
  }

  return {
    data: {
      todayCount: count ?? 0,
      lastPulseFrom: (latestRows?.[0]?.from_person as "vinay" | "ririn") ?? null,
      lastPulseAt: latestRows?.[0]?.created_at ?? null,
      sleep: sleepMap,
    },
  };
}

export async function sendLovePulseAction(
  message = ""
): Promise<{ todayCount?: number; fromPerson?: "vinay" | "ririn"; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const fromPerson = resolvePersonFromEmail(user.email);
  const toPerson: "vinay" | "ririn" = fromPerson === "vinay" ? "ririn" : "vinay";

  const { error } = await supabase.from("love_pulses").insert({
    from_person: fromPerson,
    to_person: toPerson,
    message: message.trim().slice(0, 120),
    created_by: user.id,
  });

  if (error) return { error: error.message };

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const { count } = await supabase
    .from("love_pulses")
    .select("id", { count: "exact", head: true })
    .gte("created_at", startOfDay.toISOString());

  const profile = getCoupleProfileFromEmail(user.email);
  const fromName = fromPerson === "ririn" ? profile.wifeName : profile.husbandName;
  const cleanMsg = message.trim().slice(0, 120);
  await sendPushToPerson(toPerson, {
    title: "Thinking of you 💛",
    body: cleanMsg
      ? `${fromName}: "${cleanMsg}"`
      : `${fromName} sent you a warm pulse right now.`,
    url: "/",
    tag: "love-pulse",
  });

  return { todayCount: count ?? 1, fromPerson };
}

export async function setSleepStateAction(
  state: SleepState
): Promise<{ data?: SleepStatusRow; error?: string }> {
  const valid = z.enum(["awake", "sleepy", "asleep"]).safeParse(state);
  if (!valid.success) return { error: "Invalid state" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const personKey = resolvePersonFromEmail(user.email);
  const coupleId = await getCurrentCoupleId(supabase, user.id);

  const { data, error } = await supabase
    .from("sleep_status")
    .upsert(
      {
        ...(coupleId ? { couple_id: coupleId } : {}),
        person_key: personKey,
        state: valid.data,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: coupleId ? "couple_id,person_key" : "person_key" }
    )
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not update lamp" };
  return { data: data as SleepStatusRow };
}

// ── TIME CAPSULE LETTERS ────────────────────────────────────────────────────

function maskCapsulesForViewer(
  rows: TimeCapsuleRow[],
  viewer: "vinay" | "ririn"
): TimeCapsuleRow[] {
  const todayIso = new Date().toISOString().slice(0, 10);
  return rows.map((row) => {
    const isUnlocked = todayIso >= row.unlock_date;
    const isLockedForViewer = !isUnlocked && row.from_person !== viewer;
    if (isLockedForViewer) {
      return {
        ...row,
        body: "",
        isLockedForViewer: true,
      };
    }
    return {
      ...row,
      isLockedForViewer: false,
    };
  });
}

export async function listTimeCapsulesAction(): Promise<{
  data?: TimeCapsuleRow[];
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const viewer = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("time_capsules")
    .select("*")
    .order("unlock_date", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) return { error: error.message };
  const visibleRows = (data ?? []) as TimeCapsuleRow[];
  const merged = [...visibleRows];

  // After migration 0019, RLS hides sealed recipient rows directly; fetch safe metadata stubs.
  try {
    const { data: stubs } = await supabase.rpc(
      "list_sealed_capsule_stubs" as never
    );
    if (Array.isArray(stubs)) {
      const seen = new Set(visibleRows.map((r) => r.id));
      for (const s of stubs as Array<Record<string, unknown>>) {
        const id = String(s.id ?? "");
        if (!id || seen.has(id)) continue;
        merged.push({
          id,
          title: String(s.title ?? ""),
          body: "",
          unlock_date: String(s.unlock_date ?? ""),
          seal_emoji: String(s.seal_emoji ?? "💌"),
          from_person: s.from_person === "ririn" ? "ririn" : "vinay",
          to_person: s.to_person === "ririn" ? "ririn" : "vinay",
          opened_at: (s.opened_at as string | null) ?? null,
          created_at: String(s.created_at ?? ""),
          isLockedForViewer: true,
        });
      }
      merged.sort((a, b) => a.unlock_date.localeCompare(b.unlock_date));
    }
  } catch {
    // Migration 0019 not applied yet — server-side masking still protects body
  }

  return { data: maskCapsulesForViewer(merged, viewer) };
}

const createCapsuleSchema = z.object({
  title: z.string().trim().min(1).max(140),
  body: z.string().trim().min(1).max(4000),
  unlock_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  seal_emoji: z.string().trim().max(16).default("💌"),
});

export async function createTimeCapsuleAction(
  input: z.input<typeof createCapsuleSchema>
): Promise<{ data?: TimeCapsuleRow; error?: string }> {
  const parsed = createCapsuleSchema.safeParse(input);
  if (!parsed.success) return { error: "Please fill title, letter, and unlock date." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const fromPerson = resolvePersonFromEmail(user.email);
  const toPerson: "vinay" | "ririn" = fromPerson === "vinay" ? "ririn" : "vinay";

  const { data, error } = await supabase
    .from("time_capsules")
    .insert({
      title: parsed.data.title,
      body: parsed.data.body,
      unlock_date: parsed.data.unlock_date,
      seal_emoji: parsed.data.seal_emoji || "💌",
      from_person: fromPerson,
      to_person: toPerson,
      created_by: user.id,
    })
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not seal capsule" };

  revalidatePath("/dates");
  const [masked] = maskCapsulesForViewer([data as TimeCapsuleRow], fromPerson);
  return { data: masked };
}

export async function markTimeCapsuleOpenedAction(
  id: string
): Promise<{ data?: TimeCapsuleRow; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const viewer = resolvePersonFromEmail(user.email);
  const { data: existing } = await supabase
    .from("time_capsules")
    .select("*")
    .eq("id", validId.data)
    .single();

  if (!existing) return { error: "Capsule not found" };

  const todayIso = new Date().toISOString().slice(0, 10);
  if (todayIso < existing.unlock_date && existing.from_person !== viewer) {
    return { error: "This letter is still sealed until its unlock date 💛" };
  }

  if (existing.opened_at) {
    return { data: maskCapsulesForViewer([existing as TimeCapsuleRow], viewer)[0] };
  }

  const { data, error } = await supabase
    .from("time_capsules")
    .update({ opened_at: new Date().toISOString() })
    .eq("id", validId.data)
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not open capsule" };
  revalidatePath("/dates");
  return { data: maskCapsulesForViewer([data as TimeCapsuleRow], viewer)[0] };
}

export async function deleteTimeCapsuleAction(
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
    .from("time_capsules")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/dates");
  return { ok: true };
}
