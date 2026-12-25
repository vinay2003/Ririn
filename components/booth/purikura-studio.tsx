"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  Camera,
  Download,
  Heart,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  createPhotoUploadUrlsAction,
  savePhotoRecordsAction,
} from "@/lib/actions/photos";
import {
  DEFAULT_PERSON_TRANSFORM,
  PURIKURA_BACKDROPS,
  PURIKURA_FILTERS,
  PURIKURA_FORMATS,
  PURIKURA_POSES,
  loadPurikuraPhoto,
  renderPurikuraCanvas,
  type LoadedBoothPhoto,
  type PersonTransform,
  type PurikuraConfig,
} from "@/lib/purikura-engine";
import type { SignedPhoto } from "@/lib/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  canvasToBlob,
  downloadBoothImage,
  playBoothSound,
} from "@/lib/booth-utils";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCoupleProfile } from "@/components/avatar-context";
import { PersonPhotoPanel } from "./person-photo-panel";

type ControlTab = "pose" | "style" | "details" | "output";

export function PurikuraStudio({
  soundEnabled,
  galleryPhotos = [],
}: {
  soundEnabled: boolean;
  galleryPhotos?: SignedPhoto[];
}) {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const profile = useCoupleProfile();
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const [leftPhoto, setLeftPhoto] = useState<LoadedBoothPhoto | null>(null);
  const [rightPhoto, setRightPhoto] = useState<LoadedBoothPhoto | null>(null);
  const [leftTransform, setLeftTransform] = useState<PersonTransform>(
    DEFAULT_PERSON_TRANSFORM
  );
  const [rightTransform, setRightTransform] = useState<PersonTransform>(
    DEFAULT_PERSON_TRANSFORM
  );

  const [config, setConfig] = useState<PurikuraConfig>({
    pose: "japanese_purikura",
    backdrop: "sakura_dream",
    filter: "purikura_glow",
    format: "portrait_square",
    leftName: profile.husbandName,
    rightName: profile.wifeName,
    routeLabel: profile.key === "vin-may" ? "🏓 DOUBLES PARTNER" : "INDIA ❤️ INDONESIA",
    anniversaryDate: profile.displayDate,
    caption: `${profile.husbandName} & ${profile.wifeName}`,
    subtitle: "Miles Apart, Together at Heart",
    showRouteBanner: true,
    showStickers: true,
    showJapaneseText: true,
    showDateStamp: true,
  });

  const [controlTab, setControlTab] = useState<ControlTab>("pose");
  const [shutterFlash, setShutterFlash] = useState(false);
  const [capturePop, setCapturePop] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isSavingGallery, setIsSavingGallery] = useState(false);
  const [pickerSide, setPickerSide] = useState<"left" | "right" | null>(null);
  const [isPickingFromGallery, setIsPickingFromGallery] = useState(false);

  const handlePickFromGallery = async (photo: SignedPhoto) => {
    if (!pickerSide || !photo.signedUrl) return;
    setIsPickingFromGallery(true);
    try {
      const loaded = await loadPurikuraPhoto(
        photo.signedUrl,
        photo.caption || "gallery-photo.jpg"
      );
      if (pickerSide === "left") {
        if (leftPhoto?.objectUrl?.startsWith("blob:")) {
          URL.revokeObjectURL(leftPhoto.objectUrl);
        }
        setLeftPhoto(loaded);
        setLeftTransform(DEFAULT_PERSON_TRANSFORM);
      } else {
        if (rightPhoto?.objectUrl?.startsWith("blob:")) {
          URL.revokeObjectURL(rightPhoto.objectUrl);
        }
        setRightPhoto(loaded);
        setRightTransform(DEFAULT_PERSON_TRANSFORM);
      }
      setPickerSide(null);
      toast.success("Loaded from Our Gallery 💛");
    } catch {
      toast.error("Couldn't load that gallery photo.");
    } finally {
      setIsPickingFromGallery(false);
    }
  };

  const activeFilter = useMemo(
    () =>
      PURIKURA_FILTERS.find((f) => f.id === config.filter) ?? PURIKURA_FILTERS[0],
    [config.filter]
  );

  const activeBackdrop = useMemo(
    () =>
      PURIKURA_BACKDROPS.find((b) => b.id === config.backdrop) ??
      PURIKURA_BACKDROPS[0],
    [config.backdrop]
  );

  const leftUrlRef = useRef<string | null>(null);
  const rightUrlRef = useRef<string | null>(null);

  useEffect(() => {
    leftUrlRef.current = leftPhoto?.objectUrl ?? null;
  }, [leftPhoto?.objectUrl]);

  useEffect(() => {
    rightUrlRef.current = rightPhoto?.objectUrl ?? null;
  }, [rightPhoto?.objectUrl]);

  // Clean up latest blob URLs on unmount
  useEffect(() => {
    return () => {
      if (leftUrlRef.current?.startsWith("blob:")) {
        URL.revokeObjectURL(leftUrlRef.current);
      }
      if (rightUrlRef.current?.startsWith("blob:")) {
        URL.revokeObjectURL(rightUrlRef.current);
      }
    };
  }, []);

  // Real-time WYSIWYG preview rendered with the exact same Canvas engine used for export
  useEffect(() => {
    const dest = previewCanvasRef.current;
    if (!dest) return;
    const scale = config.format === "vertical_strip" ? 0.56 : 0.62;
    const off = renderPurikuraCanvas({
      leftPhoto,
      rightPhoto,
      leftTransform,
      rightTransform,
      config,
      previewScale: scale,
    });
    dest.width = off.width;
    dest.height = off.height;
    const ctx = dest.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, dest.width, dest.height);
      ctx.drawImage(off, 0, 0);
    }
  }, [config, leftPhoto, leftTransform, rightPhoto, rightTransform]);

  const triggerShutterCapture = async () => {
    if (countdown !== null) return;
    for (let c = 3; c >= 1; c--) {
      setCountdown(c);
      if (soundEnabled) playBoothSound("tick");
      await new Promise((r) => window.setTimeout(r, 520));
    }
    setCountdown(null);
    setShutterFlash(true);
    if (soundEnabled) playBoothSound("shutter");
    setCapturePop((n) => n + 1);
    await new Promise((r) => window.setTimeout(r, 240));
    setShutterFlash(false);
    toast.success("Captured inside our Japanese Purikura booth! 🌸");
  };

  const handleExportPng = async () => {
    if (!leftPhoto && !rightPhoto) {
      toast.error("Please upload at least one photo first 🌸");
      return;
    }
    setIsExporting(true);
    try {
      const hiRes = renderPurikuraCanvas({
        leftPhoto,
        rightPhoto,
        leftTransform,
        rightTransform,
        config,
        previewScale: 1,
      });
      await downloadBoothImage(
        hiRes,
        `purikura-${config.leftName}-${config.rightName}-${config.format}`,
        "png"
      );
      toast.success("High-res PNG downloaded 🌸");
    } catch {
      toast.error("Could not export PNG. Try again with smaller images.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveToGallery = async () => {
    if (!leftPhoto && !rightPhoto) {
      toast.error("Please upload at least one photo first 🌸");
      return;
    }
    setIsSavingGallery(true);
    try {
      const hiRes = renderPurikuraCanvas({
        leftPhoto,
        rightPhoto,
        leftTransform,
        rightTransform,
        config,
        previewScale: 1,
      });
      const blob = await canvasToBlob(hiRes, "image/png", 1);

      const tokenRes = await createPhotoUploadUrlsAction([{ ext: "png" }]);
      if (tokenRes.error || !tokenRes.data?.[0]) {
        toast.error(tokenRes.error ?? "Upload token error");
        return;
      }

      const { path, token } = tokenRes.data[0];
      const supabase = createClient();
      const { error: upErr } = await supabase.storage
        .from("memories")
        .uploadToSignedUrl(path, token, blob, {
          contentType: "image/png",
          upsert: false,
        });

      if (upErr) {
        toast.error(upErr.message);
        return;
      }

      const saveRes = await savePhotoRecordsAction([
        {
          storage_path: path,
          caption: `${config.caption || `${config.leftName} & ${config.rightName}`} · ${
            config.routeLabel || "Japan Purikura"
          } 🌸`,
          taken_on: new Date().toISOString().slice(0, 10),
        },
      ]);

      if (saveRes.error) {
        toast.error(saveRes.error);
        return;
      }

      toast.success("Purikura saved to Our Private Gallery 🌸💛");
      router.refresh();
    } catch {
      toast.error("Could not save to gallery. Please try again.");
    } finally {
      setIsSavingGallery(false);
    }
  };

  const bothUploaded = Boolean(leftPhoto && rightPhoto);

  return (
    <div className="space-y-5">
      {/* Studio Grid: Desktop = [Left | Center Preview | Right], Mobile = Preview on top + stacked Panels */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        {/* LEFT PANEL */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="order-2 lg:order-1 lg:col-span-3"
        >
          <PersonPhotoPanel
            side="left"
            label={config.leftName || profile.husbandName}
            countryHint="🇮🇳 India"
            accentColor="#d86e88"
            photo={leftPhoto}
            transform={leftTransform}
            filterCss={activeFilter.css}
            onPhotoChange={setLeftPhoto}
            onTransformChange={setLeftTransform}
          />
          {galleryPhotos.length > 0 && (
            <button
              type="button"
              onClick={() => setPickerSide("left")}
              className="mt-2 inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-full border border-border bg-paper text-[11px] font-medium text-foreground hover:border-[#d86e88] hover:bg-card cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#d86e88]" />
              Pick from Our Gallery
            </button>
          )}
        </motion.div>

        {/* CENTER LIVE PURIKURA COMPOSITION PREVIEW */}
        <div className="order-1 space-y-3 lg:order-2 lg:col-span-6">
          <div
            className="relative overflow-hidden rounded-[2rem] border-2 border-[#ebd0dc] p-3 shadow-lg dark:border-[#4b3844]"
            style={{
              background: `linear-gradient(135deg, ${activeBackdrop.colors[0]}, ${activeBackdrop.colors[2]})`,
            }}
          >
            {/* Soft animated sparkles in the booth surround */}
            {!prefersReduced && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden"
              >
                <motion.span
                  animate={{ opacity: [0.35, 1, 0.35], scale: [0.8, 1.15, 0.8] }}
                  transition={{ duration: 2.6, repeat: Infinity }}
                  className="absolute left-4 top-3 text-sm"
                >
                  ✨
                </motion.span>
                <motion.span
                  animate={{ opacity: [0.4, 1, 0.4], y: [0, -5, 0] }}
                  transition={{ duration: 3.1, repeat: Infinity, delay: 0.6 }}
                  className="absolute right-5 top-4 text-sm"
                >
                  🌸
                </motion.span>
                <motion.span
                  animate={{ opacity: [0.35, 0.95, 0.35], scale: [0.85, 1.2, 0.85] }}
                  transition={{ duration: 2.9, repeat: Infinity, delay: 1.1 }}
                  className="absolute bottom-4 left-6 text-xs"
                >
                  💫
                </motion.span>
              </div>
            )}

            {/* Pulsing Heart Connection Badge when both photos meet */}
            <div className="relative mb-2 flex items-center justify-center gap-2">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#d86e88]/50" />
              <motion.span
                animate={
                  prefersReduced || !bothUploaded
                    ? undefined
                    : { scale: [1, 1.14, 1] }
                }
                transition={{ duration: 1.8, repeat: Infinity }}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/85 px-3 py-1 text-[10.5px] font-bold text-[#9e3e5a] shadow-xs dark:bg-[#2f2228]/90 dark:text-[#f5b4c8]"
              >
                <Heart className="h-3 w-3 fill-[#ec7fa1] text-[#ec7fa1]" />
                {bothUploaded ? "Connected Together" : "Upload both sides"}
              </motion.span>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#d86e88]/50" />
            </div>

            {/* Live Canvas Preview */}
            <motion.div
              key={capturePop}
              initial={
                prefersReduced || capturePop === 0 ? false : { scale: 0.94 }
              }
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 280, damping: 20 }}
              className="relative mx-auto flex items-center justify-center overflow-hidden rounded-2xl shadow-md"
            >
              <canvas
                ref={previewCanvasRef}
                className={cn(
                  "h-auto max-w-full rounded-2xl",
                  config.format === "vertical_strip"
                    ? "max-h-[460px] w-auto"
                    : "w-full"
                )}
              />

              {/* Countdown overlay */}
              {countdown !== null && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#3a2232]/35 backdrop-blur-[2px]">
                  <span className="font-serif text-7xl font-bold text-white drop-shadow-xl">
                    {countdown}
                  </span>
                </div>
              )}

              {/* Shutter flash */}
              {shutterFlash && (
                <div className="pointer-events-none absolute inset-0 bg-white/95" />
              )}
            </motion.div>
          </div>

          {/* Primary Capture + PNG Export + Save Bar */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Button
              type="button"
              onClick={() => void triggerShutterCapture()}
              disabled={countdown !== null}
              className="min-h-[44px] bg-gradient-to-r from-[#d86e88] to-[#9b72cf] text-white hover:opacity-95 border-0"
            >
              <Camera className="h-4 w-4" />
              Capture Photo
            </Button>
            <Button
              type="button"
              variant="soft"
              onClick={() => void handleExportPng()}
              disabled={isExporting || (!leftPhoto && !rightPhoto)}
              className="min-h-[44px]"
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Download PNG
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleSaveToGallery()}
              disabled={isSavingGallery || (!leftPhoto && !rightPhoto)}
              className="min-h-[44px]"
            >
              {isSavingGallery ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Save to Gallery
            </Button>
          </div>
          <p className="text-center text-[10.5px] text-muted-foreground">
            Saved photos stay safe in Gallery forever · Download anytime 💛
          </p>
        </div>

        {/* RIGHT PANEL */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="order-3 lg:col-span-3"
        >
          <PersonPhotoPanel
            side="right"
            label={config.rightName || profile.wifeName}
            countryHint="🇮🇩 Indonesia"
            accentColor="#9b72cf"
            photo={rightPhoto}
            transform={rightTransform}
            filterCss={activeFilter.css}
            onPhotoChange={setRightPhoto}
            onTransformChange={setRightTransform}
          />
          {galleryPhotos.length > 0 && (
            <button
              type="button"
              onClick={() => setPickerSide("right")}
              className="mt-2 inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-full border border-border bg-paper text-[11px] font-medium text-foreground hover:border-[#9b72cf] hover:bg-card cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#9b72cf]" />
              Pick from Our Gallery
            </button>
          )}
        </motion.div>
      </div>

      {/* Studio Control Tray (Pose · Style · Love Details · Output Format) */}
      <div className="rounded-3xl border border-[#ebd0dc] bg-paper-cream/55 p-4 dark:border-[#4b3844]">
        <div className="no-scrollbar mb-3.5 flex gap-1.5 overflow-x-auto pb-0.5">
          {([
            ["pose", "✨ 8 Romantic Poses"],
            ["style", "🌸 Purikura Style"],
            ["details", "💌 Long-Distance Details"],
            ["output", "🖼️ Print Format"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setControlTab(key)}
              className={cn(
                "min-h-[36px] shrink-0 rounded-full border px-3.5 text-xs font-semibold cursor-pointer transition-colors",
                controlTab === key
                  ? "border-[#d86e88] bg-[#d86e88] text-white"
                  : "border-border bg-paper text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {controlTab === "pose" && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PURIKURA_POSES.map((p) => {
              const active = config.pose === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, pose: p.id }))}
                  className={cn(
                    "flex min-h-[60px] flex-col items-start justify-center rounded-2xl border px-3 py-2 text-left transition-all cursor-pointer",
                    active
                      ? "border-[#d86e88] bg-[#fdeef4] shadow-xs dark:bg-[#3a2530]"
                      : "border-border bg-paper hover:border-[#e7b6c7]"
                  )}
                >
                  <span className="text-sm leading-none">
                    {p.emoji}{" "}
                    <span className="text-[10px] font-semibold text-[#c05d7b] dark:text-[#f2adc0]">
                      {p.jpText}
                    </span>
                  </span>
                  <span className="mt-1 text-[11.5px] font-semibold leading-tight text-foreground">
                    {p.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {controlTab === "style" && (
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                Shared Booth Backdrop
              </p>
              <div className="flex flex-wrap gap-2">
                {PURIKURA_BACKDROPS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, backdrop: b.id }))}
                    className={cn(
                      "inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3 text-xs font-medium cursor-pointer",
                      config.backdrop === b.id
                        ? "border-[#d86e88] bg-card text-foreground"
                        : "border-border bg-paper text-muted-foreground"
                    )}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-foreground/15"
                      style={{ background: b.swatch }}
                    />
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                Soft Beauty Filter
              </p>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {PURIKURA_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, filter: f.id }))}
                    className={cn(
                      "min-h-[34px] shrink-0 rounded-full border px-3 text-xs font-medium cursor-pointer",
                      config.filter === f.id
                        ? "border-[#9b72cf] bg-[#9b72cf]/15 text-foreground"
                        : "border-border bg-paper text-muted-foreground"
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {([
                ["showStickers", "✨ Stickers & Bows"],
                ["showJapaneseText", "🇯🇵 Japanese Text"],
                ["showRouteBanner", "✈️ Route Pill"],
                ["showDateStamp", "📅 Date Stamp"],
              ] as const).map(([field, lbl]) => {
                const on = config[field];
                return (
                  <button
                    key={field}
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, [field]: !c[field] }))}
                    className={cn(
                      "min-h-[36px] rounded-full border px-3.5 text-xs font-medium cursor-pointer",
                      on
                        ? "border-[#d86e88] bg-[#d86e88]/16 text-foreground"
                        : "border-border bg-paper text-muted-foreground"
                    )}
                  >
                    {on ? "✓ " : ""}
                    {lbl}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {controlTab === "details" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="pk-left">Left Name</Label>
              <Input
                id="pk-left"
                value={config.leftName}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, leftName: e.target.value }))
                }
                maxLength={28}
                className="text-[16px] sm:text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pk-right">Right Name</Label>
              <Input
                id="pk-right"
                value={config.rightName}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, rightName: e.target.value }))
                }
                maxLength={28}
                className="text-[16px] sm:text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pk-route">Distance / Route Badge</Label>
              <Input
                id="pk-route"
                value={config.routeLabel}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, routeLabel: e.target.value }))
                }
                maxLength={40}
                placeholder="INDIA ❤️ INDONESIA"
                className="text-[16px] sm:text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pk-date">Anniversary / Date Stamp</Label>
              <Input
                id="pk-date"
                value={config.anniversaryDate}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, anniversaryDate: e.target.value }))
                }
                maxLength={32}
                placeholder="16 Nov 2026"
                className="text-[16px] sm:text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pk-caption">Romantic Caption</Label>
              <Input
                id="pk-caption"
                value={config.caption}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, caption: e.target.value }))
                }
                maxLength={60}
                placeholder={`${profile.husbandName} & ${profile.wifeName}`}
                className="text-[16px] sm:text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pk-sub">Long-Distance Message</Label>
              <Input
                id="pk-sub"
                value={config.subtitle}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, subtitle: e.target.value }))
                }
                maxLength={80}
                placeholder="Miles Apart, Together at Heart"
                className="text-[16px] sm:text-xs"
              />
            </div>
          </div>
        )}

        {controlTab === "output" && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {PURIKURA_FORMATS.map((f) => {
              const active = config.format === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, format: f.id }))}
                  className={cn(
                    "flex flex-col items-start rounded-2xl border p-3 text-left cursor-pointer transition-all",
                    active
                      ? "border-[#9b72cf] bg-[#f3ecfc] shadow-xs dark:bg-[#312642]"
                      : "border-border bg-paper hover:border-[#cdb5eb]"
                  )}
                >
                  <span className="flex items-center gap-1 text-xs font-bold text-foreground">
                    <Sparkles className="h-3 w-3 text-[#d86e88]" />
                    {f.label}
                  </span>
                  <span className="mt-0.5 text-[10.5px] text-muted-foreground">
                    {f.sub}
                  </span>
                  <span className="mt-1 font-mono text-[9.5px] text-muted-foreground/80">
                    {f.width}×{f.height} PNG
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Pick from Our Private Gallery Dialog */}
      <Dialog
        open={pickerSide !== null}
        onOpenChange={(open) => !open && !isPickingFromGallery && setPickerSide(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg">
              Pick for {pickerSide === "left" ? config.leftName : config.rightName}
            </DialogTitle>
            <DialogDescription>
              Choose any photo already saved in Our Gallery.
            </DialogDescription>
          </DialogHeader>
          {isPickingFromGallery ? (
            <div className="flex h-36 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#d86e88]" />
            </div>
          ) : (
            <div className="pane-scroll grid max-h-[55vh] grid-cols-3 gap-2 overflow-y-auto pr-1">
              {galleryPhotos.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void handlePickFromGallery(p)}
                  className="group overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-[#d86e88] cursor-pointer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.signedUrl}
                    alt={p.caption || "Memory photo"}
                    className="aspect-square w-full object-cover transition-transform group-hover:scale-105"
                  />
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
