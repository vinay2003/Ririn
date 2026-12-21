"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  CameraOff,
  Download,
  ImagePlus,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { createClient } from "@/lib/supabase/client";
import {
  createPhotoUploadUrlsAction,
  savePhotoRecordsAction,
} from "@/lib/actions/photos";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type BoothLayout = 1 | 3 | 4;
type FilterKey = "original" | "warm" | "sunset" | "bw" | "sepia";
type FrameKey = "ivory" | "espresso" | "blush" | "amber";

const FILTERS: Array<{ key: FilterKey; label: string; css: string }> = [
  { key: "original", label: "Natural", css: "none" },
  {
    key: "warm",
    label: "Warm Film",
    css: "contrast(1.04) saturate(1.12) sepia(0.16) brightness(1.03)",
  },
  {
    key: "sunset",
    label: "Sunset",
    css: "contrast(1.06) saturate(1.24) sepia(0.26) hue-rotate(-8deg)",
  },
  { key: "bw", label: "Soft B&W", css: "grayscale(1) contrast(1.08) brightness(1.04)" },
  { key: "sepia", label: "Vintage", css: "sepia(0.55) contrast(1.04) brightness(0.98)" },
];

const FRAMES: Array<{
  key: FrameKey;
  label: string;
  bg: string;
  text: string;
  sub: string;
  swatch: string;
}> = [
  {
    key: "ivory",
    label: "Ivory",
    bg: "#FAF6F0",
    text: "#2B221D",
    sub: "#8C7866",
    swatch: "#FAF6F0",
  },
  {
    key: "espresso",
    label: "Night",
    bg: "#2B221D",
    text: "#FCF9F4",
    sub: "#D8BE94",
    swatch: "#2B221D",
  },
  {
    key: "blush",
    label: "Blush",
    bg: "#F6E2E5",
    text: "#3A2327",
    sub: "#9A6C74",
    swatch: "#E8BAC2",
  },
  {
    key: "amber",
    label: "Gold",
    bg: "#F4E2B8",
    text: "#2E2212",
    sub: "#8B6926",
    swatch: "#D49B35",
  },
];

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  radius: number
) {
  const srcRatio = srcW / srcH;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcRatio > dstRatio) {
    sw = srcH * dstRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / dstRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(dx, dy, dw, dh, radius);
  ctx.clip();
  ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image load failed"));
    img.src = src;
  });
}

export function PhotoBoothView() {
  const router = useRouter();
  const { lang, dict } = useLanguage();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [layout, setLayout] = useState<BoothLayout>(3);
  const [filterKey, setFilterKey] = useState<FilterKey>("warm");
  const [frameKey, setFrameKey] = useState<FrameKey>("ivory");
  const [facing, setFacing] = useState<"user" | "environment">("user");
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

  const activeFilter = FILTERS.find((f) => f.key === filterKey) ?? FILTERS[0];
  const activeFrame = FRAMES.find((f) => f.key === frameKey) ?? FRAMES[0];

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
    async (mode: "user" | "environment" = facing) => {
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
            facingMode: mode,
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

  // Compose final high-res strip on <canvas> whenever frames/frame/filter/caption change
  useEffect(() => {
    if (framesData.length === 0) {
      return;
    }

    let cancelled = false;
    const renderStrip = async () => {
      const count = framesData.length;
      const isSingle = count === 1;
      const canvasW = isSingle ? 920 : 720;
      const pad = isSingle ? 48 : 38;
      const gap = 24;
      const photoW = canvasW - pad * 2;
      const photoH = isSingle ? Math.round(photoW * 0.92) : Math.round(photoW * 0.72);
      const footerH = isSingle ? 155 : 140;
      const canvasH = pad + count * photoH + (count - 1) * gap + footerH;

      const canvas = document.createElement("canvas");
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Frame backdrop
      ctx.fillStyle = activeFrame.bg;
      ctx.fillRect(0, 0, canvasW, canvasH);

      // Subtle inner border
      ctx.strokeStyle = "rgba(212, 155, 53, 0.35)";
      ctx.lineWidth = 3;
      ctx.strokeRect(12, 12, canvasW - 24, canvasH - 24);

      const imgs = await Promise.all(framesData.map(loadHtmlImage));
      if (cancelled) return;

      imgs.forEach((img, idx) => {
        const dy = pad + idx * (photoH + gap);
        ctx.save();
        ctx.filter = activeFilter.css;
        drawCoverImage(
          ctx,
          img,
          img.naturalWidth || img.width,
          img.naturalHeight || img.height,
          pad,
          dy,
          photoW,
          photoH,
          18
        );
        ctx.restore();
      });

      // Keepsake footer text
      const centerX = canvasW / 2;
      const footerTop = pad + count * photoH + (count - 1) * gap;
      ctx.textAlign = "center";

      ctx.fillStyle = activeFrame.text;
      ctx.font = `italic 600 ${isSingle ? 40 : 34}px Georgia, serif`;
      ctx.fillText(
        caption.trim() || "Vinay & Ririn",
        centerX,
        footerTop + 56,
        canvasW - pad * 2
      );

      const dateText = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-US", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date());

      ctx.fillStyle = activeFrame.sub;
      ctx.font = `500 ${isSingle ? 22 : 19}px system-ui, sans-serif`;
      ctx.fillText(
        `${caption.trim() ? "Vinay & Ririn · " : ""}${dateText} · 💛`,
        centerX,
        footerTop + 98,
        canvasW - pad * 2
      );

      if (!cancelled) {
        setStripDataUrl(canvas.toDataURL("image/jpeg", 0.92));
      }
    };

    void renderStrip();
    return () => {
      cancelled = true;
    };
  }, [activeFilter.css, activeFrame.bg, activeFrame.sub, activeFrame.text, caption, framesData, lang]);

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

    for (let i = 1; i <= layout; i++) {
      setShotIndex(i);
      for (let c = 3; c >= 1; c--) {
        setCountdown(c);
        await waitMs(750);
      }
      setCountdown(null);
      setFlash(true);
      const snap = snapVideoFrame();
      if (snap) captured.push(snap);
      await waitMs(220);
      setFlash(false);
      if (i < layout) await waitMs(420);
    }

    setFramesData(captured);
    setShotIndex(0);
    setIsCapturing(false);
  };

  const handleGalleryPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, layout);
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
    if (urls.length > 0) {
      setFramesData(urls);
    }
    e.target.value = "";
  };

  const visibleStripUrl = framesData.length > 0 ? stripDataUrl : null;

  const handleDownload = () => {
    if (!visibleStripUrl) return;
    const link = document.createElement("a");
    link.href = visibleStripUrl;
    link.download = `untuk-ririn-booth-${Date.now()}.jpg`;
    link.click();
  };

  const handleSaveToGallery = async () => {
    if (!visibleStripUrl || isSaving) return;
    setIsSaving(true);
    try {
      const resBlob = await fetch(visibleStripUrl).then((r) => r.blob());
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

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col overflow-hidden px-3 py-3 sm:px-5 sm:py-4">
      <div className="pane-scroll flex h-full min-h-0 flex-1 flex-col gap-5 overflow-y-auto rounded-[1.5rem] border border-border bg-paper p-4 paper-shadow sm:p-7">
        {/* Header */}
        <div className="border-b border-border/80 pb-4">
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

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Camera Stage & Controls */}
          <div className="space-y-4 lg:col-span-7">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-border bg-espresso/95 shadow-lg">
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
                <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-ivory/85">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-ivory/10 text-amber-gold">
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
                      className="min-h-[42px] border-ivory/35 bg-ivory/10 text-ivory hover:bg-ivory/20"
                    >
                      <ImagePlus className="h-4 w-4" />
                      {dict.booth.uploadFallback}
                    </Button>
                  </div>
                </div>
              )}

              {/* Countdown overlay */}
              {countdown !== null && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-espresso/35 backdrop-blur-[1px]">
                  <span className="font-serif text-8xl font-bold text-white drop-shadow-xl">
                    {countdown}
                  </span>
                  <span className="mt-2 rounded-full bg-espresso/75 px-3 py-1 text-xs font-medium text-ivory">
                    {dict.booth.shotProgress
                      .replace("{current}", String(shotIndex))
                      .replace("{total}", String(layout))}
                  </span>
                </div>
              )}

              {/* Shutter flash */}
              {flash && (
                <div className="pointer-events-none absolute inset-0 bg-white/90 transition-opacity" />
              )}
            </div>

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
                      : layout === 1
                      ? dict.booth.snapOne
                      : dict.booth.takeStrip}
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
                    <span className="hidden sm:inline">{dict.booth.flipCamera}</span>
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

            {/* Layout + Filter + Frame selectors */}
            <div className="space-y-3 rounded-2xl border border-border bg-paper-cream/55 p-3.5">
              <div>
                <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {dict.booth.layoutLabel}
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    [1, dict.booth.layoutSingle],
                    [3, dict.booth.layoutStrip3],
                    [4, dict.booth.layoutStrip4],
                  ] as const).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setLayout(val)}
                      className={cn(
                        "min-h-[36px] rounded-xl border px-2 text-xs font-medium cursor-pointer transition-colors",
                        layout === val
                          ? "border-amber-gold bg-espresso text-ivory"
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
                  {FILTERS.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setFilterKey(f.key)}
                      className={cn(
                        "min-h-[34px] shrink-0 rounded-full border px-3 text-xs font-medium cursor-pointer",
                        filterKey === f.key
                          ? "border-amber-gold bg-amber-gold/20 text-foreground"
                          : "border-border bg-paper text-muted-foreground hover:text-foreground"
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
                <div className="flex flex-wrap gap-2">
                  {FRAMES.map((fr) => (
                    <button
                      key={fr.key}
                      type="button"
                      onClick={() => setFrameKey(fr.key)}
                      className={cn(
                        "inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-medium cursor-pointer",
                        frameKey === fr.key
                          ? "border-amber-gold bg-card text-foreground"
                          : "border-border bg-paper text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-foreground/20"
                        style={{ backgroundColor: fr.swatch }}
                      />
                      {fr.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Strip Preview & Save/Download */}
          <div className="flex flex-col items-center gap-3 lg:col-span-5">
            {visibleStripUrl ? (
              <div className="w-full max-w-[300px] space-y-3">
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
                    {isSaving ? dict.booth.savingGallery : dict.booth.saveGalleryBtn}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleDownload}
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
      </div>
    </div>
  );
}
