"use server";

import { createClient } from "@/lib/supabase/server";
import { resolvePersonFromEmail } from "@/lib/author";
import { listTimeCapsulesAction } from "@/lib/actions/magic";
import type {
  MoodCheckinRow,
  TimeCapsuleRow,
} from "@/lib/types";

export interface OnThisDayMemory {
  id: string;
  kind: "entry" | "photo";
  title: string;
  snippet: string;
  date: string;
  matchType: "yearly" | "monthly";
  href: "/diary" | "/gallery";
}

export interface DelightSummaryPayload {
  onThisDay: OnThisDayMemory[];
  partnerMood: MoodCheckinRow | null;
  capsules: TimeCapsuleRow[];
  todayIso: string;
}

export async function getDelightSummaryAction(): Promise<{
  data?: DelightSummaryPayload;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const currentPerson = resolvePersonFromEmail(user.email);
  const partnerKey: "vinay" | "ririn" =
    currentPerson === "vinay" ? "ririn" : "vinay";

  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const monthDay = todayIso.slice(5, 10); // MM-DD
  const dayOfMonth = todayIso.slice(8, 10); // DD

  const [{ data: entries }, { data: photos }, { data: moodRows }, capsulesRes] =
    await Promise.all([
      supabase
        .from("diary_entries")
        .select("id, title, body, entry_date")
        .order("entry_date", { ascending: false })
        .limit(120),
      supabase
        .from("photos")
        .select("id, caption, taken_on, created_at")
        .order("created_at", { ascending: false })
        .limit(120),
      supabase
        .from("mood_checkins")
        .select("*")
        .eq("person_key", partnerKey)
        .limit(1),
      listTimeCapsulesAction(),
    ]);

  const yearlyHits: OnThisDayMemory[] = [];
  const monthlyHits: OnThisDayMemory[] = [];

  for (const e of entries ?? []) {
    if (!e.entry_date || e.entry_date === todayIso) continue;
    if (e.entry_date.slice(5, 10) === monthDay) {
      yearlyHits.push({
        id: `e-${e.id}`,
        kind: "entry",
        title: e.title,
        snippet: (e.body ?? "").slice(0, 90),
        date: e.entry_date,
        matchType: "yearly",
        href: "/diary",
      });
    } else if (e.entry_date.slice(8, 10) === dayOfMonth && monthlyHits.length < 3) {
      monthlyHits.push({
        id: `e-${e.id}`,
        kind: "entry",
        title: e.title,
        snippet: (e.body ?? "").slice(0, 90),
        date: e.entry_date,
        matchType: "monthly",
        href: "/diary",
      });
    }
  }

  for (const p of photos ?? []) {
    const pDate = p.taken_on ?? (p.created_at ?? "").slice(0, 10);
    if (!pDate || pDate === todayIso) continue;
    if (pDate.slice(5, 10) === monthDay) {
      yearlyHits.push({
        id: `p-${p.id}`,
        kind: "photo",
        title: p.caption || "Saved memory photo",
        snippet: pDate,
        date: pDate,
        matchType: "yearly",
        href: "/gallery",
      });
    } else if (pDate.slice(8, 10) === dayOfMonth && monthlyHits.length < 4) {
      monthlyHits.push({
        id: `p-${p.id}`,
        kind: "photo",
        title: p.caption || "Saved memory photo",
        snippet: pDate,
        date: pDate,
        matchType: "monthly",
        href: "/gallery",
      });
    }
  }

  const onThisDay = (yearlyHits.length > 0 ? yearlyHits : monthlyHits).slice(0, 4);
  const partnerMood = (moodRows?.[0] as MoodCheckinRow | undefined) ?? null;

  // Surface sealed or ready-to-open capsules (newest/soonest first, max 3)
  const allCapsules = capsulesRes.data ?? [];
  const upcomingCapsules = allCapsules
    .filter((c) => !c.opened_at || c.unlock_date >= todayIso)
    .slice(0, 3);

  return {
    data: {
      onThisDay,
      partnerMood,
      capsules: upcomingCapsules,
      todayIso,
    },
  };
}
