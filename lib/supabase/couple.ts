import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

/**
 * Resolves the authenticated user's active couple_id from public.couple_members.
 * Returns null if migrations 0017/0018 are not applied yet.
 */
export async function getCurrentCoupleId(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<string | null> {
  try {
    const { data } = await supabase
      .from("couple_members")
      .select("couple_id")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();
    return data?.couple_id ?? null;
  } catch {
    return null;
  }
}
