import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { COUPLE_PROFILES, type CoupleKey } from "@/lib/author";

export interface CoupleAvatars {
  vinay: string;
  ririn: string;
}

const AVATAR_URL_TTL = 60 * 60 * 24; // 24 hours signed URL lifetime
const AVATAR_CACHE_MS = 15 * 60 * 1000; // 15 min in-memory cache (saves Storage API RTT per nav)

const avatarUrlCache = new Map<
  CoupleKey,
  { value: CoupleAvatars; expiresAt: number }
>();

export function invalidateAvatarCache(coupleKey: CoupleKey): void {
  avatarUrlCache.delete(coupleKey);
}

/**
 * Fetches signed private URLs for the active couple's avatars from "memories".
 * Strictly isolated per coupleKey. Cached 15 min server-side (well inside 24h TTL).
 */
export const getSignedAvatars = cache(
  async (coupleKey: CoupleKey = "vinay-ririn"): Promise<CoupleAvatars> => {
    const hit = avatarUrlCache.get(coupleKey);
    if (hit && hit.expiresAt > Date.now()) {
      return hit.value;
    }

    try {
      const prefix = `${COUPLE_PROFILES[coupleKey].storagePrefix}avatars/`;
      const vinayPath = `${prefix}vinay.jpg`;
      const ririnPath = `${prefix}ririn.jpg`;

      const supabase = await createClient();
      const { data, error } = await supabase.storage
        .from("memories")
        .createSignedUrls([vinayPath, ririnPath], AVATAR_URL_TTL);

      if (error || !data) {
        return { vinay: "", ririn: "" };
      }

      const byPath = new Map<string, string>();
      for (const item of data) {
        if (item.path && item.signedUrl) {
          byPath.set(item.path, item.signedUrl);
        }
      }

      const result: CoupleAvatars = {
        vinay: byPath.get(vinayPath) ?? "",
        ririn: byPath.get(ririnPath) ?? "",
      };
      avatarUrlCache.set(coupleKey, {
        value: result,
        expiresAt: Date.now() + AVATAR_CACHE_MS,
      });
      return result;
    } catch {
      return { vinay: "", ririn: "" };
    }
  }
);
