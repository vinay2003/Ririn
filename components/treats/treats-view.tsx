"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { motion } from "framer-motion";
import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  Heart,
  Lock,
  MapPin,
  MessageCircleHeart,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  Ticket,
  Trash2,
  Truck,
  Utensils,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { compressImageFile } from "@/lib/image-compression";
import {
  DELIVERY_COUNTRIES,
  QUICK_GIFT_IDEAS,
  TREAT_STATUS_ORDER,
  getCountryDeliveryConfig,
  type CountryCode,
} from "@/lib/delivery-apps";
import {
  attachTreatPhotoAction,
  createLoveCouponAction,
  createTreatOrderAction,
  createTreatPhotoUploadUrlAction,
  deleteLoveCouponAction,
  deleteTreatOrderAction,
  listTreatsDataAction,
  savePartnerPreferencesAction,
  saveTreatReplyAction,
  toggleTreatMysteryAction,
  updateLoveCouponStatusAction,
  updateTreatOrderAction,
  updateTreatOrderStatusAction,
  type TreatsPagePayload,
} from "@/lib/actions/treats";
import type {
  LoveCouponRow,
  LoveCouponStatus,
  PartnerPreferencesRow,
  SignedTreatOrder,
  TreatOrderStatus,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useAvatars, useCoupleProfile } from "@/components/avatar-context";
import { cn, formatFriendlyDate } from "@/lib/utils";

type TreatsTab = "launcher" | "orders" | "coupons" | "wishlist";
type OrderFilter = "all" | "active" | "done" | "to_ririn" | "to_vinay";

const REPLY_EMOJIS = ["💛", "🥹", "😍", "🙏", "🤤"] as const;
const COUPON_EMOJIS = ["🎟️", "🍜", "🧋", "🎬", "🌙", "💆", "☕", "💐", "🍰"] as const;

const NEXT_STATUS: Partial<Record<TreatOrderStatus, TreatOrderStatus>> = {
  planned: "ordered",
  ordered: "on_the_way",
  on_the_way: "delivered",
  delivered: "loved",
};

function StatusIcon({
  status,
  className,
}: {
  status: TreatOrderStatus;
  className?: string;
}) {
  if (status === "planned") return <Sparkles className={className} />;
  if (status === "ordered") return <ShoppingBag className={className} />;
  if (status === "on_the_way") return <Truck className={className} />;
  if (status === "delivered") return <Package className={className} />;
  return <Heart className={className} />;
}

export function TreatsView({
  initialData,
}: {
  initialData: TreatsPagePayload;
}) {
  const { lang, dict } = useLanguage();
  const avatars = useAvatars();
  const profile = useCoupleProfile();
  const nameOf = React.useCallback(
    (p: "vinay" | "ririn" | null | undefined) =>
      p === "ririn" ? profile.wifeName : profile.husbandName,
    [profile.husbandName, profile.wifeName]
  );
  const currentPerson = initialData.currentPerson;
  const partnerKey: "vinay" | "ririn" =
    currentPerson === "vinay" ? "ririn" : "vinay";
  const partnerName = nameOf(partnerKey);

  const [tab, setTab] = useState<TreatsTab>("launcher");
  const [orders, setOrders] = useState<SignedTreatOrder[]>(initialData.orders);
  const [coupons, setCoupons] = useState<LoveCouponRow[]>(initialData.coupons);
  const [prefs, setPrefs] = useState<
    Record<"vinay" | "ririn", PartnerPreferencesRow>
  >(initialData.preferences);

  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(
    initialData.partnerCountryHint
  );
  const [giftQuery, setGiftQuery] = useState("");
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteCouponId, setConfirmDeleteCouponId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [liveReady, setLiveReady] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingPhotoOrderId = useRef<string | null>(null);
  const channelRef = useRef<ReturnType<
    ReturnType<typeof createBrowserClient>["channel"]
  > | null>(null);

  // Add / Edit order dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [fromPerson, setFromPerson] = useState<"vinay" | "ririn">(
    currentPerson
  );
  const [countryCode, setCountryCode] = useState<CountryCode>(
    initialData.partnerCountryHint
  );
  const [platform, setPlatform] = useState("");
  const [itemTitle, setItemTitle] = useState("");
  const [amountLabel, setAmountLabel] = useState("");
  const [note, setNote] = useState("");
  const [orderDate, setOrderDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [status, setStatus] = useState<TreatOrderStatus>("ordered");
  const [isMystery, setIsMystery] = useState(false);
  const [dreamItemId, setDreamItemId] = useState<string | null>(null);

  // Reply / thank-you dialog state
  const [replyOrderId, setReplyOrderId] = useState<string | null>(null);
  const [replyEmoji, setReplyEmoji] = useState("💛");
  const [replyNote, setReplyNote] = useState("");

  // Coupon create dialog state
  const [couponDialogOpen, setCouponDialogOpen] = useState(false);
  const [couponTitle, setCouponTitle] = useState("");
  const [couponDesc, setCouponDesc] = useState("");
  const [couponEmoji, setCouponEmoji] = useState("🎟️");

  const [isPending, startTransition] = useTransition();

  // Preferences draft state
  const [editingPrefPerson, setEditingPrefPerson] = useState<
    "vinay" | "ririn"
  >(currentPerson);
  const [prefDrafts, setPrefDrafts] = useState(initialData.preferences);

  const refreshLive = useCallback(async (showToast = false) => {
    const res = await listTreatsDataAction();
    if (!res.data) return;
    setOrders(res.data.orders);
    setCoupons(res.data.coupons);
    setPrefs(res.data.preferences);
    if (showToast) toast.success(dict.treats.liveUpdated);
  }, [dict.treats.liveUpdated]);

  // Real-time broadcast sync between both phones
  const coupleProfile = useCoupleProfile();
  const treatsChannelName = `${coupleProfile.channelPrefix}-treats-room`;
  useEffect(() => {
    const supabase = createBrowserClient();
    const channel = supabase.channel(treatsChannelName, {
      config: { broadcast: { self: false } },
    });

    channel
      .on("broadcast", { event: "sync" }, () => {
        void refreshLive(true);
      })
      .subscribe((subStatus) => {
        setLiveReady(subStatus === "SUBSCRIBED");
      });

    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [refreshLive, treatsChannelName]);

  const emitSync = useCallback(() => {
    void channelRef.current?.send({
      type: "broadcast",
      event: "sync",
      payload: { by: currentPerson, at: Date.now() },
    });
  }, [currentPerson]);

  const countryConfig = useMemo(
    () => getCountryDeliveryConfig(selectedCountry),
    [selectedCountry]
  );

  const recipientForCountry: "vinay" | "ririn" =
    selectedCountry === (prefs[partnerKey].country_code?.toUpperCase() || "")
      ? partnerKey
      : selectedCountry === "ID"
      ? "ririn"
      : selectedCountry === "IN"
      ? "vinay"
      : partnerKey;

  const recipientDeliveryNote =
    prefs[recipientForCountry]?.delivery_note?.trim() ?? "";

  const latestOrder = orders[0] ?? null;
  const activeCount = orders.filter(
    (o) =>
      o.status === "planned" ||
      o.status === "ordered" ||
      o.status === "on_the_way"
  ).length;
  const deliveredCount = orders.filter(
    (o) => o.status === "delivered" || o.status === "loved"
  ).length;
  const availableCoupons = coupons.filter((c) => c.status === "available").length;

  const turnBannerText = useMemo(() => {
    if (!latestOrder) return dict.treats.turnEmpty;
    const fromName = nameOf(latestOrder.from_person);
    const toName = nameOf(latestOrder.to_person);
    if (latestOrder.from_person === partnerKey) {
      return dict.treats.turnYourTurn.replace("{name}", partnerName);
    }
    return dict.treats.turnPartnerTurn
      .replace("{from}", fromName)
      .replace("{to}", toName);
  }, [dict.treats, latestOrder, nameOf, partnerKey, partnerName]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter === "active") {
        return (
          o.status === "planned" ||
          o.status === "ordered" ||
          o.status === "on_the_way"
        );
      }
      if (orderFilter === "done") {
        return o.status === "delivered" || o.status === "loved";
      }
      if (orderFilter === "to_ririn") return o.to_person === "ririn";
      if (orderFilter === "to_vinay") return o.to_person === "vinay";
      return true;
    });
  }, [orderFilter, orders]);

  const openLogDialog = (opts?: {
    platform?: string;
    item?: string;
    country?: CountryCode;
    dreamId?: string | null;
    note?: string;
  }) => {
    setEditingOrderId(null);
    setFromPerson(currentPerson);
    setCountryCode(opts?.country ?? selectedCountry);
    setPlatform(opts?.platform ?? "");
    setItemTitle(opts?.item ?? giftQuery.trim());
    setAmountLabel("");
    setNote(opts?.note ?? "");
    setStatus("ordered");
    setIsMystery(false);
    setDreamItemId(opts?.dreamId ?? null);
    setOrderDate(new Date().toISOString().slice(0, 10));
    setDialogOpen(true);
  };

  const openEditDialog = (order: SignedTreatOrder) => {
    setEditingOrderId(order.id);
    setFromPerson(order.from_person);
    setCountryCode((order.country_code?.toUpperCase() as CountryCode) || "ID");
    setPlatform(order.platform ?? "");
    setItemTitle(order.item_title);
    setAmountLabel(order.amount_label ?? "");
    setNote(order.note ?? "");
    setOrderDate(order.order_date);
    setStatus(order.status);
    setIsMystery(order.is_mystery);
    setDreamItemId(order.dream_item_id);
    setDialogOpen(true);
  };

  const openReplyDialog = (order: SignedTreatOrder) => {
    setReplyOrderId(order.id);
    setReplyEmoji(order.reply_emoji || "💛");
    setReplyNote(order.reply_note || "");
  };

  const handleCopy = async (text: string) => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success(dict.common.copied);
    } catch {
      toast.error(dict.common.errorGeneric);
    }
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemTitle.trim()) return;
    const toPerson: "vinay" | "ririn" =
      fromPerson === "vinay" ? "ririn" : "vinay";

    startTransition(async () => {
      const payload = {
        from_person: fromPerson,
        to_person: toPerson,
        country_code: countryCode,
        platform,
        item_title: itemTitle.trim(),
        amount_label: amountLabel.trim(),
        note: note.trim(),
        status,
        is_mystery: isMystery,
        order_date: orderDate,
        dream_item_id: dreamItemId,
      };

      if (editingOrderId) {
        const res = await updateTreatOrderAction(editingOrderId, payload);
        if (res.error || !res.data) {
          toast.error(res.error ?? dict.common.errorGeneric);
          return;
        }
        setOrders((prev) =>
          prev.map((o) => (o.id === editingOrderId ? res.data! : o))
        );
        setDialogOpen(false);
        emitSync();
        toast.success(dict.treats.updatedOrder);
        return;
      }

      const res = await createTreatOrderAction(payload);
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setOrders((prev) => [res.data!, ...prev]);
      setDialogOpen(false);
      setGiftQuery("");
      setTab("orders");
      emitSync();
      toast.success(dict.treats.savedOrder);
    });
  };

  const handleAdvanceStatus = (order: SignedTreatOrder, next: TreatOrderStatus) => {
    startTransition(async () => {
      const res = await updateTreatOrderStatusAction(order.id, next);
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? res.data! : o))
      );
      emitSync();
      toast.success(`${dict.treats.status[next]} 💛`);
    });
  };

  const handleSaveReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyOrderId) return;
    startTransition(async () => {
      const res = await saveTreatReplyAction(replyOrderId, replyEmoji, replyNote);
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === replyOrderId ? res.data! : o))
      );
      setReplyOrderId(null);
      emitSync();
      toast.success(dict.treats.replySaved);
    });
  };

  const handleToggleMystery = (order: SignedTreatOrder) => {
    startTransition(async () => {
      const res = await toggleTreatMysteryAction(order.id, !order.is_mystery);
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? res.data! : o))
      );
      emitSync();
    });
  };

  const handleDeleteOrder = (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      setTimeout(() => {
        setConfirmDeleteId((cur) => (cur === id ? null : cur));
      }, 3000);
      return;
    }
    setConfirmDeleteId(null);
    startTransition(async () => {
      const res = await deleteTreatOrderAction(id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setOrders((prev) => prev.filter((o) => o.id !== id));
      emitSync();
      toast.success(dict.treats.deleteOrderToast);
    });
  };

  const triggerPhotoUpload = (orderId: string) => {
    pendingPhotoOrderId.current = orderId;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const orderId = pendingPhotoOrderId.current;
    e.target.value = "";
    if (!file || !orderId) return;

    setUploadingId(orderId);
    try {
      const compressed = await compressImageFile(file);
      const tokenRes = await createTreatPhotoUploadUrlAction(compressed.ext);
      if (tokenRes.error || !tokenRes.path || !tokenRes.token) {
        throw new Error(tokenRes.error ?? "Upload token failed");
      }
      const supabase = createBrowserClient();
      const { error: upErr } = await supabase.storage
        .from("memories")
        .uploadToSignedUrl(tokenRes.path, tokenRes.token, compressed.blob, {
          contentType: compressed.contentType,
        });
      if (upErr) throw upErr;

      const attachRes = await attachTreatPhotoAction(orderId, tokenRes.path);
      if (attachRes.error) throw new Error(attachRes.error);

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                photo_path: tokenRes.path!,
                gallery_photo_id: attachRes.galleryPhotoId ?? o.gallery_photo_id,
                signedPhotoUrl: attachRes.signedPhotoUrl ?? "",
              }
            : o
        )
      );
      emitSync();
      toast.success(dict.uploader.uploadDone);
    } catch {
      toast.error(dict.common.errorGeneric);
    } finally {
      setUploadingId(null);
      pendingPhotoOrderId.current = null;
    }
  };

  const handleSavePrefs = (person: "vinay" | "ririn") => {
    const draft = prefDrafts[person];
    startTransition(async () => {
      const res = await savePartnerPreferencesAction({
        person_key: person,
        country_code: draft.country_code || (person === "ririn" ? "ID" : "IN"),
        fav_food_drinks: draft.fav_food_drinks,
        diet_spice_note: draft.diet_spice_note,
        wishlist_gifts: draft.wishlist_gifts,
        sizes_colors: draft.sizes_colors,
        delivery_note: draft.delivery_note,
      });
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setPrefs((prev) => ({ ...prev, [person]: res.data! }));
      setPrefDrafts((prev) => ({ ...prev, [person]: res.data! }));
      // Keep Launcher country in sync immediately!
      if (person === partnerKey && res.data.country_code) {
        setSelectedCountry(res.data.country_code.toUpperCase() as CountryCode);
      }
      emitSync();
      toast.success(dict.treats.savedPrefs);
    });
  };

  const updateDraftField = (
    person: "vinay" | "ririn",
    field: keyof PartnerPreferencesRow,
    value: string
  ) => {
    setPrefDrafts((prev) => ({
      ...prev,
      [person]: { ...prev[person], [field]: value },
    }));
  };

  // Coupons actions
  const handleCreateCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponTitle.trim()) return;
    startTransition(async () => {
      const res = await createLoveCouponAction({
        title: couponTitle.trim(),
        description: couponDesc.trim(),
        emoji: couponEmoji,
        from_person: currentPerson,
      });
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setCoupons((prev) => [res.data!, ...prev]);
      setCouponTitle("");
      setCouponDesc("");
      setCouponDialogOpen(false);
      emitSync();
      toast.success(dict.common.savedToast);
    });
  };

  const handleCouponStatus = (id: string, next: LoveCouponStatus) => {
    startTransition(async () => {
      const res = await updateLoveCouponStatusAction(id, next);
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setCoupons((prev) => prev.map((c) => (c.id === id ? res.data! : c)));
      emitSync();
      if (next === "redeemed") toast.success(dict.treats.couponRedeemedToast);
    });
  };

  const handleDeleteCoupon = (id: string) => {
    if (confirmDeleteCouponId !== id) {
      setConfirmDeleteCouponId(id);
      setTimeout(() => {
        setConfirmDeleteCouponId((cur) => (cur === id ? null : cur));
      }, 3000);
      return;
    }
    setConfirmDeleteCouponId(null);
    startTransition(async () => {
      const res = await deleteLoveCouponAction(id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setCoupons((prev) => prev.filter((c) => c.id !== id));
      emitSync();
    });
  };

  const paymentBadge = (payment: "intl_card_ok" | "mixed" | "local_preferred") => {
    if (payment === "intl_card_ok") {
      return {
        label: dict.treats.paymentIntlOk,
        cls: "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
      };
    }
    if (payment === "mixed") {
      return {
        label: dict.treats.paymentMixed,
        cls: "border-amber-gold/45 bg-amber-gold/15 text-amber-800 dark:text-amber-300",
      };
    }
    return {
      label: dict.treats.paymentLocal,
      cls: "border-border bg-muted/60 text-muted-foreground",
    };
  };

  const categoryLabel = (cat: "instant" | "food" | "gifts") => {
    if (cat === "instant") return dict.treats.catInstant;
    if (cat === "food") return dict.treats.catFood;
    return dict.treats.catGifts;
  };

  return (
    <div className="pane-scroll page-scroll-pad h-full min-h-0 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="mx-auto max-w-7xl space-y-4">
        {/* Hero Card */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="rounded-3xl border border-amber-gold/40 bg-gradient-to-br from-paper-cream via-card to-paper p-5 shadow-paper sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-gold">
                  <Gift className="h-3.5 w-3.5" />
                  {dict.treats.eyebrow}
                </p>
                {liveReady && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <Wifi className="h-2.5 w-2.5" />
                    Live
                  </span>
                )}
              </div>
              <h1 className="font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {dict.treats.title}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {dict.treats.subtitle}
              </p>
            </div>
            <Button
              onClick={() => openLogDialog()}
              className="w-full shrink-0 rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90 sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              {dict.treats.addOrderBtn}
            </Button>
          </div>

          <div className="mt-4 flex flex-col gap-2.5 rounded-2xl border border-amber-gold/30 bg-paper-cream/75 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-xs font-medium text-foreground sm:text-sm">
              <span className="text-base">🎁</span>
              <span>{turnBannerText}</span>
            </p>
            <div className="flex shrink-0 flex-wrap items-center gap-3 text-[11px] font-semibold text-muted-foreground">
              <span>{orders.length} total</span>
              <span className="text-amber-gold">• {activeCount} active</span>
              <span className="text-emerald-600 dark:text-emerald-400">
                • {deliveredCount} done
              </span>
            </div>
          </div>
        </motion.section>

        {/* Main Section Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "launcher", label: dict.treats.tabLauncher, icon: Send },
              {
                key: "orders",
                label: `${dict.treats.tabOrders} (${orders.length})`,
                icon: Package,
              },
              {
                key: "coupons",
                label: `${dict.treats.tabCoupons} (${availableCoupons})`,
                icon: Ticket,
              },
              { key: "wishlist", label: dict.treats.tabWishlist, icon: Heart },
            ] as const
          ).map(({ key, label, icon: Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn(
                  "inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer",
                  active
                    ? "border-ink-fixed bg-ink-fixed text-cream-fixed shadow-sm"
                    : "border-border bg-card/85 text-foreground/80 hover:border-amber-gold/60 hover:bg-card"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        {/* ── TAB 1: COUNTRY-AWARE QUICK DELIVERY LAUNCHER ────────────────── */}
        {tab === "launcher" && (
          <div className="space-y-4">
            <div className="rounded-3xl border border-border bg-card/90 p-4 shadow-sm sm:p-5 space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {dict.treats.countryLabel}
                  </p>
                  {selectedCountry === initialData.partnerCountryHint && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-gold/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:text-amber-300">
                      <MapPin className="h-3 w-3" />
                      {dict.treats.gpsDetected}
                      {initialData.partnerPlaceHint
                        ? ` · ${initialData.partnerPlaceHint}`
                        : ""}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {DELIVERY_COUNTRIES.map((c) => {
                    const active = c.code === selectedCountry;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => setSelectedCountry(c.code)}
                        className={cn(
                          "inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                          active
                            ? "border-amber-gold bg-amber-gold/20 text-foreground font-semibold"
                            : "border-border bg-paper-cream/60 text-muted-foreground hover:border-amber-gold/50 hover:text-foreground"
                        )}
                      >
                        <span>{c.flag}</span>
                        <span>{lang === "id" ? c.nameId : c.nameEn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 rounded-2xl border border-border/80 bg-paper-cream/60 p-3.5">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={giftQuery}
                    onChange={(e) => setGiftQuery(e.target.value)}
                    placeholder={dict.treats.searchItemPlaceholder}
                    className="min-h-[42px] flex-1 rounded-xl border border-border bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground/70 focus:border-amber-gold focus:outline-none sm:text-sm"
                  />
                  <div className="flex shrink-0 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!giftQuery.trim()}
                      onClick={() => handleCopy(giftQuery)}
                      className="min-h-[42px] rounded-xl"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {dict.treats.copyItem}
                    </Button>
                    <Button
                      type="button"
                      variant="soft"
                      size="sm"
                      onClick={() => handleCopy(recipientDeliveryNote)}
                      disabled={!recipientDeliveryNote}
                      className="min-h-[42px] rounded-xl"
                      title={
                        recipientDeliveryNote || dict.treats.noDeliveryNoteYet
                      }
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      {dict.treats.copyDeliveryNote}
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] font-medium text-muted-foreground">
                    {dict.treats.quickIdeasLabel}:
                  </span>
                  {QUICK_GIFT_IDEAS.map((idea) => (
                    <button
                      key={idea.query}
                      type="button"
                      onClick={() => setGiftQuery(idea.query)}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground/85 transition-colors hover:border-amber-gold hover:bg-amber-gold/10 cursor-pointer"
                    >
                      <span>{idea.emoji}</span>
                      <span>{lang === "id" ? idea.labelId : idea.labelEn}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {countryConfig.apps.map((app) => {
                  const badge = paymentBadge(app.payment);
                  const targetUrl =
                    giftQuery.trim() && app.searchUrl
                      ? app.searchUrl(giftQuery)
                      : app.url;

                  return (
                    <div
                      key={app.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-paper-cream/55 p-4 transition-all hover:border-amber-gold/60 hover:shadow-sm"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 font-serif text-base font-bold text-foreground">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: app.accentHex }}
                              />
                              <span className="truncate">{app.name}</span>
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {categoryLabel(app.category)} · {app.bestFor}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-ink-fixed px-2.5 py-0.5 text-[10.5px] font-bold text-cream-fixed">
                            {app.speedLabel}
                          </span>
                        </div>

                        <p className="text-xs leading-relaxed text-foreground/80">
                          {lang === "id" ? app.taglineId : app.taglineEn}
                        </p>

                        <span
                          className={cn(
                            "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                            badge.cls
                          )}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <a
                          href={targetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink-fixed px-3 text-xs font-semibold text-cream-fixed transition-colors hover:bg-ink-fixed/90"
                        >
                          {dict.treats.openApp}
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            openLogDialog({
                              platform: app.name,
                              country: countryConfig.code,
                              item: giftQuery.trim(),
                            })
                          }
                          className="min-h-[38px] rounded-xl text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {lang === "id" ? "Catat" : "Log"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="rounded-2xl border border-dashed border-amber-gold/40 bg-amber-gold/10 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-foreground/80">
                {dict.treats.launcherNote}
              </p>
            </div>

            {initialData.foodVouchers.length > 0 && (
              <div className="rounded-3xl border border-border bg-card/90 p-4 shadow-sm sm:p-5 space-y-3">
                <p className="flex items-center gap-2 font-serif text-base font-bold text-foreground">
                  <Utensils className="h-4 w-4 text-amber-gold" />
                  {dict.treats.vouchersTitle}
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {initialData.foodVouchers.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-paper-cream/60 px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">
                          {v.title}
                        </p>
                        <p className="text-[10.5px] text-muted-foreground">
                          {v.region || "Food"} ·{" "}
                          {nameOf(v.voucher_from)} promised
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="soft"
                        size="sm"
                        onClick={() =>
                          openLogDialog({
                            item: v.title,
                            note: v.note,
                            dreamId: v.id,
                          })
                        }
                        className="shrink-0 rounded-full text-[11px]"
                      >
                        {dict.treats.turnIntoOrder}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: ORDER LOG & MYSTERY SURPRISES ────────────────────────── */}
        {tab === "orders" && (
          <div className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: "all", label: dict.game.filterAll },
                  { key: "active", label: dict.treats.status.on_the_way },
                  { key: "done", label: dict.treats.status.delivered },
                  { key: "to_ririn", label: `→ ${coupleProfile.wifeName}` },
                  { key: "to_vinay", label: `→ ${coupleProfile.husbandName}` },
                ] as const
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setOrderFilter(f.key)}
                  className={cn(
                    "min-h-[34px] rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                    orderFilter === f.key
                      ? "border-amber-gold bg-amber-gold/20 font-semibold text-foreground"
                      : "border-border bg-card/80 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredOrders.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-12 text-center">
                <p className="text-3xl">🎁</p>
                <p className="mt-2 font-serif text-lg font-semibold text-foreground">
                  {dict.treats.emptyOrdersTitle}
                </p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
                  {dict.treats.emptyOrdersDesc}
                </p>
                <Button
                  type="button"
                  onClick={() => openLogDialog()}
                  className="mt-4 rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
                >
                  <Plus className="h-4 w-4" />
                  {dict.treats.addOrderBtn}
                </Button>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {filteredOrders.map((order) => {
                  const stepIdx = TREAT_STATUS_ORDER.indexOf(order.status);
                  const nextStatus = NEXT_STATUS[order.status];
                  const fromName = nameOf(order.from_person);
                  const toName = nameOf(order.to_person);
                  const cInfo = getCountryDeliveryConfig(order.country_code);
                  const isSender = order.from_person === currentPerson;

                  return (
                    <article
                      key={order.id}
                      className="rounded-3xl border border-border bg-card/95 p-4 shadow-sm space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-gold/50 bg-paper-cream overflow-hidden text-xs font-bold">
                            {(order.from_person === "ririn"
                              ? avatars.ririn
                              : avatars.vinay) ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={
                                  order.from_person === "ririn"
                                    ? avatars.ririn
                                    : avatars.vinay
                                }
                                alt={fromName}
                                className="h-full w-full object-cover object-top"
                              />
                            ) : (
                              fromName[0]
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-foreground">
                              {fromName} → {toName} · {cInfo.flag}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {formatFriendlyDate(order.order_date, lang)}
                              {!order.isMaskedForViewer && order.platform
                                ? ` · ${order.platform}`
                                : ""}
                              {!order.isMaskedForViewer && order.amount_label
                                ? ` · ${order.amount_label}`
                                : ""}
                            </p>
                          </div>
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-gold/18 px-2.5 py-1 text-[10.5px] font-semibold text-amber-800 dark:text-amber-300">
                          <StatusIcon status={order.status} className="h-3 w-3" />
                          {dict.treats.status[order.status]}
                        </span>
                      </div>

                      {order.isMaskedForViewer ? (
                        <div className="rounded-2xl border border-dashed border-amber-gold/55 bg-gradient-to-br from-amber-gold/12 to-paper-cream p-4 text-center">
                          <Lock className="mx-auto h-5 w-5 text-amber-gold" />
                          <p className="mt-1.5 font-serif text-sm font-bold text-foreground">
                            {dict.treats.mysteryBoxTitle}
                          </p>
                          <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                            {dict.treats.mysteryBoxDesc}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <p className="font-serif text-lg font-bold leading-snug text-foreground">
                            {order.is_mystery && (
                              <span
                                title={dict.treats.mysteryLabel}
                                className="mr-1.5 inline-block text-sm"
                              >
                                🔒
                              </span>
                            )}
                            {order.item_title}
                          </p>
                          {order.note && (
                            <p className="rounded-xl bg-paper-cream/70 px-3 py-2 text-xs italic leading-relaxed text-foreground/85">
                              “{order.note}”
                            </p>
                          )}
                          {order.signedPhotoUrl && (
                            <div className="space-y-1">
                              <div className="overflow-hidden rounded-2xl border border-border">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={order.signedPhotoUrl}
                                  alt={order.item_title}
                                  className="max-h-56 w-full object-cover"
                                />
                              </div>
                              {order.gallery_photo_id && (
                                <p className="text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                                  ✓ {dict.treats.gallerySynced}
                                </p>
                              )}
                            </div>
                          )}
                          {(order.reply_note || order.reply_emoji) && (
                            <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2">
                              <span className="text-base leading-none">
                                {order.reply_emoji || "💛"}
                              </span>
                              <p className="text-xs leading-relaxed text-foreground/90">
                                <strong className="font-semibold">{toName}:</strong>{" "}
                                {order.reply_note || "Loved it!"}
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-5 gap-1">
                        {TREAT_STATUS_ORDER.map((st, idx) => (
                          <div
                            key={st}
                            title={dict.treats.status[st]}
                            className={cn(
                              "h-1.5 rounded-full transition-colors",
                              idx <= stepIdx ? "bg-amber-gold" : "bg-border"
                            )}
                          />
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {nextStatus && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleAdvanceStatus(order, nextStatus)}
                            className="rounded-full bg-ink-fixed text-[11px] text-cream-fixed hover:bg-ink-fixed/90"
                          >
                            <Check className="h-3 w-3" />
                            {dict.treats.advanceBtn} {dict.treats.status[nextStatus]}
                          </Button>
                        )}

                        {!order.isMaskedForViewer &&
                          (order.status === "delivered" ||
                            order.status === "loved") && (
                            <Button
                              type="button"
                              variant="soft"
                              size="sm"
                              onClick={() => openReplyDialog(order)}
                              className="rounded-full text-[11px]"
                            >
                              <MessageCircleHeart className="h-3 w-3" />
                              {dict.treats.replyBtn}
                            </Button>
                          )}

                        {!order.isMaskedForViewer && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={uploadingId === order.id}
                            onClick={() => triggerPhotoUpload(order.id)}
                            className="rounded-full text-[11px]"
                          >
                            <Camera className="h-3 w-3" />
                            {uploadingId === order.id
                              ? dict.uploader.uploading
                              : dict.treats.uploadProof}
                          </Button>
                        )}

                        {!order.isMaskedForViewer && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openEditDialog(order)}
                            className="rounded-full text-[11px]"
                            aria-label={dict.treats.editOrder}
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                        )}

                        {isSender &&
                          order.status !== "delivered" &&
                          order.status !== "loved" && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleToggleMystery(order)}
                              className="rounded-full text-[11px]"
                            >
                              {order.is_mystery ? (
                                <Eye className="h-3 w-3" />
                              ) : (
                                <EyeOff className="h-3 w-3" />
                              )}
                              {dict.treats.revealToggle}
                            </Button>
                          )}

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleDeleteOrder(order.id)}
                          className={cn(
                            "ml-auto rounded-full text-[11px]",
                            confirmDeleteId === order.id
                              ? "bg-rose-500/15 text-rose-600"
                              : "text-muted-foreground hover:text-rose-600"
                          )}
                        >
                          <Trash2 className="h-3 w-3" />
                          {confirmDeleteId === order.id
                            ? dict.game.deleteConfirmTap
                            : ""}
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 3: LOVE COUPONS WALLET ──────────────────────────────────── */}
        {tab === "coupons" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {availableCoupons} {dict.treats.couponAvailable.toLowerCase()}
              </p>
              <Button
                type="button"
                size="sm"
                onClick={() => setCouponDialogOpen(true)}
                className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
              >
                <Plus className="h-3.5 w-3.5" />
                {dict.treats.couponCreateBtn}
              </Button>
            </div>

            {coupons.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-12 text-center">
                <p className="text-3xl">🎟️</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {dict.treats.couponEmpty}
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {coupons.map((coupon) => {
                  const fromName = nameOf(coupon.from_person);
                  const toName = nameOf(coupon.to_person);
                  return (
                    <div
                      key={coupon.id}
                      className={cn(
                        "flex flex-col justify-between gap-3 rounded-3xl border-2 border-dashed p-4 transition-all",
                        coupon.status === "available"
                          ? "border-amber-gold/55 bg-gradient-to-br from-paper-cream via-card to-amber-gold/8"
                          : coupon.status === "redeemed"
                          ? "border-emerald-500/45 bg-emerald-500/6"
                          : "border-border bg-card/60 opacity-75"
                      )}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-2xl">{coupon.emoji}</span>
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                              coupon.status === "available"
                                ? "bg-amber-gold/20 text-amber-800 dark:text-amber-300"
                                : coupon.status === "redeemed"
                                ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            {coupon.status === "available"
                              ? dict.treats.couponAvailable
                              : coupon.status === "redeemed"
                              ? dict.treats.couponRedeemed
                              : dict.treats.couponCompleted}
                          </span>
                        </div>
                        <p className="font-serif text-base font-bold text-foreground">
                          {coupon.title}
                        </p>
                        {coupon.description && (
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {coupon.description}
                          </p>
                        )}
                        <p className="text-[10.5px] font-medium text-muted-foreground">
                          {fromName} → {toName}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        {coupon.status === "available" && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleCouponStatus(coupon.id, "redeemed")}
                            className="flex-1 rounded-full bg-ink-fixed text-[11px] text-cream-fixed hover:bg-ink-fixed/90"
                          >
                            {dict.treats.couponRedeem}
                          </Button>
                        )}
                        {coupon.status === "redeemed" && (
                          <Button
                            type="button"
                            variant="soft"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleCouponStatus(coupon.id, "completed")}
                            className="flex-1 rounded-full text-[11px]"
                          >
                            <Check className="h-3 w-3" />
                            {dict.treats.couponComplete}
                          </Button>
                        )}
                        {coupon.status === "completed" && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleCouponStatus(coupon.id, "available")}
                            className="flex-1 rounded-full text-[11px]"
                          >
                            <RotateCcw className="h-3 w-3" />
                            {dict.treats.couponReset}
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleDeleteCoupon(coupon.id)}
                          className={cn(
                            "rounded-full text-[11px]",
                            confirmDeleteCouponId === coupon.id
                              ? "bg-rose-500/15 text-rose-600"
                              : "text-muted-foreground hover:text-rose-600"
                          )}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 4: WISHLIST, PREFERENCES & DELIVERY NOTE ────────────────── */}
        {tab === "wishlist" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {dict.treats.prefsSubtitle}
              </p>
              <div className="flex shrink-0 rounded-full border border-border bg-card p-0.5">
                {(["ririn", "vinay"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setEditingPrefPerson(p)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                      editingPrefPerson === p
                        ? "bg-ink-fixed text-cream-fixed"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {p === "ririn"
                      ? `💛 ${coupleProfile.wifeName}`
                      : `🤍 ${coupleProfile.husbandName}`}
                  </button>
                ))}
              </div>
            </div>

            {([editingPrefPerson] as const).map((person) => {
              const draft = prefDrafts[person];
              const pName = nameOf(person);

              return (
                <div
                  key={person}
                  className="rounded-3xl border border-border bg-card/95 p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-serif text-xl font-bold text-foreground">
                      {person === "ririn"
                        ? `💛 ${coupleProfile.wifeName}'s Wishlist & Notes`
                        : `🤍 ${coupleProfile.husbandName}'s Wishlist & Notes`}
                    </h2>
                    {draft.delivery_note && (
                      <Button
                        type="button"
                        variant="soft"
                        size="sm"
                        onClick={() => handleCopy(draft.delivery_note)}
                        className="rounded-full text-xs"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {dict.treats.copyDeliveryNote}
                      </Button>
                    )}
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <label className="space-y-1.5 text-xs font-semibold text-foreground sm:col-span-2">
                      <span>{dict.treats.prefCountry}</span>
                      <select
                        value={draft.country_code || (person === "ririn" ? "ID" : "IN")}
                        onChange={(e) =>
                          updateDraftField(person, "country_code", e.target.value)
                        }
                        className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream/70 px-3 text-base font-normal text-foreground focus:border-amber-gold focus:outline-none sm:text-sm"
                      >
                        {DELIVERY_COUNTRIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {lang === "id" ? c.nameId : c.nameEn} ({c.code})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1.5 text-xs font-semibold text-foreground">
                      <span>{dict.treats.prefFavFood}</span>
                      <Textarea
                        rows={3}
                        value={draft.fav_food_drinks}
                        onChange={(e) =>
                          updateDraftField(person, "fav_food_drinks", e.target.value)
                        }
                        placeholder={dict.treats.prefFavFoodPh}
                        className="text-base font-normal sm:text-sm"
                      />
                    </label>

                    <label className="space-y-1.5 text-xs font-semibold text-foreground">
                      <span>{dict.treats.prefDiet}</span>
                      <Textarea
                        rows={3}
                        value={draft.diet_spice_note}
                        onChange={(e) =>
                          updateDraftField(person, "diet_spice_note", e.target.value)
                        }
                        placeholder={dict.treats.prefDietPh}
                        className="text-base font-normal sm:text-sm"
                      />
                    </label>

                    <label className="space-y-1.5 text-xs font-semibold text-foreground">
                      <span>{dict.treats.prefWishlist}</span>
                      <Textarea
                        rows={3}
                        value={draft.wishlist_gifts}
                        onChange={(e) =>
                          updateDraftField(person, "wishlist_gifts", e.target.value)
                        }
                        placeholder={dict.treats.prefWishlistPh}
                        className="text-base font-normal sm:text-sm"
                      />
                    </label>

                    <label className="space-y-1.5 text-xs font-semibold text-foreground">
                      <span>{dict.treats.prefSizes}</span>
                      <Textarea
                        rows={3}
                        value={draft.sizes_colors}
                        onChange={(e) =>
                          updateDraftField(person, "sizes_colors", e.target.value)
                        }
                        placeholder={dict.treats.prefSizesPh}
                        className="text-base font-normal sm:text-sm"
                      />
                    </label>

                    <label className="space-y-1.5 text-xs font-semibold text-foreground sm:col-span-2">
                      <span>{dict.treats.prefDelivery}</span>
                      <Textarea
                        rows={2}
                        value={draft.delivery_note}
                        onChange={(e) =>
                          updateDraftField(person, "delivery_note", e.target.value)
                        }
                        placeholder={dict.treats.prefDeliveryPh}
                        className="text-base font-normal sm:text-sm"
                      />
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleSavePrefs(person)}
                      className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
                    >
                      <Check className="h-4 w-4" />
                      {dict.treats.savePrefs} ({pName})
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Order Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editingOrderId ? dict.treats.editFormTitle : dict.treats.formTitle}
            </DialogTitle>
            <DialogDescription>{dict.treats.formDesc}</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitOrder} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold">
                <span>{dict.treats.fieldFrom}</span>
                <select
                  value={fromPerson}
                  onChange={(e) =>
                    setFromPerson(e.target.value as "vinay" | "ririn")
                  }
                  className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base font-normal sm:text-sm"
                >
                  <option value="vinay">{`${coupleProfile.husbandName} → ${coupleProfile.wifeName}`}</option>
                  <option value="ririn">{`${coupleProfile.wifeName} → ${coupleProfile.husbandName}`}</option>
                </select>
              </label>

              <label className="space-y-1 text-xs font-semibold">
                <span>{dict.treats.countryLabel}</span>
                <select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value as CountryCode)}
                  className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base font-normal sm:text-sm"
                >
                  {DELIVERY_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {lang === "id" ? c.nameId : c.nameEn}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs font-semibold">
              <span>{dict.treats.fieldItem}</span>
              <input
                type="text"
                required
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
                placeholder={dict.treats.fieldItemPlaceholder}
                className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base font-normal focus:border-amber-gold focus:outline-none sm:text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold">
                <span>{dict.treats.fieldPlatform}</span>
                <input
                  type="text"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  placeholder="GrabMart / Swiggy..."
                  className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base font-normal focus:border-amber-gold focus:outline-none sm:text-sm"
                />
              </label>

              <label className="space-y-1 text-xs font-semibold">
                <span>{dict.treats.fieldAmount}</span>
                <input
                  type="text"
                  value={amountLabel}
                  onChange={(e) => setAmountLabel(e.target.value)}
                  placeholder={dict.treats.fieldAmountPh}
                  className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base font-normal focus:border-amber-gold focus:outline-none sm:text-sm"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold">
                <span>{dict.treats.fieldDate}</span>
                <input
                  type="date"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base font-normal sm:text-sm"
                />
              </label>

              <label className="space-y-1 text-xs font-semibold">
                <span>{dict.treats.fieldStatus}</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TreatOrderStatus)}
                  className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base font-normal sm:text-sm"
                >
                  {TREAT_STATUS_ORDER.map((st) => (
                    <option key={st} value={st}>
                      {dict.treats.status[st]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs font-semibold">
              <span>{dict.treats.fieldNote}</span>
              <Textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={dict.treats.fieldNotePlaceholder}
                className="text-base font-normal sm:text-sm"
              />
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-amber-gold/40 bg-amber-gold/10 p-3">
              <input
                type="checkbox"
                checked={isMystery}
                onChange={(e) => setIsMystery(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-amber-gold"
              />
              <span className="space-y-0.5">
                <span className="block text-xs font-semibold text-foreground">
                  🎁 {dict.treats.mysteryLabel}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {dict.treats.mysteryHint}
                </span>
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                className="rounded-full"
              >
                {dict.common.cancel}
              </Button>
              <Button
                type="submit"
                disabled={isPending || !itemTitle.trim()}
                className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
              >
                {editingOrderId ? dict.common.save : dict.treats.saveOrder}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Thank-You Reply Dialog */}
      <Dialog
        open={replyOrderId !== null}
        onOpenChange={(open) => !open && setReplyOrderId(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {dict.treats.replyBtn} 💛
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveReply} className="space-y-3.5">
            <div className="flex flex-wrap gap-2">
              {REPLY_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setReplyEmoji(em)}
                  className={cn(
                    "inline-flex h-11 w-11 items-center justify-center rounded-full border text-xl transition-all cursor-pointer",
                    replyEmoji === em
                      ? "border-amber-gold bg-amber-gold/25 scale-105"
                      : "border-border bg-paper-cream"
                  )}
                >
                  {em}
                </button>
              ))}
            </div>
            <Textarea
              rows={3}
              value={replyNote}
              onChange={(e) => setReplyNote(e.target.value)}
              placeholder={dict.treats.replyPlaceholder}
              className="text-base sm:text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setReplyOrderId(null)}
                className="rounded-full"
              >
                {dict.common.cancel}
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
              >
                {dict.treats.replySave}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Love Coupon Dialog */}
      <Dialog open={couponDialogOpen} onOpenChange={setCouponDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {dict.treats.couponTitle}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCoupon} className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {COUPON_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setCouponEmoji(em)}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full border text-lg cursor-pointer",
                    couponEmoji === em
                      ? "border-amber-gold bg-amber-gold/25"
                      : "border-border bg-paper-cream"
                  )}
                >
                  {em}
                </button>
              ))}
            </div>
            <label className="block space-y-1 text-xs font-semibold">
              <span>{dict.treats.couponFieldTitle}</span>
              <input
                type="text"
                required
                value={couponTitle}
                onChange={(e) => setCouponTitle(e.target.value)}
                placeholder={dict.treats.couponFieldTitlePh}
                className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base font-normal sm:text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs font-semibold">
              <span>{dict.treats.couponFieldDesc}</span>
              <Textarea
                rows={2}
                value={couponDesc}
                onChange={(e) => setCouponDesc(e.target.value)}
                placeholder={dict.treats.couponFieldDescPh}
                className="text-base font-normal sm:text-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCouponDialogOpen(false)}
                className="rounded-full"
              >
                {dict.common.cancel}
              </Button>
              <Button
                type="submit"
                disabled={isPending || !couponTitle.trim()}
                className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
              >
                {dict.common.save}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
