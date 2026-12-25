"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  BOOTH_FILTERS,
  BOOTH_FRAMES,
  BOOTH_STAMPS,
  dataUrlToBlob,
  downloadBoothImage,
  getDefaultOwnersForSharedLayout,
  renderBoothCanvas,
} from "@/lib/booth-utils";
import {
  createBoothSessionAction,
  createBoothSlotUploadUrlAction,
  deleteBoothSessionAction,
  listBoothSessionsAction,
  saveBoothSlotAction,
  updateBoothSessionStyleAction,
} from "@/lib/actions/booth";
import {
  createPhotoUploadUrlsAction,
  savePhotoRecordsAction,
} from "@/lib/actions/photos";
import type { SharedBoothLayout, SignedBoothSession } from "@/lib/types";
import { useLanguage } from "@/lib/i18n/context";
import { useAvatars, useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import { formatRelativeAge } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SlotCaptureDialog } from "./slot-capture-dialog";

const POLL_MS = 8_000;

export function TogetherBoothPanel({
  initialSessions,
  soundEnabled,
}: {
  initialSessions: SignedBoothSession[];
  soundEnabled: boolean;
}) {
  const router = useRouter();
  const { lang, dict } = useLanguage();
  const avatars = useAvatars();
  const profile = useCoupleProfile();
  const currentPerson = useCurrentPerson();

  const [sessions, setSessions] = useState<SignedBoothSession[]>(initialSessions);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSessions[0]?.id ?? null
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newLayout, setNewLayout] = useState<SharedBoothLayout>("split2");

  // Capture dialog state
  const [captureSlotIndex, setCaptureSlotIndex] = useState<number | null>(null);
  const [isUploadingSlot, setIsUploadingSlot] = useState(false);

  // Stitched final preview
  const [stitchedUrl, setStitchedUrl] = useState<string | null>(null);
  const [isStitching, setIsStitching] = useState(false);
  const [isSavingFinal, setIsSavingFinal] = useState(false);
  const [captionDraft, setCaptionDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeSession =
    sessions.find((s) => s.id === selectedId) ?? sessions[0] ?? null;

  useEffect(() => {
    if (activeSession) {
      queueMicrotask(() => setCaptionDraft(activeSession.caption));
    }
  }, [activeSession?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const syncSessions = useCallback(async (manual = false) => {
    if (manual) setIsSyncing(true);
    const res = await listBoothSessionsAction();
    if (manual) setIsSyncing(false);
    if (res.data) {
      setSessions(res.data);
      setSelectedId((prev) =>
        prev && res.data!.some((s) => s.id === prev)
          ? prev
          : res.data![0]?.id ?? null
      );
    }
  }, []);

  // Gentle 8s live sync while on /booth (video-call ready!)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) void syncSessions(false);
    }, POLL_MS);
    const onVis = () => {
      if (!document.hidden) void syncSessions(false);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [syncSessions]);

  const filledUrlsKey = activeSession
    ? activeSession.slots.map((s) => s?.storage_path ?? "").join("|")
    : "";
  const allFilled = activeSession
    ? activeSession.slots.every((s) => Boolean(s?.signedUrl))
    : false;

  // Automatically stitch final strip whenever every slot is filled (or style changes)
  useEffect(() => {
    if (!activeSession || !allFilled) {
      return;
    }
    let cancelled = false;
    queueMicrotask(() => setIsStitching(true));
    const sources = activeSession.slots.map((s) => s!.signedUrl);
    void renderBoothCanvas({
      layout: activeSession.layout,
      sources,
      filterKey: activeSession.filter_key,
      frameKey: activeSession.frame_key,
      stampKey: activeSession.stamp_key,
      caption: captionDraft,
      lang,
    })
      .then((url) => {
        if (!cancelled) setStitchedUrl(url);
      })
      .catch(() => {
        if (!cancelled) toast.error(dict.common.errorGeneric);
      })
      .finally(() => {
        if (!cancelled) setIsStitching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSession, allFilled, captionDraft, dict.common.errorGeneric, filledUrlsKey, lang]);

  const handleCreateSession = async () => {
    setIsCreating(true);
    const res = await createBoothSessionAction({
      layout: newLayout,
      filter_key: "warm",
      frame_key: "ivory",
      stamp_key: "cities",
      caption: "",
    });
    setIsCreating(false);
    if (res.error || !res.data) {
      toast.error(res.error ?? dict.common.errorGeneric);
      return;
    }
    setSessions((prev) => [res.data!, ...prev]);
    setSelectedId(res.data.id);
    setStitchedUrl(null);
    // Open the user's first empty slot right away!
    setCaptureSlotIndex(0);
  };

  const handleSlotCaptured = async (blob: Blob) => {
    if (!activeSession || captureSlotIndex === null) return;
    setIsUploadingSlot(true);
    try {
      const ext = blob.type.includes("png")
        ? "png"
        : blob.type.includes("webp")
        ? "webp"
        : "jpg";
      const tokenRes = await createBoothSlotUploadUrlAction(ext);
      if (tokenRes.error || !tokenRes.path || !tokenRes.token) {
        toast.error(tokenRes.error ?? dict.common.errorGeneric);
        return;
      }

      const supabase = createClient();
      const { error: upErr } = await supabase.storage
        .from("memories")
        .uploadToSignedUrl(tokenRes.path, tokenRes.token, blob, {
          contentType: blob.type || "image/jpeg",
          upsert: false,
        });
      if (upErr) {
        toast.error(upErr.message);
        return;
      }

      const saveRes = await saveBoothSlotAction({
        sessionId: activeSession.id,
        slotIndex: captureSlotIndex,
        storagePath: tokenRes.path,
      });
      if (saveRes.error || !saveRes.data) {
        toast.error(saveRes.error ?? dict.common.errorGeneric);
        return;
      }

      setSessions((prev) =>
        prev.map((s) => (s.id === saveRes.data!.id ? saveRes.data! : s))
      );
      toast.success(dict.booth.slotSavedToast);
    } catch {
      toast.error(dict.common.errorGeneric);
    } finally {
      setIsUploadingSlot(false);
    }
  };

  const handleStyleChange = async (
    patch: Partial<
      Pick<SignedBoothSession, "filter_key" | "frame_key" | "stamp_key" | "caption">
    >
  ) => {
    if (!activeSession) return;
    const next = {
      filter_key: patch.filter_key ?? activeSession.filter_key,
      frame_key: patch.frame_key ?? activeSession.frame_key,
      stamp_key: patch.stamp_key ?? activeSession.stamp_key,
      caption: patch.caption ?? captionDraft,
    };
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSession.id ? { ...s, ...next } : s))
    );
    await updateBoothSessionStyleAction({
      sessionId: activeSession.id,
      ...next,
    });
  };

  const handleSaveFinalToGallery = async () => {
    if (!activeSession || !stitchedUrl || isSavingFinal) return;
    setIsSavingFinal(true);
    try {
      const resBlob = dataUrlToBlob(stitchedUrl);
      const tokenRes = await createPhotoUploadUrlsAction([{ ext: "jpg" }]);
      if (tokenRes.error || !tokenRes.data?.[0]) {
        toast.error(tokenRes.error ?? dict.common.errorGeneric);
        return;
      }
      const { path, token } = tokenRes.data[0];
      const supabase = createClient();
      const { error: upErr } = await supabase.storage
        .from("memories")
        .uploadToSignedUrl(path, token, resBlob, {
          contentType: "image/jpeg",
          upsert: false,
        });
      if (upErr) {
        toast.error(upErr.message);
        return;
      }
      const todayIso = new Date().toISOString().slice(0, 10);
      const saveRes = await savePhotoRecordsAction([
        {
          storage_path: path,
          caption:
            captionDraft.trim() ||
            `Together Booth · ${profile.husbandName} & ${profile.wifeName} 💛`,
          taken_on: todayIso,
        },
      ]);
      if (saveRes.error) {
        toast.error(saveRes.error);
        return;
      }
      // Clean up temporary draft session & draft slot objects
      await deleteBoothSessionAction(activeSession.id);
      setSessions((prev) => prev.filter((s) => s.id !== activeSession.id));
      setStitchedUrl(null);
      toast.success(dict.booth.savedToast);
      router.refresh();
    } catch {
      toast.error(dict.common.errorGeneric);
    } finally {
      setIsSavingFinal(false);
    }
  };

  const handleDeleteSession = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      window.setTimeout(
        () => setConfirmDeleteId((p) => (p === id ? null : p)),
        3000
      );
      return;
    }
    setConfirmDeleteId(null);
    const res = await deleteBoothSessionAction(id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setSessions((prev) => prev.filter((s) => s.id !== id));
    setStitchedUrl(null);
  };

  const nameOf = (p: "vinay" | "ririn") =>
    p === "ririn" ? profile.wifeName : profile.husbandName;
  const partnerName = currentPerson === "ririn" ? profile.husbandName : profile.wifeName;
  const waitingForMe = sessions.some((s) =>
    s.slots.some((slot) => slot === null) && s.created_by_key !== currentPerson
  );

  const activeFilterCss =
    BOOTH_FILTERS.find((f) => f.key === activeSession?.filter_key)?.css ?? "none";
  const owners = activeSession
    ? getDefaultOwnersForSharedLayout(
        activeSession.layout,
        activeSession.created_by_key
      )
    : [];

  return (
    <div className="space-y-4">
      {/* Waiting banner when partner started a shared strip */}
      {waitingForMe && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-gold/50 bg-amber-gold/15 px-4 py-2.5 text-xs font-medium text-foreground">
          <span>
            💛{" "}
            {dict.booth.partnerWaiting.replace("{name}", partnerName)}
          </span>
        </div>
      )}

      {/* Start a new shared strip toolbar */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-paper-cream/55 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-3 gap-1.5 sm:flex">
          {([
            ["split2", dict.booth.layoutSplit2],
            ["grid4", dict.booth.layoutGrid4],
            ["strip4", dict.booth.layoutStrip4],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setNewLayout(key)}
              className={cn(
                "min-h-[36px] rounded-xl border px-3 text-[11px] font-medium cursor-pointer transition-colors",
                newLayout === key
                  ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                  : "border-border bg-paper text-foreground hover:bg-card"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void syncSessions(true)}
            disabled={isSyncing}
            aria-label="Sync"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-paper text-foreground hover:bg-card cursor-pointer"
          >
            <RefreshCw
              className={cn("h-4 w-4 text-amber-gold", isSyncing && "animate-spin")}
            />
          </button>
          <Button
            type="button"
            onClick={() => void handleCreateSession()}
            disabled={isCreating}
            className="flex-1 sm:flex-none min-h-[40px]"
          >
            {isCreating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            {dict.booth.startTogetherBtn}
          </Button>
        </div>
      </div>

      {/* Open Shared Draft Tabs */}
      {sessions.length > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {sessions.map((s) => {
            const filled = s.slots.filter(Boolean).length;
            const active = activeSession?.id === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSelectedId(s.id);
                  setStitchedUrl(null);
                }}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium cursor-pointer",
                  active
                    ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                    : "border-border bg-paper text-muted-foreground hover:text-foreground"
                )}
              >
                {s.layout === "split2"
                  ? "Split 2"
                  : s.layout === "grid4"
                  ? "2×2 Grid"
                  : "4-Strip"}{" "}
                · {filled}/{s.slots.length}
              </button>
            );
          })}
        </div>
      )}

      {!activeSession ? (
        <div className="rounded-3xl border border-dashed border-amber-gold/45 bg-paper-cream/45 px-6 py-12 text-center">
          <span className="text-3xl">📸💛</span>
          <h2 className="mt-3 font-serif text-xl font-semibold text-foreground">
            {dict.booth.togetherEmptyTitle}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
            {dict.booth.togetherEmptyDesc}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Interactive Shared Slots */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {activeSession.created_by_key === "ririn"
                  ? `💛 ${profile.wifeName}`
                  : `🤍 ${profile.husbandName}`}{" "}
                · {formatRelativeAge(activeSession.updated_at, lang)}
              </span>
              <button
                type="button"
                onClick={() => void handleDeleteSession(activeSession.id)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer",
                  confirmDeleteId === activeSession.id
                    ? "border-destructive bg-destructive text-white"
                    : "border-border bg-paper text-muted-foreground hover:text-destructive"
                )}
              >
                <Trash2 className="h-3 w-3" />
                {confirmDeleteId === activeSession.id
                  ? dict.game.deleteConfirmTap
                  : dict.common.delete}
              </button>
            </div>

            <div
              className={cn(
                "grid gap-3",
                activeSession.layout === "strip4"
                  ? "grid-cols-2 sm:grid-cols-4"
                  : "grid-cols-2"
              )}
            >
              {activeSession.slots.map((slot, idx) => {
                const owner = owners[idx] ?? "vinay";
                const ownerName = nameOf(owner);
                const avatarSrc =
                  owner === "ririn" ? avatars.ririn : avatars.vinay;

                return slot?.signedUrl ? (
                  <div
                    key={idx}
                    className="group relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={slot.signedUrl}
                      alt={`${ownerName} #${idx + 1}`}
                      style={{ filter: activeFilterCss }}
                      className="aspect-[4/4.3] w-full object-cover"
                    />
                    <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1">
                      <span className="rounded-full bg-ink-fixed/80 px-2 py-0.5 text-[10px] font-semibold text-cream-fixed backdrop-blur-xs">
                        {slot.uploaded_by === "ririn"
                          ? `💛 ${profile.wifeName}`
                          : `🤍 ${profile.husbandName}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCaptureSlotIndex(idx)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-paper/90 text-foreground shadow hover:bg-paper cursor-pointer"
                        title={dict.booth.retakeSlot}
                        aria-label={dict.booth.retakeSlot}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCaptureSlotIndex(idx)}
                    className="flex aspect-[4/4.3] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-amber-gold/55 bg-paper-cream/55 p-3 text-center transition-all hover:border-amber-gold hover:bg-amber-gold/12 cursor-pointer"
                  >
                    {avatarSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={avatarSrc}
                        alt={ownerName}
                        className={cn(
                          "h-11 w-11 rounded-full object-cover object-top border-2 opacity-85",
                          owner === "ririn"
                            ? "border-[#eab848]"
                            : "border-ink-fixed"
                        )}
                      />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-paper text-amber-gold">
                        <Camera className="h-5 w-5" />
                      </div>
                    )}
                    <p className="text-[11px] font-semibold text-foreground">
                      + {dict.booth.tapToAddSlot.replace("{name}", ownerName)}
                    </p>
                    <span className="text-[9.5px] text-muted-foreground">
                      #{idx + 1}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Shared Style Controls */}
            <div className="space-y-3 rounded-2xl border border-border bg-paper-cream/55 p-3.5">
              <div>
                <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {dict.booth.filterLabel}
                </p>
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                  {BOOTH_FILTERS.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => void handleStyleChange({ filter_key: f.key })}
                      className={cn(
                        "min-h-[32px] shrink-0 rounded-full border px-3 text-xs font-medium cursor-pointer",
                        activeSession.filter_key === f.key
                          ? "border-amber-gold bg-amber-gold/20 text-foreground"
                          : "border-border bg-paper text-muted-foreground"
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {dict.booth.frameLabel}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {BOOTH_FRAMES.map((fr) => (
                    <button
                      key={fr.key}
                      type="button"
                      onClick={() => void handleStyleChange({ frame_key: fr.key })}
                      className={cn(
                        "inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-xs font-medium cursor-pointer",
                        activeSession.frame_key === fr.key
                          ? "border-amber-gold bg-card text-foreground"
                          : "border-border bg-paper text-muted-foreground"
                      )}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-foreground/20"
                        style={{ backgroundColor: fr.swatch }}
                      />
                      {fr.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {dict.booth.stampLabel}
                </p>
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                  {BOOTH_STAMPS.map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => void handleStyleChange({ stamp_key: st.key })}
                      className={cn(
                        "min-h-[32px] shrink-0 rounded-full border px-3 text-xs font-medium cursor-pointer",
                        activeSession.stamp_key === st.key
                          ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                          : "border-border bg-paper text-muted-foreground"
                      )}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Final Combined Couple Strip Preview */}
          <div className="flex flex-col items-center gap-3 lg:col-span-5">
            {allFilled && (stitchedUrl || isStitching) ? (
              <div className="w-full max-w-[340px] space-y-3">
                <div className="overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-xl">
                  {stitchedUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={stitchedUrl}
                      alt="Together Booth Strip"
                      className="h-auto w-full rounded-xl"
                    />
                  ) : (
                    <div className="flex h-56 items-center justify-center">
                      <Loader2 className="h-6 w-6 animate-spin text-amber-gold" />
                    </div>
                  )}
                </div>

                <Input
                  value={captionDraft}
                  onChange={(e) => setCaptionDraft(e.target.value)}
                  onBlur={() => void handleStyleChange({ caption: captionDraft })}
                  maxLength={120}
                  placeholder={dict.booth.captionPlaceholder}
                  className="min-h-[42px] text-[16px] sm:text-xs"
                />

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    onClick={() => void handleSaveFinalToGallery()}
                    disabled={isSavingFinal || !stitchedUrl}
                    className="min-h-[42px]"
                  >
                    {isSavingFinal ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {isSavingFinal
                      ? dict.booth.savingGallery
                      : dict.booth.saveGalleryBtn}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!stitchedUrl}
                    onClick={() => {
                      if (!stitchedUrl) return;
                      void downloadBoothImage(
                        stitchedUrl,
                        `vinay-ririn-together-${Date.now()}`,
                        "jpg"
                      )
                        .then(() => toast.success("Together booth photo downloaded 💛"))
                        .catch(() => toast.error(dict.common.errorGeneric));
                    }}
                    className="min-h-[42px]"
                  >
                    <Download className="h-4 w-4" />
                    {dict.booth.downloadBtn}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex h-full min-h-[220px] w-full flex-col items-center justify-center rounded-3xl border border-dashed border-amber-gold/45 bg-paper-cream/45 px-6 py-8 text-center">
                <span className="text-3xl">✨</span>
                <p className="mt-2 font-serif text-base font-semibold text-foreground">
                  {dict.booth.waitingAllSlots
                    .replace(
                      "{filled}",
                      String(activeSession.slots.filter(Boolean).length)
                    )
                    .replace("{total}", String(activeSession.slots.length))}
                </p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  {dict.booth.togetherEmptyDesc}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Slot Capture Modal */}
      <SlotCaptureDialog
        open={captureSlotIndex !== null}
        slotLabel={
          captureSlotIndex !== null
            ? dict.booth.slotCaptureTitle
                .replace("{num}", String(captureSlotIndex + 1))
                .replace(
                  "{name}",
                  (owners[captureSlotIndex] ?? currentPerson) === "ririn"
                    ? profile.wifeName
                    : profile.husbandName
                )
            : ""
        }
        poseSide={
          captureSlotIndex !== null && captureSlotIndex % 2 === 1
            ? "right"
            : "left"
        }
        filterCss={activeFilterCss}
        soundEnabled={soundEnabled}
        isUploading={isUploadingSlot}
        onClose={() => setCaptureSlotIndex(null)}
        onCaptured={handleSlotCaptured}
      />
    </div>
  );
}
