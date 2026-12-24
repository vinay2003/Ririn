"use server";

import { createClient } from "@/lib/supabase/server";
import { resolvePersonFromEmail } from "@/lib/author";

export interface BackupPayload {
  exportedAt: string;
  exportedBy: "vinay" | "ririn";
  app: "Our Little Space";
  diaryEntries: Array<{
    title: string;
    body: string;
    mood: string;
    entry_date: string;
    author_key: string | null;
  }>;
  lifeMoments: Array<{
    chapter: string;
    title: string;
    story: string;
    moment_date: string;
    emoji: string;
  }>;
  reminders: Array<{
    title: string;
    note: string;
    remind_date: string;
    remind_time: string;
    repeat_rule: string;
  }>;
  japanAndFood: Array<{
    category: string;
    region: string;
    title: string;
    note: string;
    halal_friendly: boolean;
    is_done: boolean;
  }>;
  watchlist: Array<{
    title: string;
    media_type: string;
    status: string;
    rating: number | null;
    memory_note: string;
  }>;
  treatOrders: Array<{
    from_person: string;
    to_person: string;
    item_title: string;
    note: string;
    order_date: string;
    status: string;
  }>;
  loveCoupons: Array<{
    title: string;
    description: string;
    from_person: string;
    to_person: string;
    status: string;
  }>;
  timeCapsules: Array<{
    title: string;
    body: string;
    unlock_date: string;
    from_person: string;
    locked: boolean;
  }>;
  countdowns: Array<{
    title: string;
    target_date: string;
    emoji: string;
    is_yearly: boolean;
  }>;
}

export async function exportMemoriesBackupAction(): Promise<{
  data?: BackupPayload;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const viewer = resolvePersonFromEmail(user.email);
  const todayIso = new Date().toISOString().slice(0, 10);

  const [
    diary,
    moments,
    reminders,
    dreams,
    watch,
    treats,
    coupons,
    capsules,
    countdowns,
  ] = await Promise.all([
    supabase
      .from("diary_entries")
      .select("title, body, mood, entry_date, author_key")
      .order("entry_date", { ascending: true })
      .limit(500),
    supabase
      .from("life_moments")
      .select("chapter, title, story, moment_date, emoji")
      .order("moment_date", { ascending: true })
      .limit(500),
    supabase
      .from("couple_reminders")
      .select("title, note, remind_date, remind_time, repeat_rule")
      .order("remind_date", { ascending: true })
      .limit(200),
    supabase
      .from("dream_items")
      .select("category, region, title, note, halal_friendly, is_done")
      .order("created_at", { ascending: true })
      .limit(300),
    supabase
      .from("watchlist_items")
      .select("title, media_type, status, rating, memory_note")
      .order("created_at", { ascending: true })
      .limit(300),
    supabase
      .from("treat_orders")
      .select("from_person, to_person, item_title, note, order_date, status, is_mystery")
      .order("order_date", { ascending: true })
      .limit(300),
    supabase
      .from("love_coupons")
      .select("title, description, from_person, to_person, status")
      .order("created_at", { ascending: true })
      .limit(200),
    supabase
      .from("time_capsules")
      .select("title, body, unlock_date, from_person")
      .order("unlock_date", { ascending: true })
      .limit(200),
    supabase
      .from("couple_countdowns")
      .select("title, target_date, emoji, is_yearly")
      .order("target_date", { ascending: true })
      .limit(100),
  ]);

  return {
    data: {
      exportedAt: new Date().toISOString(),
      exportedBy: viewer,
      app: "Our Little Space",
      diaryEntries: diary.data ?? [],
      lifeMoments: moments.data ?? [],
      reminders: reminders.data ?? [],
      japanAndFood: dreams.data ?? [],
      watchlist: watch.data ?? [],
      // Respect Mystery Surprise lock even in backups!
      treatOrders: (treats.data ?? []).map((t) => {
        const revealed =
          t.status === "delivered" ||
          t.status === "loved" ||
          !t.is_mystery ||
          t.from_person === viewer;
        return {
          from_person: t.from_person,
          to_person: t.to_person,
          item_title: revealed ? t.item_title : "[Mystery Surprise — Sealed]",
          note: revealed ? t.note : "",
          order_date: t.order_date,
          status: t.status,
        };
      }),
      loveCoupons: coupons.data ?? [],
      // Respect sealed Time Capsule lock even in backups!
      timeCapsules: (capsules.data ?? []).map((c) => {
        const locked = todayIso < c.unlock_date && c.from_person !== viewer;
        return {
          title: c.title,
          body: locked ? "[Sealed until unlock date]" : c.body,
          unlock_date: c.unlock_date,
          from_person: c.from_person,
          locked,
        };
      }),
      countdowns: countdowns.data ?? [],
    },
  };
}
