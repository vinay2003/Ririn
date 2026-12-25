"use client";

import React, { useRef, useState } from "react";
import {
  FlipHorizontal2,
  ImagePlus,
  Loader2,
  Move,
  RotateCcw,
  Trash2,
  Upload,
  ZoomIn,
} from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_PERSON_TRANSFORM,
  loadPurikuraPhoto,
  type LoadedBoothPhoto,
  type PersonTransform,
} from "@/lib/purikura-engine";
import { cn } from "@/lib/utils";

interface PersonPhotoPanelProps {
  side: "left" | "right";
  label: string;
  countryHint: string;
  accentColor: string;
  photo: LoadedBoothPhoto | null;
  transform: PersonTransform;
  filterCss: string;
  onPhotoChange: (next: LoadedBoothPhoto | null) => void;
  onTransformChange: (next: PersonTransform) => void;
}

const MAX_BYTES = 12 * 1024 * 1024;

export function PersonPhotoPanel({
  side,
  label,
  countryHint,
  accentColor,
  photo,
  transform,
  filterCss,
  onPhotoChange,
  onTransformChange,
}: PersonPhotoPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    rectW: number;
    rectH: number;
  } | null>(null);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const processFile = async (file: File) => {
    const validType =
      file.type.startsWith("image/") ||
      /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
    if (!validType) {
      toast.error("Please pick an image file (JPG, PNG, WebP).");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Image is too large (max 12 MB).");
      return;
    }

    setIsLoading(true);
    try {
      const loaded = await loadPurikuraPhoto(file, file.name);
      if (photo?.objectUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(photo.objectUrl);
      }
      onPhotoChange(loaded);
      onTransformChange(DEFAULT_PERSON_TRANSFORM);
    } catch {
      toast.error("Could not read that photo. Please try another JPG/PNG.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void processFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  // Smooth mouse + touch drag-to-reposition inside preview box
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!photo) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: transform.x,
      origY: transform.y,
      rectW: rect.width || 200,
      rectH: rect.height || 240,
    };
    setIsPanning(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const d = dragRef.current;
    const dx = (e.clientX - d.startX) / (d.rectW * 0.42);
    const dy = (e.clientY - d.startY) / (d.rectH * 0.42);
    const nextX = Math.max(-1, Math.min(1, d.origX + dx));
    const nextY = Math.max(-1, Math.min(1, d.origY + dy));
    onTransformChange({ ...transform, x: nextX, y: nextY });
  };

  const onPointerUp = () => {
    dragRef.current = null;
    setIsPanning(false);
  };

  const isLowRes = photo && Math.min(photo.width, photo.height) < 350;

  return (
    <div className="flex flex-col gap-2.5 rounded-3xl border border-[#ebd0dc] bg-gradient-to-b from-[#fffafc] to-[#faf0f5] p-3.5 shadow-sm dark:border-[#4b3844] dark:from-[#292026] dark:to-[#241c22]">
      {/* Panel header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <p className="truncate font-serif text-sm font-semibold text-foreground">
              {label}
            </p>
          </div>
          <p className="truncate text-[10px] font-medium text-muted-foreground">
            {countryHint}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-border bg-paper px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground">
          {side === "left" ? "LEFT" : "RIGHT"}
        </span>
      </div>

      {/* Preview / Dropzone */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileInput}
        className="hidden"
      />

      {photo ? (
        <>
          <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className={cn(
              "relative aspect-[4/4.6] w-full overflow-hidden rounded-2xl border-2 border-white bg-card shadow-inner touch-none select-none dark:border-[#3e2f38]",
              isPanning ? "cursor-grabbing" : "cursor-grab"
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.objectUrl}
              alt={label}
              draggable={false}
              style={{
                filter: filterCss,
                transform: `translate(${transform.x * 22}%, ${
                  transform.y * 22
                }%) rotate(${transform.rotation}deg) scale(${
                  transform.zoom * (transform.flipX ? -1 : 1)
                }, ${transform.zoom})`,
              }}
              className="h-full w-full object-cover pointer-events-none"
            />
            <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-ink-fixed/70 px-2 py-0.5 text-[9.5px] font-medium text-cream-fixed backdrop-blur-xs">
              <Move className="h-2.5 w-2.5" />
              Drag
            </span>
            <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-ink-fixed/70 px-2 py-0.5 text-[9.5px] font-medium capitalize text-cream-fixed backdrop-blur-xs">
              {photo.orientation} · {photo.width}×{photo.height}
            </span>
          </div>

          {isLowRes && (
            <p className="rounded-xl bg-amber-gold/15 px-2.5 py-1 text-[10px] text-amber-gold">
              Tip: higher-res photo gives a sharper PNG export.
            </p>
          )}

          {/* Zoom slider */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <ZoomIn className="h-3 w-3 text-[#d86e88]" />
                Zoom
              </span>
              <span className="tabular-nums">{transform.zoom.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={1}
              max={2.6}
              step={0.02}
              value={transform.zoom}
              onChange={(e) =>
                onTransformChange({ ...transform, zoom: Number(e.target.value) })
              }
              aria-label={`${label} zoom`}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-border accent-[#d86e88]"
            />
          </div>

          {/* Tilt slider */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-medium text-muted-foreground">
              <span>Tilt</span>
              <span className="tabular-nums">{transform.rotation}°</span>
            </div>
            <input
              type="range"
              min={-12}
              max={12}
              step={1}
              value={transform.rotation}
              onChange={(e) =>
                onTransformChange({
                  ...transform,
                  rotation: Number(e.target.value),
                })
              }
              aria-label={`${label} tilt`}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-border accent-[#a480e8]"
            />
          </div>

          {/* Action buttons */}
          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() =>
                onTransformChange({ ...transform, flipX: !transform.flipX })
              }
              title="Flip"
              aria-label="Flip"
              className={cn(
                "inline-flex min-h-[34px] items-center justify-center rounded-xl border text-xs cursor-pointer transition-colors",
                transform.flipX
                  ? "border-[#d86e88] bg-[#d86e88]/15 text-foreground"
                  : "border-border bg-paper text-muted-foreground hover:text-foreground"
              )}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onTransformChange(DEFAULT_PERSON_TRANSFORM)}
              title="Reset"
              aria-label="Reset"
              className="inline-flex min-h-[34px] items-center justify-center rounded-xl border border-border bg-paper text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              title="Replace"
              aria-label="Replace"
              className="inline-flex min-h-[34px] items-center justify-center rounded-xl border border-border bg-paper text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (photo.objectUrl?.startsWith("blob:")) {
                  URL.revokeObjectURL(photo.objectUrl);
                }
                onPhotoChange(null);
                onTransformChange(DEFAULT_PERSON_TRANSFORM);
              }}
              title="Remove"
              aria-label="Remove"
              className="inline-flex min-h-[34px] items-center justify-center rounded-xl border border-border bg-paper text-muted-foreground hover:text-destructive cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={handleDrop}
          disabled={isLoading}
          className={cn(
            "flex aspect-[4/4.6] w-full flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed p-4 text-center transition-all cursor-pointer",
            isDraggingFile
              ? "border-[#d86e88] bg-[#fde8f0]/60 scale-[1.01]"
              : "border-[#e5bacb] bg-white/65 hover:border-[#d86e88] hover:bg-[#fff4f8] dark:border-[#513b47] dark:bg-black/15 dark:hover:bg-[#32232c]"
          )}
        >
          {isLoading ? (
            <Loader2 className="h-7 w-7 animate-spin text-[#d86e88]" />
          ) : (
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{ backgroundColor: accentColor }}
            >
              <ImagePlus className="h-6 w-6" />
            </div>
          )}
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-foreground">
              {isLoading ? "Loading..." : `Upload ${label}`}
            </p>
            <p className="text-[10.5px] text-muted-foreground">
              Tap or drop JPG / PNG
            </p>
          </div>
        </button>
      )}
    </div>
  );
}
