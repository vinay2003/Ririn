"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Heart,
  ImagePlus,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { playBoothSound } from "@/lib/booth-utils";
import { useLanguage } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SlotCaptureDialogProps {
  open: boolean;
  slotLabel: string;
  poseSide: "left" | "right";
  filterCss: string;
  soundEnabled: boolean;
  isUploading?: boolean;
  onClose: () => void;
  onCaptured: (blob: Blob) => Promise<void> | void;
}

export function SlotCaptureDialog({
  open,
  slotLabel,
  poseSide,
  filterCss,
  soundEnabled,
  isUploading = false,
  onClose,
  onCaptured,
}: SlotCaptureDialogProps) {
  const { dict } = useLanguage();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [showPoseGuide, setShowPoseGuide] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }, []);

  const startCamera = useCallback(
    async (mode: "user" | "environment") => {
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
    [dict.booth.cameraError, stopCamera]
  );

  useEffect(() => {
    if (open) {
      queueMicrotask(() => void startCamera(facing));
    } else {
      queueMicrotask(() => stopCamera());
    }
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const snapNow = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || countdown !== null) return;

    for (let c = 3; c >= 1; c--) {
      setCountdown(c);
      if (soundEnabled) playBoothSound("tick");
      await new Promise((r) => window.setTimeout(r, 700));
    }
    setCountdown(null);
    setFlash(true);
    if (soundEnabled) playBoothSound("shutter");

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setFlash(false);
      return;
    }
    if (facing === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9)
    );
    await new Promise((r) => window.setTimeout(r, 180));
    setFlash(false);

    if (blob) {
      await onCaptured(blob);
      stopCamera();
      onClose();
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    await onCaptured(file);
    stopCamera();
    onClose();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isUploading) {
          stopCamera();
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-md p-4 sm:p-5">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg">{slotLabel}</DialogTitle>
          <DialogDescription>{dict.booth.poseGuideHint}</DialogDescription>
        </DialogHeader>

        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-ink-fixed">
          {cameraOn ? (
            <video
              ref={videoRef}
              playsInline
              muted
              style={{
                filter: filterCss,
                transform: facing === "user" ? "scaleX(-1)" : undefined,
              }}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-xs text-cream-fixed/80">
              <Camera className="h-7 w-7 text-amber-gold" />
              <p>{cameraError || dict.booth.startCamera}</p>
            </div>
          )}

          {/* Subtle half-heart guide overlay so both partners can align a heart pose together! */}
          {cameraOn && showPoseGuide && (
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-y-0 flex w-1/2 items-center",
                poseSide === "left"
                  ? "right-0 justify-end"
                  : "left-0 justify-start"
              )}
            >
              <svg
                viewBox="0 0 100 120"
                className={cn(
                  "h-36 w-28 opacity-45 drop-shadow",
                  poseSide === "right" && "-scale-x-100"
                )}
              >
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
            <div className="absolute inset-0 flex items-center justify-center bg-ink-fixed/35">
              <span className="font-serif text-7xl font-bold text-white drop-shadow-xl">
                {countdown}
              </span>
            </div>
          )}
          {flash && <div className="absolute inset-0 bg-white/90" />}
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleFile(e)}
          className="hidden"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={() => void snapNow()}
            disabled={!cameraOn || countdown !== null || isUploading}
            className="flex-1 min-h-[42px]"
          >
            {isUploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Camera className="h-4 w-4" />
            )}
            {isUploading ? dict.booth.savingGallery : dict.booth.snapOne}
          </Button>
          <Button
            type="button"
            variant="soft"
            onClick={() => fileRef.current?.click()}
            disabled={isUploading}
            className="min-h-[42px]"
          >
            <ImagePlus className="h-4 w-4" />
            {dict.booth.uploadFallback}
          </Button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => setShowPoseGuide((p) => !p)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium cursor-pointer",
              showPoseGuide
                ? "border-amber-gold bg-amber-gold/18 text-foreground"
                : "border-border bg-paper text-muted-foreground"
            )}
          >
            <Heart className="h-3 w-3 text-amber-gold" />
            {dict.booth.poseGuideToggle}
          </button>

          {cameraOn && (
            <button
              type="button"
              onClick={() => {
                const next = facing === "user" ? "environment" : "user";
                setFacing(next);
                void startCamera(next);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-paper px-3 py-1 text-[11px] font-medium text-foreground cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              {dict.booth.flipCamera}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
