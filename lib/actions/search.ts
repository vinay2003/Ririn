"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { resolvePersonFromEmail } from "@/lib/author";

export interface SearchHit {
  id: string;
  kind: "diary" | "moment" | "japan" | "watch" | "treat" | "reminder" | "coupon";
  title: string;
  subtitle: string;
  href: string;
}

const querySchema = z.string().trim().min(1).max(80);

function sanitizeLikePattern(raw: string): string {
  // Escape LIKE wildcards and strip PostgREST filter-syntax characters
  return raw.replace(/[%_\\,()]/g, " ").trim().slice(0, 60);
}

export async function searchMemoriesAction(
  rawQuery: string
): Promise<{ hits: SearchHit[]; error?: string }> {
  const parsed = querySchema.safeParse(rawQuery);
  if (!parsed.success) return { hits: [] };

  const cleaned = sanitizeLikePattern(parsed.data);
  if (!cleaned) return { hits: [] };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { hits: [], error: "Unauthorized" };

  const viewer = resolvePersonFromEmail(user.email);
  const pattern = `%${cleaned}%`;

  const [diary, moments, dreams, watch, treats, reminders, coupons] =
    await Promise.all([
      supabase
        .from("diary_entries")
        .select("id, title, entry_date")
        .or(`title.ilike.${pattern},body.ilike.${pattern}`)
        .limit(5),
      supabase
        .from("life_moments")
        .select("id, title, emoji, moment_date")
        .or(`title.ilike.${pattern},story.ilike.${pattern}`)
        .limit(5),
      supabase
        .from("dream_items")
        .select("id, title, region, category")
        .or(`title.ilike.${pattern},region.ilike.${pattern},note.ilike.${pattern}`)
        .limit(5),
      supabase
        .from("watchlist_items")
        .select("id, title, media_type")
        .ilike("title", pattern)
        .limit(4),
      supabase
        .from("treat_orders")
        .select("id, item_title, platform, status, is_mystery, from_person, order_date")
        .ilike("item_title", pattern)
        .limit(4),
      supabase
        .from("couple_reminders")
        .select("id, title, emoji, remind_date")
        .ilike("title", pattern)
        .limit(4),
      supabase
        .from("love_coupons")
        .select("id, title, emoji")
        .ilike("title", pattern)
        .limit(4),
    ]);

  const hits: SearchHit[] = [];

  for (const e of diary.data ?? []) {
    hits.push({
      id: `d-${e.id}`,
      kind: "diary",
      title: e.title,
      subtitle: e.entry_date,
      href: "/diary",
    });
  }
  for (const m of moments.data ?? []) {
    hits.push({
      id: `m-${m.id}`,
      kind: "moment",
      title: `${m.emoji} ${m.title}`,
      subtitle: m.moment_date,
      href: "/journey",
    });
  }
  for (const dr of dreams.data ?? []) {
    hits.push({
      id: `j-${dr.id}`,
      kind: "japan",
      title: dr.title,
      subtitle: dr.region || dr.category,
      href: "/japan",
    });
  }
  for (const w of watch.data ?? []) {
    hits.push({
      id: `w-${w.id}`,
      kind: "watch",
      title: w.title,
      subtitle: w.media_type,
      href: "/dates?tab=watch",
    });
  }
  for (const tr of treats.data ?? []) {
    // Respect Mystery Surprise lock — never leak undelivered surprise titles via search!
    const revealed =
      tr.status === "delivered" ||
      tr.status === "loved" ||
      !tr.is_mystery ||
      tr.from_person === viewer;
    if (!revealed) continue;
    hits.push({
      id: `t-${tr.id}`,
      kind: "treat",
      title: tr.item_title,
      subtitle: `${tr.order_date}${tr.platform ? ` · ${tr.platform}` : ""}`,
      href: "/treats",
    });
  }
  for (const r of reminders.data ?? []) {
    hits.push({
      id: `r-${r.id}`,
      kind: "reminder",
      title: `${r.emoji} ${r.title}`,
      subtitle: r.remind_date,
      href: "/journey",
    });
  }
  for (const c of coupons.data ?? []) {
    hits.push({
      id: `c-${c.id}`,
      kind: "coupon",
      title: `${c.emoji} ${c.title}`,
      subtitle: "Love Coupon",
      href: "/treats",
    });
  }

  return { hits };
}
