"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  Camera,
  CameraOff,
  Download,
  Heart,
  ImagePlus,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
  Users,
  Video,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { createClient } from "@/lib/supabase/client";
import {
  BOOTH_FILTERS,
  BOOTH_FRAMES,
  BOOTH_STAMPS,
  dataUrlToBlob,
  downloadBoothImage,
  getSlotCountForLayout,
  playBoothSound,
  renderBoothCanvas,
  type BoothLayoutKey,
  type FilterKey,
  type FrameKey,
  type StampKey,
} from "@/lib/booth-utils";
import {
  createPhotoUploadUrlsAction,
  savePhotoRecordsAction,
} from "@/lib/actions/photos";
import type { SignedBoothSession, SignedPhoto } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

const TogetherBoothPanel = dynamic(
  () => import("./together-booth-panel").then((mod) => mod.TogetherBoothPanel),
  { ssr: false, loading: () => <Skeleton className="h-80 w-full rounded-2xl" /> }
);
const PurikuraStudio = dynamic(
  () => import("./purikura-studio").then((mod) => mod.PurikuraStudio),
  { ssr: false, loading: () => <Skeleton className="h-80 w-full rounded-2xl" /> }
);
const LiveCallBooth = dynamic(
  () => import("./live-call-booth").then((mod) => mod.LiveCallBooth),
  { ssr: false, loading: () => <Skeleton className="h-80 w-full rounded-2xl" /> }
);

const SOUND_KEY = "ririn_booth_sound";

export function PhotoBoothView({
  initialSharedSessions = [],
  galleryPhotos = [],
}: {
  initialSharedSessions?: SignedBoothSession[];
  galleryPhotos?: SignedPhoto[];
}) {
  const router = useRouter();
  const { lang, dict } = useLanguage();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<"live" | "purikura" | "together" | "solo">(
    "purikura"
  );
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Solo Booth state
  const [layout, setLayout] = useState<BoothLayoutKey>("split2");
  const [filterKey, setFilterKey] = useState<FilterKey>("warm");
  const [frameKey, setFrameKey] = useState<FrameKey>("ivory");
  const [stampKey, setStampKey] = useState<StampKey>("cities");
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [showPoseGuide, setShowPoseGuide] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [shotIndex, setShotIndex] = useState<number>(0);
  const [flash, setFlash] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);

  const [framesData, setFramesData] = useState<string[]>([]);
  const [stripDataUrl, setStripDataUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const activeFilter =
    BOOTH_FILTERS.find((f) => f.key === filterKey) ?? BOOTH_FILTERS[0];
  const slotTotal = getSlotCountForLayout(layout);

  useEffect(() => {
    try {
      if (localStorage.getItem(SOUND_KEY) === "0") {
        queueMicrotask(() => setSoundEnabled(false));
      }
    } catch {
      // Ignore
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOn(false);
  }, []);

  const startCamera = useCallback(
    async (camMode: "user" | "environment" = facing) => {
      setCameraError(null);
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraError(dict.booth.cameraError);
        return;
      }
      stopCamera();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: camMode,
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        streamRef.current = stream;
        setCameraOn(true);
        requestAnimationFrame(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            void videoRef.current.play().catch(() => {});
          }
        });
      } catch {
        setCameraError(dict.booth.cameraError);
        setCameraOn(false);
      }
    },
    [dict.booth.cameraError, facing, stopCamera]
  );

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // Compose final solo strip on <canvas>
  useEffect(() => {
    if (framesData.length === 0) return;

    let cancelled = false;
    void renderBoothCanvas({
      layout,
      sources: framesData,
      filterKey,
      frameKey,
      stampKey,
      caption,
      lang,
    })
      .then((url) => {
        if (!cancelled) setStripDataUrl(url);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [caption, filterKey, frameKey, framesData, lang, layout, stampKey]);

  const snapVideoFrame = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    if (facing === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.92);
  }, [facing]);

  const waitMs = (ms: number) =>
    new Promise((resolve) => window.setTimeout(resolve, ms));

  const runBoothSequence = async () => {
    if (!cameraOn || isCapturing) return;
    setIsCapturing(true);
    setFramesData([]);
    const captured: string[] = [];

    for (let i = 1; i <= slotTotal; i++) {
      setShotIndex(i);
      for (let c = 3; c >= 1; c--) {
        setCountdown(c);
        if (soundEnabled) playBoothSound("tick");
        await waitMs(720);
      }
      setCountdown(null);
      setFlash(true);
      if (soundEnabled) playBoothSound("shutter");
      const snap = snapVideoFrame();
      if (snap) {
        captured.push(snap);
        setFramesData([...captured]);
      }
      await waitMs(200);
      setFlash(false);
      if (i < slotTotal) await waitMs(380);
    }

    setShotIndex(0);
    setIsCapturing(false);
  };

  const handleGalleryPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, slotTotal);
    e.target.value = "";
    if (files.length === 0) return;

    const urls: string[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Read failed"));
        reader.readAsDataURL(file);
      });
      urls.push(dataUrl);
    }
    if (urls.length > 0) setFramesData(urls);
  };

  const visibleStripUrl = framesData.length > 0 ? stripDataUrl : null;

  const handleDownload = async () => {
    if (!visibleStripUrl) return;
    try {
      await downloadBoothImage(
        visibleStripUrl,
        `untuk-ririn-booth-${Date.now()}`,
        "jpg"
      );
      toast.success("Photo booth image downloaded 💛");
    } catch {
      toast.error(dict.common.errorGeneric);
    }
  };

  const handleSaveToGallery = async () => {
    if (!visibleStripUrl || isSaving) return;
    setIsSaving(true);
    try {
      const resBlob = dataUrlToBlob(visibleStripUrl);
      const tokenRes = await createPhotoUploadUrlsAction([{ ext: "jpg" }]);
      if (tokenRes.error || !tokenRes.data?.[0]) {
        toast.error(tokenRes.error ?? dict.common.errorGeneric);
        return;
      }

      const { path, token } = tokenRes.data[0];
      const supabase = createClient();
      const { error: uploadErr } = await supabase.storage
        .from("memories")
        .uploadToSignedUrl(path, token, resBlob, {
          contentType: "image/jpeg",
          upsert: false,
        });

      if (uploadErr) {
        toast.error(uploadErr.message);
        return;
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const saveRes = await savePhotoRecordsAction([
        {
          storage_path: path,
          caption: caption.trim() || "Photo Booth 💛",
          taken_on: todayIso,
        },
      ]);

      if (saveRes.error) {
        toast.error(saveRes.error);
        return;
      }

      toast.success(dict.booth.savedToast);
      router.refresh();
    } catch {
      toast.error(dict.common.errorGeneric);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem(SOUND_KEY, next ? "1" : "0");
    } catch {
      // Ignore
    }
  };

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col overflow-hidden px-2.5 py-2 sm:px-4 sm:py-3">
      <div className="pane-scroll page-scroll-pad h-full min-h-0 flex-1 space-y-3 overflow-y-auto rounded-[1.5rem] border border-border bg-paper p-3 paper-shadow sm:p-5">
        {/* Header + Mode Switcher + Sound */}
        <div className="flex flex-col items-start justify-between gap-3 border-b border-border/80 pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-gold">
              {dict.booth.eyebrow}
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-foreground sm:text-4xl">
              {dict.booth.title}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {dict.booth.subtitle}
            </p>
          </div>

          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="no-scrollbar flex flex-1 items-center gap-1 overflow-x-auto rounded-full border border-border bg-paper-cream/70 p-1 sm:flex-none">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setMode("live");
                }}
                className={cn(
                  "inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1 rounded-full px-2.5 text-[11px] font-semibold cursor-pointer transition-colors sm:px-3 sm:text-xs",
                  mode === "live"
                    ? "bg-emerald-600 text-white"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Video className="h-3 w-3 shrink-0" />
                <span>Live Call</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setMode("purikura");
                }}
                className={cn(
                  "inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1 rounded-full px-2.5 text-[11px] font-semibold cursor-pointer transition-colors sm:px-3 sm:text-xs",
                  mode === "purikura"
                    ? "bg-gradient-to-r from-[#d86e88] to-[#9b72cf] text-white"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                <span>Purikura</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setMode("together");
                }}
                className={cn(
                  "inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1 rounded-full px-2.5 text-[11px] font-semibold cursor-pointer transition-colors sm:px-3 sm:text-xs",
                  mode === "together"
                    ? "bg-ink-fixed text-cream-fixed"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Users className="h-3 w-3 shrink-0" />
                <span>{dict.booth.modeTogether}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("solo")}
                className={cn(
                  "inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1 rounded-full px-2.5 text-[11px] font-semibold cursor-pointer transition-colors sm:px-3 sm:text-xs",
                  mode === "solo"
                    ? "bg-ink-fixed text-cream-fixed"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Camera className="h-3 w-3 shrink-0" />
                <span>{dict.booth.modeSolo}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? dict.game.soundOn : dict.game.soundOff}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-paper-cream/70 text-foreground hover:bg-card cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-amber-gold" />
              ) : (
                <VolumeX className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
          </div>
        </div>

        {mode === "live" ? (
          <LiveCallBooth soundEnabled={soundEnabled} />
        ) : mode === "purikura" ? (
          <PurikuraStudio
            soundEnabled={soundEnabled}
            galleryPhotos={galleryPhotos}
          />
        ) : mode === "together" ? (
          <TogetherBoothPanel
            initialSessions={initialSharedSessions}
            soundEnabled={soundEnabled}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Camera Stage & Controls */}
            <div className="space-y-4 lg:col-span-7">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-border bg-ink-fixed/95 shadow-lg">
                {cameraOn ? (
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    style={{
                      filter: activeFilter.css,
                      transform: facing === "user" ? "scaleX(-1)" : undefined,
                    }}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-cream-fixed/85">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-cream-fixed/10 text-amber-gold">
                      <Camera className="h-8 w-8" />
                    </div>
                    <p className="max-w-sm text-sm leading-relaxed">
                      {cameraError || dict.booth.subtitle}
                    </p>
                    <div className="mt-1 flex flex-wrap justify-center gap-2">
                      <Button
                        type="button"
                        onClick={() => void startCamera(facing)}
                        className="min-h-[42px]"
                      >
                        <Camera className="h-4 w-4" />
                        {dict.booth.startCamera}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[42px] border-cream-fixed/35 bg-cream-fixed/10 text-cream-fixed hover:bg-cream-fixed/20"
                      >
                        <ImagePlus className="h-4 w-4" />
                        {dict.booth.uploadFallback}
                      </Button>
                    </div>
                  </div>
                )}

                {cameraOn && showPoseGuide && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 flex w-1/2 items-center justify-end"
                  >
                    <svg viewBox="0 0 100 120" className="h-40 w-32 opacity-40">
                      <path
                        d="M100 112 C45 82 14 55 14 32 C14 14 29 4 46 4 C66 4 86 18 100 36"
                        fill="none"
                        stroke="#FDE68A"
                        strokeWidth="3.5"
                        strokeDasharray="6 6"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                )}

                {countdown !== null && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink-fixed/35 backdrop-blur-[1px]">
                    <span className="font-serif text-8xl font-bold text-white drop-shadow-xl">
                      {countdown}
                    </span>
                    <span className="mt-2 rounded-full bg-ink-fixed/75 px-3 py-1 text-xs font-medium text-cream-fixed">
                      {dict.booth.shotProgress
                        .replace("{current}", String(shotIndex))
                        .replace("{total}", String(slotTotal))}
                    </span>
                  </div>
                )}

                {flash && (
                  <div className="pointer-events-none absolute inset-0 bg-white/90" />
                )}
              </div>

              {/* Live captured thumbnails strip */}
              {framesData.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {framesData.map((url, idx) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={idx}
                      src={url}
                      alt={`Shot ${idx + 1}`}
                      className="h-14 w-16 shrink-0 rounded-xl border border-amber-gold/50 object-cover"
                    />
                  ))}
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => void handleGalleryPick(e)}
                className="hidden"
              />

              {/* Primary action bar */}
              <div className="flex flex-wrap items-center gap-2">
                {cameraOn ? (
                  <>
                    <Button
                      type="button"
                      onClick={() => void runBoothSequence()}
                      disabled={isCapturing}
                      className="flex-1 min-h-[44px]"
                    >
                      <Sparkles className="h-4 w-4" />
                      {isCapturing
                        ? dict.booth.capturing
                        : slotTotal === 1
                        ? dict.booth.snapOne
                        : dict.booth.takeStrip}
                    </Button>
                    <Button
                      type="button"
                      variant="soft"
                      onClick={() => setShowPoseGuide((p) => !p)}
                      aria-label={dict.booth.poseGuideToggle}
                      className={cn(
                        "min-h-[44px]",
                        showPoseGuide && "border-amber-gold bg-amber-gold/20"
                      )}
                    >
                      <Heart className="h-4 w-4 text-amber-gold" />
                    </Button>
                    <Button
                      type="button"
                      variant="soft"
                      onClick={() => {
                        const next = facing === "user" ? "environment" : "user";
                        setFacing(next);
                        void startCamera(next);
                      }}
                      disabled={isCapturing}
                      className="min-h-[44px]"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={stopCamera}
                      disabled={isCapturing}
                      aria-label={dict.booth.stopCamera}
                      className="min-h-[44px]"
                    >
                      <CameraOff className="h-4 w-4" />
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      onClick={() => void startCamera(facing)}
                      className="flex-1 min-h-[44px]"
                    >
                      <Camera className="h-4 w-4" />
                      {dict.booth.startCamera}
                    </Button>
                    <Button
                      type="button"
                      variant="soft"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[44px]"
                    >
                      <ImagePlus className="h-4 w-4" />
                      {dict.booth.uploadFallback}
                    </Button>
                  </>
                )}
              </div>

              {/* Layout + Filter + Frame + Stamp selectors */}
              <div className="space-y-3 rounded-2xl border border-border bg-paper-cream/55 p-3.5">
                <div>
                  <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {dict.booth.layoutLabel}
                  </p>
                  <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                    {([
                      ["single", dict.booth.layoutSingle],
                      ["split2", dict.booth.layoutSplit2],
                      ["strip3", dict.booth.layoutStrip3],
                      ["grid4", dict.booth.layoutGrid4],
                      ["strip4", dict.booth.layoutStrip4],
                    ] as const).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setLayout(val);
                          setFramesData([]);
                        }}
                        className={cn(
                          "min-h-[34px] shrink-0 rounded-xl border px-3 text-xs font-medium cursor-pointer transition-colors",
                          layout === val
                            ? "border-amber-gold bg-ink-fixed text-cream-fixed"
                            : "border-border bg-paper text-foreground hover:bg-card"
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {dict.booth.filterLabel}
                  </p>
                  <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                    {BOOTH_FILTERS.map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setFilterKey(f.key)}
                        className={cn(
                          "min-h-[32px] shrink-0 rounded-full border px-3 text-xs font-medium cursor-pointer",
                          filterKey === f.key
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
                        onClick={() => setFrameKey(fr.key)}
                        className={cn(
                          "inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-xs font-medium cursor-pointer",
                          frameKey === fr.key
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
                        onClick={() => setStampKey(st.key)}
                        className={cn(
                          "min-h-[32px] shrink-0 rounded-full border px-3 text-xs font-medium cursor-pointer",
                          stampKey === st.key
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

            {/* Right: Live Strip Preview & Save/Download */}
            <div className="flex flex-col items-center gap-3 lg:col-span-5">
              {visibleStripUrl ? (
                <div className="w-full max-w-[320px] space-y-3">
                  <div className="overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-xl">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={visibleStripUrl}
                      alt="Photo Booth Strip"
                      className="h-auto w-full rounded-xl"
                    />
                  </div>

                  <Input
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    maxLength={120}
                    placeholder={dict.booth.captionPlaceholder}
                    className="min-h-[42px] text-[16px] sm:text-xs"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      onClick={() => void handleSaveToGallery()}
                      disabled={isSaving}
                      className="min-h-[42px]"
                    >
                      {isSaving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      {isSaving
                        ? dict.booth.savingGallery
                        : dict.booth.saveGalleryBtn}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleDownload()}
                      className="min-h-[42px]"
                    >
                      <Download className="h-4 w-4" />
                      {dict.booth.downloadBtn}
                    </Button>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setFramesData([]);
                      setStripDataUrl(null);
                    }}
                    className="w-full"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {dict.booth.retake}
                  </Button>
                </div>
              ) : (
                <div className="flex h-full min-h-[260px] w-full flex-col items-center justify-center rounded-3xl border border-dashed border-amber-gold/45 bg-paper-cream/45 px-6 py-10 text-center">
                  <span className="text-3xl">🎞️</span>
                  <p className="mt-3 font-serif text-lg font-semibold text-foreground">
                    {dict.booth.title}
                  </p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">
                    {dict.booth.subtitle}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
