import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { COUPLE_PROFILES, type CoupleKey } from "@/lib/author";

export interface CoupleAvatars {
  vinay: string;
  ririn: string;
}

const AVATAR_URL_TTL = 60 * 60 * 24; // 24 hours

/**
 * Fetches signed private URLs for the active couple's avatars from "memories".
 * Couple #1 uses legacy `avatars/*.jpg`, Couple #2 uses `couples/vin-may/avatars/*.jpg`.
 */
export const getSignedAvatars = cache(
  async (coupleKey: CoupleKey = "vinay-ririn"): Promise<CoupleAvatars> => {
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

      return {
        vinay: byPath.get(vinayPath) ?? "",
        ririn: byPath.get(ririnPath) ?? "",
      };
    } catch {
      return { vinay: "", ririn: "" };
    }
  }
);
