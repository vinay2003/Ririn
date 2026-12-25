"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  Gift,
  Heart,
  Loader2,
  MapPin,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  Utensils,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { compressImageFile } from "@/lib/image-compression";
import type { DreamCategory, SignedDreamItem } from "@/lib/types";
import {
  addDreamItemAction,
  attachDreamPhotoAction,
  createDreamPhotoUploadUrlAction,
  deleteDreamItemAction,
  toggleDreamDoneAction,
  toggleDreamVoucherAction,
  updateDreamRatingAction,
} from "@/lib/actions/japan";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  MountFujiSvg,
  RamenBowlSvg,
  SakuraBranchSvg,
} from "./japan-illustrations";
import { TripleClock } from "./triple-clock";

const VIRTUAL_DATES_ID = [
  "Putar video Kyoto 4K walking tour di YouTube sambil vcall & minum teh hangat bareng 🍵",
  "Sama-sama pesan/masak ramen atau mie kuah hangat lalu review rasanya 1–5 💛 bareng!",
  "Pilih 3 snack Jepang yang pengen kita beli pertama kali pas mendarat di Tokyo ✈️",
  "Pakai filter Sakura di Photo Booth dan simpan strip 'Tokyo Date Night' kita 📸",
  "Tonton film Studio Ghibli bareng (mis. My Neighbor Totoro / Spirited Away) sambil ngobrol pelan 🌙",
];

const VIRTUAL_DATES_EN = [
  "Put on a 4K Kyoto walking tour while on vcall with warm tea together 🍵",
  "Both cook or order warm ramen / noodle soup and rate it 1–5 💛 together!",
  "Pick the first 3 Japanese konbini snacks we'll grab the minute we land in Tokyo ✈️",
  "Use the Sakura frame in Photo Booth and save a 'Tokyo Date Night' strip 📸",
  "Watch a cozy Studio Ghibli movie together (Totoro / Spirited Away) and chat softly 🌙",
];

const JAPAN_REGIONS = ["Tokyo", "Kyoto", "Osaka", "Mount Fuji", "Nara", "Hokkaido"];
const FOOD_REGIONS = ["Japanese", "Indonesian", "Indian", "Dessert", "Street Food"];

function getItemEmoji(region: string, category: DreamCategory): string {
  const r = region.toLowerCase();
  if (r.includes("kyoto")) return "⛩️";
  if (r.includes("fuji")) return "🗻";
  if (r.includes("tokyo")) return "🗼";
  if (r.includes("osaka")) return "🏮";
  if (r.includes("nara")) return "🦌";
  if (r.includes("hokkaido")) return "❄️";
  if (r.includes("japanese")) return "🍜";
  if (r.includes("indonesian")) return "🍛";
  if (r.includes("indian")) return "🫖";
  if (r.includes("dessert")) return "🍰";
  if (r.includes("street")) return "🍢";
  return category === "japan_place" ? "🌸" : "🍽️";
}

export function JapanDreamView({
  initialItems,
}: {
  initialItems: SignedDreamItem[];
}) {
  const { lang, dict } = useLanguage();
  const currentPerson = useCurrentPerson();
  const profile = useCoupleProfile();

  const [tab, setTab] = useState<DreamCategory>("japan_place");
  const [items, setItems] = useState<SignedDreamItem[]>(initialItems);
  const [foodFilter, setFoodFilter] = useState<string>("all");
  const [virtualDateIdea, setVirtualDateIdea] = useState<string | null>(null);
  const [spunDish, setSpunDish] = useState<SignedDreamItem | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadTargetId, setUploadTargetId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Add item dialog
  const [addOpen, setAddOpen] = useState(false);
  const [newRegion, setNewRegion] = useState("Tokyo");
  const [newTitle, setNewTitle] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newHalal, setNewHalal] = useState(true);
  const [newVoucher, setNewVoucher] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  const places = useMemo(
    () => items.filter((i) => i.category === "japan_place"),
    [items]
  );
  const dishes = useMemo(
    () => items.filter((i) => i.category === "food_dish"),
    [items]
  );

  const visibleDishes = useMemo(() => {
    if (foodFilter === "all") return dishes;
    if (foodFilter === "halal") return dishes.filter((d) => d.halal_friendly);
    return dishes.filter((d) => d.region.toLowerCase() === foodFilter.toLowerCase());
  }, [dishes, foodFilter]);

  const stampedCount = places.filter((p) => p.is_done).length;
  const triedCount = dishes.filter((d) => d.is_done).length;

  const openAddDialog = () => {
    setNewRegion(tab === "japan_place" ? "Tokyo" : "Japanese");
    setNewTitle("");
    setNewNote("");
    setNewHalal(tab === "food_dish");
    setNewVoucher(false);
    setAddOpen(true);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isAdding) return;
    setIsAdding(true);
    const res = await addDreamItemAction({
      category: tab,
      region: newRegion,
      title: newTitle.trim(),
      note: newNote.trim(),
      halal_friendly: tab === "food_dish" ? newHalal : false,
      give_voucher: newVoucher,
    });
    setIsAdding(false);
    if (res.error || !res.data) {
      toast.error(res.error ?? dict.common.errorGeneric);
      return;
    }
    setItems((prev) => [res.data!, ...prev]);
    setAddOpen(false);
    toast.success(dict.japan.addedToast);
  };

  const handleToggleDone = async (item: SignedDreamItem) => {
    const next = !item.is_done;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_done: next } : i))
    );
    const res = await toggleDreamDoneAction(item.id, next);
    if (res.error) {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, is_done: !next } : i))
      );
      toast.error(res.error);
    }
  };

  const handleRate = async (item: SignedDreamItem, star: number) => {
    const next = item.rating === star ? null : star;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, rating: next } : i))
    );
    const res = await updateDreamRatingAction(item.id, next);
    if (res.error) toast.error(res.error);
  };

  const handleVoucher = async (item: SignedDreamItem) => {
    const claim = item.voucher_from !== currentPerson;
    const res = await toggleDreamVoucherAction(item.id, claim);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id ? { ...i, voucher_from: res.voucher_from ?? null } : i
      )
    );
    if (claim) toast.success(dict.japan.voucherToast);
  };

  const handleDelete = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      window.setTimeout(
        () => setConfirmDeleteId((p) => (p === id ? null : p)),
        3000
      );
      return;
    }
    setConfirmDeleteId(null);
    const res = await deleteDreamItemAction(id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = uploadTargetId;
    e.target.value = "";
    if (!file || !targetId) return;

    setUploadingId(targetId);
    try {
      const compressed = await compressImageFile(file);
      const tokenRes = await createDreamPhotoUploadUrlAction(compressed.ext);
      if (tokenRes.error || !tokenRes.path || !tokenRes.token) {
        toast.error(tokenRes.error ?? dict.common.errorGeneric);
        return;
      }

      const supabase = createClient();
      const { error: upErr } = await supabase.storage
        .from("memories")
        .uploadToSignedUrl(tokenRes.path, tokenRes.token, compressed.blob, {
          contentType: compressed.contentType || "image/jpeg",
          upsert: false,
        });
      if (upErr) {
        toast.error(upErr.message);
        return;
      }

      const attachRes = await attachDreamPhotoAction(targetId, tokenRes.path);
      if (attachRes.error) {
        toast.error(attachRes.error);
        return;
      }
      setItems((prev) =>
        prev.map((i) =>
          i.id === targetId
            ? {
                ...i,
                photo_path: tokenRes.path!,
                signedPhotoUrl: attachRes.signedPhotoUrl ?? "",
              }
            : i
        )
      );
      toast.success(dict.common.savedToast);
    } catch {
      toast.error(dict.common.errorGeneric);
    } finally {
      setUploadingId(null);
      setUploadTargetId(null);
    }
  };

  const spinVirtualDate = () => {
    const pool = lang === "id" ? VIRTUAL_DATES_ID : VIRTUAL_DATES_EN;
    const candidates = pool.filter((x) => x !== virtualDateIdea);
    setVirtualDateIdea(candidates[Math.floor(Math.random() * candidates.length)]);
  };

  const spinDish = () => {
    const pool = visibleDishes.length > 0 ? visibleDishes : dishes;
    if (pool.length === 0) return;
    const candidates = pool.filter((d) => d.id !== spunDish?.id);
    const list = candidates.length > 0 ? candidates : pool;
    setSpunDish(list[Math.floor(Math.random() * list.length)]);
  };

  const activeList = tab === "japan_place" ? places : visibleDishes;

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col overflow-hidden px-2.5 py-2 sm:px-4 sm:py-3">
      <div className="pane-scroll page-scroll-pad h-full min-h-0 flex-1 space-y-5 overflow-y-auto rounded-[1.5rem] border border-border bg-paper p-4 paper-shadow sm:p-7">
        {/* Soft Sakura + Mount Fuji Hero */}
        <div className="relative overflow-hidden rounded-3xl border border-[#e7c3ce] bg-gradient-to-br from-[#fdf2f5] via-[#fffafc] to-[#f8efe6] p-5 shadow-xs dark:border-[#4d3841] dark:from-[#2c1e24] dark:via-[#271d22] dark:to-[#241c19] sm:p-7">
          <SakuraBranchSvg className="pointer-events-none absolute -right-4 -top-1 h-24 w-44 opacity-90 sm:h-28 sm:w-52" />
          <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-[#e7c3ce]/80 bg-white/70 px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#b44b66] backdrop-blur-xs dark:border-[#5a3f4a] dark:bg-black/20 dark:text-[#f2adc0]">
                {dict.japan.eyebrow}
              </p>
              <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight text-foreground sm:text-4xl">
                {dict.japan.title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {dict.japan.subtitle}
              </p>
            </div>
            <MountFujiSvg className="hidden h-28 w-48 shrink-0 sm:block" />
          </div>

          <div className="relative z-10 mt-5 max-w-md">
            <TripleClock />
          </div>
        </div>

        {/* Tab Bar + Add Button */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid grid-cols-2 rounded-full border border-border bg-paper-cream/75 p-1 sm:inline-flex">
            <button
              type="button"
              onClick={() => setTab("japan_place")}
              className={cn(
                "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold cursor-pointer transition-colors",
                tab === "japan_place"
                  ? "bg-ink-fixed text-cream-fixed"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <MapPin className="h-3.5 w-3.5" />
              {dict.japan.tabPlaces} ({places.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("food_dish")}
              className={cn(
                "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold cursor-pointer transition-colors",
                tab === "food_dish"
                  ? "bg-ink-fixed text-cream-fixed"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Utensils className="h-3.5 w-3.5" />
              {dict.japan.tabFood} ({dishes.length})
            </button>
          </div>

          <Button type="button" onClick={openAddDialog} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            {tab === "japan_place" ? dict.japan.addPlaceBtn : dict.japan.addDishBtn}
          </Button>
        </div>

        {/* Interactive Highlight Strip per Tab */}
        {tab === "japan_place" ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-amber-gold/35 bg-paper-cream/55 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-amber-gold" />
                {dict.japan.passportTitle}:{" "}
                <span className="text-amber-gold tabular-nums">
                  {stampedCount}/{places.length}
                </span>
              </p>
              <p className="text-xs text-muted-foreground">
                {virtualDateIdea || dict.japan.virtualDateHint}
              </p>
            </div>
            <Button
              type="button"
              variant="soft"
              size="sm"
              onClick={spinVirtualDate}
              className="shrink-0 min-h-[38px]"
            >
              <Shuffle className="h-3.5 w-3.5 text-amber-gold" />
              {dict.japan.virtualDateBtn}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col gap-3 rounded-2xl border border-[#e7c3ce] bg-paper-cream/55 p-4 dark:border-[#4d3841] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <RamenBowlSvg className="h-11 w-11 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    {dict.japan.foodProgress}:{" "}
                    <span className="text-amber-gold tabular-nums">
                      {triedCount}/{dishes.length}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {spunDish
                      ? `🍜 ${spunDish.title} (${spunDish.region})`
                      : dict.japan.spinDishHint}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="soft"
                size="sm"
                onClick={spinDish}
                className="shrink-0 min-h-[38px]"
              >
                <Shuffle className="h-3.5 w-3.5 text-amber-gold" />
                {dict.japan.spinDishBtn}
              </Button>
            </div>

            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
              {["all", "Japanese", "Indonesian", "Indian", "halal"].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFoodFilter(f)}
                  className={cn(
                    "min-h-[32px] shrink-0 rounded-full border px-3 text-xs font-medium cursor-pointer",
                    foodFilter === f
                      ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                      : "border-border bg-paper text-muted-foreground hover:text-foreground"
                  )}
                >
                  {f === "all"
                    ? dict.game.filterAll
                    : f === "halal"
                    ? "Halal"
                    : f}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Cards Grid */}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handlePhotoFile(e)}
          className="hidden"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeList.map((item) => (
            <article
              key={item.id}
              className={cn(
                "group flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
                item.is_done
                  ? "border-amber-gold/55 bg-gradient-to-br from-paper-cream to-card"
                  : "border-border bg-paper-cream/35 hover:border-[#e0b3c1] hover:bg-paper dark:hover:border-[#684854]"
              )}
            >
              <div className="space-y-2.5">
                {item.signedPhotoUrl && (
                  <div className="overflow-hidden rounded-xl border border-border bg-card">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.signedPhotoUrl}
                      alt={item.title}
                      className="h-36 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                )}

                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.region && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-0.5 text-[10.5px] font-semibold text-foreground/85 border border-border/70">
                        <span aria-hidden="true">{getItemEmoji(item.region, item.category)}</span>
                        {item.region}
                      </span>
                    )}
                    {item.halal_friendly && (
                      <span className="rounded-full border border-emerald-600/25 bg-emerald-600/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        Halal
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleDone(item)}
                    aria-pressed={item.is_done}
                    title={
                      tab === "japan_place"
                        ? dict.japan.markVisited
                        : dict.japan.markTried
                    }
                    className={cn(
                      "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer",
                      item.is_done
                        ? "border-amber-gold bg-amber-gold text-espresso"
                        : "border-border bg-paper text-muted-foreground hover:border-amber-gold"
                    )}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div>
                  <h3 className="font-serif text-lg font-semibold leading-snug text-foreground">
                    {item.title}
                  </h3>
                  {item.note && (
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {item.note}
                    </p>
                  )}
                </div>

                {/* Heart Rating for Food Dishes */}
                {tab === "food_dish" && (
                  <div className="flex items-center gap-1 pt-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => void handleRate(item, star)}
                        aria-label={`Rate ${star}`}
                        className="p-0.5 cursor-pointer transition-transform active:scale-90"
                      >
                        <Heart
                          className={cn(
                            "h-4 w-4",
                            (item.rating ?? 0) >= star
                              ? "fill-amber-gold text-amber-gold"
                              : "text-border"
                          )}
                        />
                      </button>
                    ))}
                  </div>
                )}

                {/* Treat Voucher Badge */}
                {item.voucher_from && (
                  <p className="inline-flex items-center gap-1.5 rounded-full border border-[#e7c3ce] bg-[#fcf0f4] px-2.5 py-1 text-[10.5px] font-semibold text-[#9a3f57] dark:border-[#5a3d49] dark:bg-[#3a2a31] dark:text-[#f5b6c8]">
                    <Gift className="h-3 w-3 shrink-0" />
                    <span>
                      {item.voucher_from === "ririn"
                        ? profile.wifeName
                        : profile.husbandName}:{" "}
                      {dict.japan.voucherBadge}
                    </span>
                  </p>
                )}
              </div>

              {/* Card footer actions */}
              <div className="flex items-center justify-between gap-1 border-t border-border/60 pt-2.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleVoucher(item)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-medium cursor-pointer",
                      item.voucher_from === currentPerson
                        ? "border-amber-gold bg-amber-gold/18 text-foreground"
                        : "border-border bg-paper text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Gift className="h-3 w-3 text-amber-gold" />
                    {dict.japan.voucherBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUploadTargetId(item.id);
                      fileRef.current?.click();
                    }}
                    disabled={uploadingId === item.id}
                    aria-label={dict.japan.uploadPhoto}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-paper text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-50"
                  >
                    {uploadingId === item.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Camera className="h-3 w-3" />
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  aria-label={dict.common.delete}
                  className={cn(
                    "inline-flex h-7 items-center justify-center rounded-full text-[10px] font-semibold cursor-pointer transition-colors",
                    confirmDeleteId === item.id
                      ? "bg-destructive px-2 text-white"
                      : "w-7 text-muted-foreground hover:text-destructive"
                  )}
                >
                  {confirmDeleteId === item.id ? (
                    dict.game.deleteConfirmTap
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Add Place / Dish Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {tab === "japan_place" ? dict.japan.addPlaceBtn : dict.japan.addDishBtn}
            </DialogTitle>
            <DialogDescription>{dict.japan.addModalDesc}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>{dict.japan.fieldRegion}</Label>
              <div className="flex flex-wrap gap-1.5">
                {(tab === "japan_place" ? JAPAN_REGIONS : FOOD_REGIONS).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setNewRegion(r)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
                      newRegion === r
                        ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                        : "border-border bg-paper text-muted-foreground"
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="dream-title">{dict.japan.fieldTitle}</Label>
              <Input
                id="dream-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
                maxLength={140}
                placeholder={
                  tab === "japan_place"
                    ? "e.g., TeamLab Planets Tokyo"
                    : "e.g., Matcha Tiramisu"
                }
                className="text-[16px] sm:text-sm"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="dream-note">{dict.japan.fieldNote}</Label>
              <Textarea
                id="dream-note"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                maxLength={500}
                rows={3}
                className="text-[16px] sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {tab === "food_dish" && (
                <button
                  type="button"
                  onClick={() => setNewHalal((h) => !h)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer",
                    newHalal
                      ? "border-emerald-600/50 bg-emerald-700/12 text-emerald-700 dark:text-emerald-300"
                      : "border-border bg-paper text-muted-foreground"
                  )}
                >
                  {newHalal ? "✓ " : ""}Halal-friendly
                </button>
              )}
              <button
                type="button"
                onClick={() => setNewVoucher((v) => !v)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer",
                  newVoucher
                    ? "border-amber-gold bg-amber-gold/18 text-foreground"
                    : "border-border bg-paper text-muted-foreground"
                )}
              >
                <Gift className="h-3.5 w-3.5 text-amber-gold" />
                {dict.japan.voucherBtn}
              </button>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
              >
                {dict.common.cancel}
              </Button>
              <Button type="submit" disabled={isAdding || !newTitle.trim()}>
                {isAdding && <Loader2 className="h-4 w-4 animate-spin" />}
                {dict.common.save}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
