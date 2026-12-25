"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  getCoupleStoragePrefix,
  resolveCoupleKeyFromEmail,
  resolvePersonFromEmail,
  type CouplePerson,
} from "@/lib/author";
import { invalidateAvatarCache } from "@/lib/avatars";

const AVATAR_URL_TTL = 60 * 60 * 24;

function getMyAvatarPath(email: string | undefined): {
  slot: CouplePerson;
  path: string;
} {
  const slot = resolvePersonFromEmail(email);
  const path = `${getCoupleStoragePrefix(email, "avatars")}${slot}.jpg`;
  return { slot, path };
}

export async function createAvatarUploadUrlAction(): Promise<{
  path?: string;
  token?: string;
  slot?: CouplePerson;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { slot, path } = getMyAvatarPath(user.email);
  const { data, error } = await supabase.storage
    .from("memories")
    .createSignedUploadUrl(path, { upsert: true });

  if (error || !data) {
    return { error: error?.message ?? "Could not prepare avatar upload" };
  }

  return { path: data.path, token: data.token, slot };
}

export async function refreshMyAvatarUrlAction(): Promise<{
  url?: string;
  slot?: CouplePerson;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { slot, path } = getMyAvatarPath(user.email);
  const { data, error } = await supabase.storage
    .from("memories")
    .createSignedUrl(path, AVATAR_URL_TTL);

  if (error || !data?.signedUrl) {
    return { error: error?.message ?? "Could not load avatar URL" };
  }

  invalidateAvatarCache(resolveCoupleKeyFromEmail(user.email));
  revalidatePath("/", "layout");
  return { url: `${data.signedUrl}&v=${Date.now()}`, slot };
}

export async function removeMyAvatarAction(): Promise<{
  ok?: boolean;
  slot?: CouplePerson;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { slot, path } = getMyAvatarPath(user.email);
  const { error } = await supabase.storage.from("memories").remove([path]);
  if (error) {
    return { error: error.message };
  }

  invalidateAvatarCache(resolveCoupleKeyFromEmail(user.email));
  revalidatePath("/", "layout");
  return { ok: true, slot };
}
