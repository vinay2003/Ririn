"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentCoupleId } from "@/lib/supabase/couple";
import {
  getCoupleProfileFromEmail,
  getCoupleStoragePrefix,
  resolvePersonFromEmail,
} from "@/lib/author";
import { isSafeStoragePath, logSecurityEvent } from "@/lib/security";
import { sendPushToPerson } from "@/lib/push";
import { inferCountryFromCoords, type CountryCode } from "@/lib/delivery-apps";
import type {
  DreamItemRow,
  LoveCouponRow,
  LoveCouponStatus,
  PartnerPreferencesRow,
  SignedTreatOrder,
  TreatOrderRow,
  TreatOrderStatus,
} from "@/lib/types";

const SIGNED_TTL = 60 * 60 * 24;

function maskAndSignOrders(
  rows: TreatOrderRow[],
  viewer: "vinay" | "ririn",
  urlMap: Map<string, string>
): SignedTreatOrder[] {
  return rows.map((row) => {
    const isRevealed =
      row.status === "delivered" ||
      row.status === "loved" ||
      !row.is_mystery ||
      row.from_person === viewer;

    if (!isRevealed) {
      return {
        ...row,
        item_title: "",
        note: "",
        platform: "",
        amount_label: "",
        signedPhotoUrl: "",
        isMaskedForViewer: true,
      };
    }

    return {
      ...row,
      signedPhotoUrl: row.photo_path ? urlMap.get(row.photo_path) ?? "" : "",
      isMaskedForViewer: false,
    };
  });
}

async function signTreatOrders(
  rows: TreatOrderRow[],
  viewer: "vinay" | "ririn"
): Promise<SignedTreatOrder[]> {
  if (rows.length === 0) return [];
  const visiblePaths = rows
    .filter((r) => {
      const revealed =
        r.status === "delivered" ||
        r.status === "loved" ||
        !r.is_mystery ||
        r.from_person === viewer;
      return revealed && Boolean(r.photo_path);
    })
    .map((r) => r.photo_path as string);

  const urlMap = new Map<string, string>();
  if (visiblePaths.length > 0) {
    const supabase = await createClient();
    const { data } = await supabase.storage
      .from("memories")
      .createSignedUrls(visiblePaths, SIGNED_TTL);
    if (data) {
      for (const item of data) {
        if (item.path && item.signedUrl) urlMap.set(item.path, item.signedUrl);
      }
    }
  }

  return maskAndSignOrders(rows, viewer, urlMap);
}

export interface TreatsPagePayload {
  orders: SignedTreatOrder[];
  coupons: LoveCouponRow[];
  preferences: Record<"vinay" | "ririn", PartnerPreferencesRow>;
  partnerCountryHint: CountryCode;
  partnerPlaceHint: string;
  currentPerson: "vinay" | "ririn";
  foodVouchers: Pick<DreamItemRow, "id" | "title" | "region" | "voucher_from" | "note">[];
}

function emptyPrefs(person: "vinay" | "ririn"): PartnerPreferencesRow {
  return {
    person_key: person,
    country_code: person === "ririn" ? "ID" : "IN",
    fav_food_drinks: "",
    diet_spice_note: person === "ririn" ? "Halal friendly" : "",
    wishlist_gifts: "",
    sizes_colors: "",
    delivery_note: "",
    updated_at: new Date().toISOString(),
  };
}

export async function listTreatsDataAction(): Promise<{
  data?: TreatsPagePayload;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const currentPerson = resolvePersonFromEmail(user.email);
  const partnerKey: "vinay" | "ririn" = currentPerson === "vinay" ? "ririn" : "vinay";

  const [
    { data: orderRows, error: ordErr },
    { data: couponRows },
    { data: prefRows },
    { data: locRows },
    { data: voucherRows },
  ] = await Promise.all([
    supabase
      .from("treat_orders")
      .select("*")
      .order("order_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("love_coupons")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(150),
    supabase.from("partner_preferences").select("*").limit(10),
    supabase
      .from("shared_locations")
      .select("person_key, lat, lng, place_label")
      .eq("person_key", partnerKey)
      .limit(1),
    supabase
      .from("dream_items")
      .select("id, title, region, voucher_from, note")
      .eq("category", "food_dish")
      .eq("is_done", false)
      .not("voucher_from", "is", null)
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  if (ordErr) return { error: ordErr.message };

  const prefsMap: Record<"vinay" | "ririn", PartnerPreferencesRow> = {
    vinay: emptyPrefs("vinay"),
    ririn: emptyPrefs("ririn"),
  };
  for (const row of prefRows ?? []) {
    if (row.person_key === "vinay" || row.person_key === "ririn") {
      prefsMap[row.person_key] = row as PartnerPreferencesRow;
    }
  }

  let partnerCountryHint: CountryCode =
    (prefsMap[partnerKey].country_code?.toUpperCase() as CountryCode) ||
    (partnerKey === "ririn" ? "ID" : "IN");
  let partnerPlaceHint = "";

  const partnerLoc = locRows?.[0];
  if (partnerLoc) {
    const inferred = inferCountryFromCoords(partnerLoc.lat, partnerLoc.lng);
    if (inferred) partnerCountryHint = inferred;
    partnerPlaceHint = partnerLoc.place_label ?? "";
  }

  const rawOrders = (orderRows ?? []) as TreatOrderRow[];
  const mergedOrders = [...rawOrders];
  // After migration 0019, RLS hides undelivered mystery rows directly; fetch safe metadata stubs.
  try {
    const { data: stubs } = await supabase.rpc(
      "list_mystery_treat_stubs" as never
    );
    if (Array.isArray(stubs)) {
      const seen = new Set(rawOrders.map((r) => r.id));
      for (const s of stubs as Array<Record<string, unknown>>) {
        const id = String(s.id ?? "");
        if (!id || seen.has(id)) continue;
        mergedOrders.push({
          id,
          from_person: s.from_person === "ririn" ? "ririn" : "vinay",
          to_person: s.to_person === "ririn" ? "ririn" : "vinay",
          country_code: String(s.country_code ?? "ID"),
          platform: "",
          item_title: "",
          note: "",
          amount_label: "",
          status: String(s.status ?? "ordered") as TreatOrderStatus,
          is_mystery: true,
          order_date: String(s.order_date ?? ""),
          dream_item_id: null,
          photo_path: null,
          gallery_photo_id: null,
          reply_note: "",
          reply_emoji: "",
          replied_at: null,
          created_at: String(s.created_at ?? ""),
          updated_at: String(s.updated_at ?? ""),
        });
      }
      mergedOrders.sort((a, b) => b.order_date.localeCompare(a.order_date));
    }
  } catch {
    // Migration 0019 not applied yet — server-side masking still protects mystery rows
  }

  const orders = await signTreatOrders(mergedOrders, currentPerson);

  return {
    data: {
      orders,
      coupons: (couponRows ?? []) as LoveCouponRow[],
      preferences: prefsMap,
      partnerCountryHint,
      partnerPlaceHint,
      currentPerson,
      foodVouchers: (voucherRows ?? []) as Pick<
        DreamItemRow,
        "id" | "title" | "region" | "voucher_from" | "note"
      >[],
    },
  };
}

const createTreatOrderSchema = z.object({
  from_person: z.enum(["vinay", "ririn"]).optional(),
  to_person: z.enum(["vinay", "ririn"]).optional(),
  country_code: z.string().trim().min(2).max(4).default("ID"),
  platform: z.string().trim().max(60).default(""),
  item_title: z.string().trim().min(1, "Item name is required").max(140),
  note: z.string().trim().max(500).default(""),
  amount_label: z.string().trim().max(40).default(""),
  status: z
    .enum(["planned", "ordered", "on_the_way", "delivered", "loved"])
    .default("ordered"),
  is_mystery: z.boolean().default(false),
  order_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  dream_item_id: z.string().uuid().nullable().optional(),
});

export async function createTreatOrderAction(
  input: z.input<typeof createTreatOrderSchema>
): Promise<{ data?: SignedTreatOrder; error?: string }> {
  const parsed = createTreatOrderSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid order" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const currentPerson = resolvePersonFromEmail(user.email);
  const fromPerson = parsed.data.from_person ?? currentPerson;
  const toPerson =
    parsed.data.to_person ?? (fromPerson === "vinay" ? "ririn" : "vinay");
  const todayIso = new Date().toISOString().slice(0, 10);

  const { data, error } = await supabase
    .from("treat_orders")
    .insert({
      from_person: fromPerson,
      to_person: toPerson,
      country_code: parsed.data.country_code.toUpperCase(),
      platform: parsed.data.platform,
      item_title: parsed.data.item_title,
      note: parsed.data.note,
      amount_label: parsed.data.amount_label,
      status: parsed.data.status,
      is_mystery: parsed.data.is_mystery,
      order_date: parsed.data.order_date ?? todayIso,
      dream_item_id: parsed.data.dream_item_id ?? null,
      created_by: user.id,
    })
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Could not save order" };
  }

  const profile = getCoupleProfileFromEmail(user.email);
  const fromName = fromPerson === "ririn" ? profile.wifeName : profile.husbandName;
  const isHiddenMystery =
    parsed.data.is_mystery &&
    parsed.data.status !== "delivered" &&
    parsed.data.status !== "loved";
  await sendPushToPerson(toPerson, {
    title: isHiddenMystery ? "Mystery surprise incoming! 🎁" : "New surprise for you 🎁",
    body: isHiddenMystery
      ? `${fromName} just arranged a secret treat for you.`
      : `${fromName} ordered: ${parsed.data.item_title}`,
    url: "/treats",
    tag: "treat-order",
  });

  revalidatePath("/treats");
  revalidatePath("/", "layout");
  const [signed] = await signTreatOrders([data as TreatOrderRow], currentPerson);
  return { data: signed };
}

export async function updateTreatOrderAction(
  id: string,
  input: z.input<typeof createTreatOrderSchema>
): Promise<{ data?: SignedTreatOrder; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  const parsed = createTreatOrderSchema.safeParse(input);
  if (!validId.success || !parsed.success) {
    return { error: "Invalid order data" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const currentPerson = resolvePersonFromEmail(user.email);
  const fromPerson = parsed.data.from_person ?? currentPerson;
  const toPerson =
    parsed.data.to_person ?? (fromPerson === "vinay" ? "ririn" : "vinay");

  const { data, error } = await supabase
    .from("treat_orders")
    .update({
      from_person: fromPerson,
      to_person: toPerson,
      country_code: parsed.data.country_code.toUpperCase(),
      platform: parsed.data.platform,
      item_title: parsed.data.item_title,
      note: parsed.data.note,
      amount_label: parsed.data.amount_label,
      status: parsed.data.status,
      is_mystery: parsed.data.is_mystery,
      order_date: parsed.data.order_date ?? new Date().toISOString().slice(0, 10),
      updated_at: new Date().toISOString(),
    })
    .eq("id", validId.data)
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not update order" };

  revalidatePath("/treats");
  revalidatePath("/", "layout");
  const [signed] = await signTreatOrders([data as TreatOrderRow], currentPerson);
  return { data: signed };
}

export async function updateTreatOrderStatusAction(
  id: string,
  status: TreatOrderStatus
): Promise<{ data?: SignedTreatOrder; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  const validStatus = z
    .enum(["planned", "ordered", "on_the_way", "delivered", "loved"])
    .safeParse(status);
  if (!validId.success || !validStatus.success) {
    return { error: "Invalid status" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const currentPerson = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("treat_orders")
    .update({
      status: validStatus.data,
      updated_at: new Date().toISOString(),
    })
    .eq("id", validId.data)
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not update status" };

  revalidatePath("/treats");
  revalidatePath("/", "layout");
  const [signed] = await signTreatOrders([data as TreatOrderRow], currentPerson);
  return { data: signed };
}

export async function saveTreatReplyAction(
  id: string,
  replyEmoji: string,
  replyNote: string
): Promise<{ data?: SignedTreatOrder; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const currentPerson = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("treat_orders")
    .update({
      reply_emoji: replyEmoji.trim().slice(0, 16),
      reply_note: replyNote.trim().slice(0, 500),
      replied_at: new Date().toISOString(),
      status: "loved",
      updated_at: new Date().toISOString(),
    })
    .eq("id", validId.data)
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not save reply" };

  revalidatePath("/treats");
  revalidatePath("/", "layout");
  const [signed] = await signTreatOrders([data as TreatOrderRow], currentPerson);
  return { data: signed };
}

export async function toggleTreatMysteryAction(
  id: string,
  isMystery: boolean
): Promise<{ data?: SignedTreatOrder; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const currentPerson = resolvePersonFromEmail(user.email);

  const { data, error } = await supabase
    .from("treat_orders")
    .update({
      is_mystery: isMystery,
      updated_at: new Date().toISOString(),
    })
    .eq("id", validId.data)
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not update" };

  revalidatePath("/treats");
  const [signed] = await signTreatOrders([data as TreatOrderRow], currentPerson);
  return { data: signed };
}

export async function createTreatPhotoUploadUrlAction(
  ext: string
): Promise<{ path?: string; token?: string; error?: string }> {
  const parsed = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^(jpg|jpeg|png|webp)$/)
    .safeParse(ext);
  if (!parsed.success) return { error: "Unsupported format" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const cleanExt = parsed.data === "jpeg" ? "jpg" : parsed.data;
  const path = `${getCoupleStoragePrefix(user.email, "treats")}${crypto.randomUUID()}.${cleanExt}`;
  const { data, error } = await supabase.storage
    .from("memories")
    .createSignedUploadUrl(path);

  if (error || !data) {
    return { error: error?.message ?? "Could not prepare upload" };
  }
  return { path: data.path, token: data.token };
}

export async function attachTreatPhotoAction(
  id: string,
  storagePath: string
): Promise<{ signedPhotoUrl?: string; galleryPhotoId?: string | null; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) {
    return { error: "Invalid input" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const treatsPrefix = getCoupleStoragePrefix(user.email, "treats");
  if (!isSafeStoragePath(storagePath, treatsPrefix)) {
    logSecurityEvent("storage.invalid_path", { table: "treat_orders" });
    return { error: "Invalid input" };
  }

  const authorKey = resolvePersonFromEmail(user.email);

  const { data: existing } = await supabase
    .from("treat_orders")
    .select("photo_path, gallery_photo_id, item_title, order_date")
    .eq("id", validId.data)
    .single();

  // Auto-sync unboxing photo into `/gallery` (`public.photos`)!
  let galleryPhotoId: string | null = existing?.gallery_photo_id ?? null;
  const caption = existing?.item_title
    ? `🎁 ${existing.item_title}`
    : "🎁 Surprise treat";

  if (galleryPhotoId) {
    await supabase
      .from("photos")
      .update({ storage_path: storagePath, caption })
      .eq("id", galleryPhotoId);
  } else {
    const { data: newPhoto } = await supabase
      .from("photos")
      .insert({
        storage_path: storagePath,
        caption,
        taken_on: existing?.order_date ?? new Date().toISOString().slice(0, 10),
        author_key: authorKey,
        created_by: user.id,
      })
      .select("id")
      .single();
    galleryPhotoId = newPhoto?.id ?? null;
  }

  const { error } = await supabase
    .from("treat_orders")
    .update({
      photo_path: storagePath,
      gallery_photo_id: galleryPhotoId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", validId.data);

  if (error) return { error: error.message };

  if (existing?.photo_path && existing.photo_path !== storagePath) {
    void supabase.storage.from("memories").remove([existing.photo_path]);
  }

  const { data: signed } = await supabase.storage
    .from("memories")
    .createSignedUrl(storagePath, SIGNED_TTL);

  revalidatePath("/treats");
  revalidatePath("/gallery");
  revalidatePath("/", "layout");
  return { signedPhotoUrl: signed?.signedUrl ?? "", galleryPhotoId };
}

export async function deleteTreatOrderAction(
  id: string
): Promise<{ ok?: boolean; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) return { error: "Invalid ID" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data: existing } = await supabase
    .from("treat_orders")
    .select("photo_path, gallery_photo_id")
    .eq("id", validId.data)
    .single();

  if (existing?.photo_path && !existing.gallery_photo_id) {
    await supabase.storage.from("memories").remove([existing.photo_path]);
  }

  const { error } = await supabase
    .from("treat_orders")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };

  revalidatePath("/treats");
  revalidatePath("/", "layout");
  return { ok: true };
}

const preferencesSchema = z.object({
  person_key: z.enum(["vinay", "ririn"]),
  country_code: z.string().trim().min(2).max(4),
  fav_food_drinks: z.string().trim().max(600).default(""),
  diet_spice_note: z.string().trim().max(400).default(""),
  wishlist_gifts: z.string().trim().max(600).default(""),
  sizes_colors: z.string().trim().max(400).default(""),
  delivery_note: z.string().trim().max(500).default(""),
});

export async function savePartnerPreferencesAction(
  input: z.input<typeof preferencesSchema>
): Promise<{ data?: PartnerPreferencesRow; error?: string }> {
  const parsed = preferencesSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid preferences" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const coupleId = await getCurrentCoupleId(supabase, user.id);

  const { data, error } = await supabase
    .from("partner_preferences")
    .upsert(
      {
        ...(coupleId ? { couple_id: coupleId } : {}),
        person_key: parsed.data.person_key,
        country_code: parsed.data.country_code.toUpperCase(),
        fav_food_drinks: parsed.data.fav_food_drinks,
        diet_spice_note: parsed.data.diet_spice_note,
        wishlist_gifts: parsed.data.wishlist_gifts,
        sizes_colors: parsed.data.sizes_colors,
        delivery_note: parsed.data.delivery_note,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: coupleId ? "couple_id,person_key" : "person_key" }
    )
    .select()
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Could not save preferences" };
  }

  revalidatePath("/treats");
  return { data: data as PartnerPreferencesRow };
}

// ── LOVE COUPONS WALLET ─────────────────────────────────────────────────────

const createCouponSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(400).default(""),
  emoji: z.string().trim().max(16).default("🎟️"),
  from_person: z.enum(["vinay", "ririn"]).optional(),
});

export async function createLoveCouponAction(
  input: z.input<typeof createCouponSchema>
): Promise<{ data?: LoveCouponRow; error?: string }> {
  const parsed = createCouponSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid coupon" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const fromPerson = parsed.data.from_person ?? resolvePersonFromEmail(user.email);
  const toPerson: "vinay" | "ririn" = fromPerson === "vinay" ? "ririn" : "vinay";

  const { data, error } = await supabase
    .from("love_coupons")
    .insert({
      title: parsed.data.title,
      description: parsed.data.description,
      emoji: parsed.data.emoji || "🎟️",
      from_person: fromPerson,
      to_person: toPerson,
      created_by: user.id,
    })
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not create coupon" };
  revalidatePath("/treats");
  return { data: data as LoveCouponRow };
}

export async function updateLoveCouponStatusAction(
  id: string,
  status: LoveCouponStatus,
  redeemNote = ""
): Promise<{ data?: LoveCouponRow; error?: string }> {
  const validId = z.string().uuid().safeParse(id);
  const validStatus = z.enum(["available", "redeemed", "completed"]).safeParse(status);
  if (!validId.success || !validStatus.success) return { error: "Invalid coupon update" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const payload: {
    status: LoveCouponStatus;
    redeemed_at?: string | null;
    redeem_note?: string;
  } = { status: validStatus.data };
  if (validStatus.data === "redeemed") {
    payload.redeemed_at = new Date().toISOString();
    payload.redeem_note = redeemNote.trim().slice(0, 300);
  }
  if (validStatus.data === "available") {
    payload.redeemed_at = null;
    payload.redeem_note = "";
  }

  const { data, error } = await supabase
    .from("love_coupons")
    .update(payload)
    .eq("id", validId.data)
    .select()
    .single();

  if (error || !data) return { error: error?.message ?? "Could not update coupon" };
  revalidatePath("/treats");
  return { data: data as LoveCouponRow };
}

export async function deleteLoveCouponAction(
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
    .from("love_coupons")
    .delete()
    .eq("id", validId.data);

  if (error) return { error: error.message };
  revalidatePath("/treats");
  return { ok: true };
}
