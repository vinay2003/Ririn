import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export interface CoupleAvatars {
  vinay: string;
  ririn: string;
}

const AVATAR_PATHS = ["avatars/vinay.jpg", "avatars/ririn.jpg"] as const;
const AVATAR_URL_TTL = 60 * 60 * 24; // 24 hours

/**
 * Fetches signed private URLs for Vinay & Ririn avatars from the private "memories" bucket.
 * Cached per request via React cache() so layouts and pages share one call.
 */
export const getSignedAvatars = cache(async (): Promise<CoupleAvatars> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.storage
      .from("memories")
      .createSignedUrls([...AVATAR_PATHS], AVATAR_URL_TTL);

    if (error || !data) {
      return { vinay: "", ririn: "" };
    }

    const byPath = new Map<string, string>();
    for (const item of data) {
      if (item.path && item.signedUrl) {
        byPath.set(item.path, item.signedUrl);
      }
    }

    return {
      vinay: byPath.get("avatars/vinay.jpg") ?? "",
      ririn: byPath.get("avatars/ririn.jpg") ?? "",
    };
  } catch {
    return { vinay: "", ririn: "" };
  }
});
