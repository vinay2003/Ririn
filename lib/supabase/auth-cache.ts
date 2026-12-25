import "server-only";
import { cache } from "react";
import { createClient, isSupabaseConfigured } from "./server";

/**
 * Per-request cached auth lookup so layout + page + server helpers
 * verify the Supabase JWT only once per RSC render.
 */
export const getCachedUser = cache(async () => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ?? null;
});
