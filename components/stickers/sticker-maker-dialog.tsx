"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, Download, Loader2, Plus, RefreshCw, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useStickers } from "@/components/sticker-context";
import { useCoupleProfile } from "@/components/avatar-context";
import {
  BADGE_BG_PRESETS,
  MINI_STICKER_CORNERS,
  STICKER_BORDER_COLORS,
  STICKER_SHAPES,
} from "@/lib/emojis";
import {
  canvasToBlob,
  downloadBoothImage,
  safeRoundRect,
} from "@/lib/booth-utils";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import {
  createStickerUploadUrlAction,
  saveCustomStickerAction,
} from "@/lib/actions/stickers";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MakerTab = "photo" | "badge" | "pack";
type StickerShape = (typeof STICKER_SHAPES)[number]["id"];

function drawHeartPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
) {
  ctx.beginPath();
  const topCurveHeight = size * 0.3;
  ctx.moveTo(cx, cy + topCurveHeight);
  ctx.bezierCurveTo(cx, cy, cx - size / 2, cy, cx - size / 2, cy + topCurveHeight);
  ctx.bezierCurveTo(
    cx - size / 2,
    cy + (size + topCurveHeight) / 2,
    cx,
    cy + (size + topCurveHeight) / 1.32,
    cx,
    cy + size * 0.92
  );
  ctx.bezierCurveTo(
    cx,
    cy + (size + topCurveHeight) / 1.32,
    cx + size / 2,
    cy + (size + topCurveHeight) / 2,
    cx + size / 2,
    cy + topCurveHeight
  );
  ctx.bezierCurveTo(cx + size / 2, cy, cx, cy, cx, cy + topCurveHeight);
  ctx.closePath();
}

export function StickerMakerDialog({
  open,
  onOpenChange,
  initialTab = "photo",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: MakerTab;
}) {
  const { lang } = useLanguage();
  const profile = useCoupleProfile();
  const isId = lang === "id";
  const {
    stickers,
    setupRequired,
    markSetupRequired,
    refreshStickers,
    addStickerLocal,
    deleteSticker,
  } = useStickers();

  const [tab, setTab] = useState<MakerTab>(initialTab);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Photo sticker editor state
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [shape, setShape] = useState<StickerShape>("heart");
  const [borderHex, setBorderHex] = useState<string>(STICKER_BORDER_COLORS[0].hex);
  const [zoom, setZoom] = useState(1.1);
  const [stickerLabel, setStickerLabel] = useState("MISS U");
  const [cornerEmoji, setCornerEmoji] = useState<string>("💛");
  const [isSaving, setIsSaving] = useState(false);
  const [isRechecking, setIsRechecking] = useState(false);

  // Custom emoji badge state
  const [badgeLabel, setBadgeLabel] = useState("");
  const [badgeShortcode, setBadgeShortcode] = useState("");
  const [badgeEmoji, setBadgeEmoji] = useState("🫶");
  const [badgeBg, setBadgeBg] = useState<string>(BADGE_BG_PRESETS[0].bg);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Render live 512x512 custom sticker canvas
  useEffect(() => {
    if (!open || tab !== "photo" || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const S = 512;
    ctx.clearRect(0, 0, S, S);

    // Subtle soft glow behind sticker
    ctx.save();
    ctx.shadowColor = "rgba(43,34,29,0.28)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;

    const drawShapePath = (inset: number) => {
      if (shape === "circle") {
        ctx.beginPath();
        ctx.arc(S / 2, S / 2 - 12, S / 2 - inset, 0, Math.PI * 2);
        ctx.closePath();
      } else if (shape === "heart") {
        drawHeartPath(ctx, S / 2, inset * 0.85, S - inset * 1.9);
      } else if (shape === "polaroid") {
        safeRoundRect(
          ctx,
          inset + 22,
          inset - 6,
          S - (inset + 22) * 2,
          S - inset * 1.75,
          24
        );
      } else {
        safeRoundRect(ctx, inset, inset - 8, S - inset * 2, S - inset * 2, 72);
      }
    };

    // Outer die-cut sticker border
    drawShapePath(32);
    ctx.fillStyle = borderHex;
    ctx.fill();
    ctx.restore();

    // Inner photo clip region
    ctx.save();
    if (shape === "polaroid") {
      safeRoundRect(ctx, 74, 52, S - 148, S - 196, 14);
    } else {
      drawShapePath(54);
    }
    ctx.clip();

    if (sourceImg) {
      const iw = sourceImg.naturalWidth || sourceImg.width;
      const ih = sourceImg.naturalHeight || sourceImg.height;
      const baseScale = Math.max(S / iw, S / ih) * zoom;
      const dw = iw * baseScale;
      const dh = ih * baseScale;
      ctx.drawImage(sourceImg, (S - dw) / 2, (S - dh) / 2 - 12, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, S, S);
      g.addColorStop(0, "#fdf2f8");
      g.addColorStop(1, "#fef3c7");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
      ctx.fillStyle = "#8a6d52";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "700 28px system-ui, sans-serif";
      ctx.fillText(isId ? "Pilih Foto 💛" : "Pick a Photo 💛", S / 2, S / 2 - 20);
    }
    ctx.restore();

    // Caption pill on bottom
    const cleanText = stickerLabel.trim().slice(0, 22);
    if (cleanText) {
      ctx.save();
      ctx.font = "800 38px system-ui, sans-serif";
      const metrics = ctx.measureText(cleanText);
      const pillW = Math.min(S - 64, metrics.width + 58);
      const pillH = 62;
      const px = (S - pillW) / 2;
      const py = S - 92;

      ctx.shadowColor = "rgba(0,0,0,0.22)";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "#fffaf2";
      safeRoundRect(ctx, px, py, pillW, pillH, 31);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.lineWidth = 4;
      ctx.strokeStyle = borderHex;
      ctx.stroke();

      ctx.fillStyle = "#2b221d";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(cleanText, S / 2, py + pillH / 2 + 2, pillW - 30);
      ctx.restore();
    }

    // Corner mini-emoji stamp
    if (cornerEmoji) {
      ctx.save();
      ctx.font = "84px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.2)";
      ctx.shadowBlur = 10;
      ctx.fillText(cornerEmoji, S - 92, 92);
      ctx.restore();
    }
  }, [borderHex, cornerEmoji, isId, open, shape, sourceImg, stickerLabel, tab, zoom]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error(isId ? "Pilih file gambar saja ya." : "Please pick an image file.");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setSourceImg(img);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast.error(isId ? "Gambar gagal dibuka." : "Could not load image.");
    };
    img.src = url;
  };

  const formatSaveError = (err: unknown, fallbackLabel: string): string => {
    const raw = err instanceof Error ? err.message : String(err ?? "");
    const lower = raw.toLowerCase();
    const isMissingTable =
      lower.includes("missing_custom_stickers_table") ||
      lower.includes("pgrst205") ||
      (lower.includes("custom_stickers") &&
        (lower.includes("does not exist") ||
          lower.includes("schema cache") ||
          lower.includes("not found")));
    if (isMissingTable) {
      return isId
        ? "Tabel custom_stickers belum ada di Supabase. Jalankan supabase/migrations/0016_custom_stickers.sql di SQL Editor."
        : "The custom_stickers table isn't created yet. Run supabase/migrations/0016_custom_stickers.sql in Supabase SQL Editor.";
    }
    return raw ? `${fallbackLabel}: ${raw}` : fallbackLabel;
  };

  const handleRecheck = async () => {
    if (isRechecking) return;
    setIsRechecking(true);
    try {
      const ready = await refreshStickers();
      if (ready) {
        toast.success(
          isId
            ? "Tabel stiker sudah siap! Sekarang kamu bisa menyimpan. ✨"
            : "Sticker table is ready! You can save stickers now. ✨"
        );
      } else {
        toast.error(
          isId
            ? "Tabel custom_stickers masih belum ditemukan. Pastikan migrasi 0016 sudah dijalankan."
            : "custom_stickers table still not found. Make sure migration 0016 was executed."
        );
      }
    } finally {
      setIsRechecking(false);
    }
  };

  const handleSavePhotoSticker = async () => {
    if (!canvasRef.current || isSaving || setupRequired) return;
    setIsSaving(true);
    try {
      const blob = await canvasToBlob(canvasRef.current, "image/png", 1);

      const tokenRes = await createStickerUploadUrlAction("png");
      if (tokenRes.missingTable) {
        markSetupRequired(true);
        throw new Error("MISSING_CUSTOM_STICKERS_TABLE");
      }
      if (tokenRes.error || !tokenRes.path || !tokenRes.token) {
        throw new Error(tokenRes.error ?? "Upload token failed");
      }

      const supabase = createBrowserClient();
      const { error: upErr } = await supabase.storage
        .from("memories")
        .uploadToSignedUrl(tokenRes.path, tokenRes.token, blob, {
          contentType: "image/png",
        });
      if (upErr) throw upErr;

      const label = stickerLabel.trim() || (isId ? "Stiker Kita" : "Our Sticker");
      const saveRes = await saveCustomStickerAction({
        kind: "sticker",
        label,
        shortcode: label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "")
          .slice(0, 18),
        emoji_char: cornerEmoji || null,
        storage_path: tokenRes.path,
        style_tag: shape,
        bg_color: borderHex,
      });

      if (saveRes.missingTable) {
        markSetupRequired(true);
        throw new Error("MISSING_CUSTOM_STICKERS_TABLE");
      }
      if (saveRes.error || !saveRes.data) {
        throw new Error(saveRes.error ?? "Save failed");
      }

      addStickerLocal(saveRes.data);
      toast.success(isId ? "Stiker tersimpan di paket kita! ✨" : "Sticker saved to our pack! ✨");
      setTab("pack");
    } catch (err) {
      toast.error(
        formatSaveError(
          err,
          isId ? "Gagal menyimpan stiker" : "Could not save sticker"
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadSticker = () => {
    if (!canvasRef.current) return;
    void downloadBoothImage(
      canvasRef.current,
      stickerLabel.trim() || "our-sticker",
      "png"
    )
      .then(() => toast.success(isId ? "Stiker PNG diunduh ✨" : "Sticker PNG downloaded ✨"))
      .catch(() =>
        toast.error(isId ? "Gagal mengunduh stiker." : "Could not download sticker.")
      );
  };

  const handleSaveBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = badgeLabel.trim();
    if (!label || isSaving || setupRequired) return;
    setIsSaving(true);
    try {
      const saveRes = await saveCustomStickerAction({
        kind: "emoji",
        label,
        shortcode: (badgeShortcode || label)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "")
          .slice(0, 18),
        emoji_char: badgeEmoji || "💛",
        storage_path: null,
        style_tag: "badge",
        bg_color: badgeBg,
      });
      if (saveRes.missingTable) {
        markSetupRequired(true);
        throw new Error("MISSING_CUSTOM_STICKERS_TABLE");
      }
      if (saveRes.error || !saveRes.data) {
        throw new Error(saveRes.error ?? "Save failed");
      }
      addStickerLocal(saveRes.data);
      setBadgeLabel("");
      setBadgeShortcode("");
      toast.success(isId ? "Emoji kustom ditambahkan! 💛" : "Custom emoji added! 💛");
      setTab("pack");
    } catch (err) {
      toast.error(
        formatSaveError(
          err,
          isId ? "Gagal menyimpan emoji" : "Could not save custom emoji"
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      setTimeout(() => setConfirmDeleteId((c) => (c === id ? null : c)), 3000);
      return;
    }
    setConfirmDeleteId(null);
    const ok = await deleteSticker(id);
    if (ok) toast.success(isId ? "Stiker dihapus." : "Deleted.");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-xl">
            <Sparkles className="h-5 w-5 text-amber-gold" />
            {isId ? "Studio Stiker & Emoji Kita" : "Our Emoji & Sticker Studio"}
          </DialogTitle>
          <DialogDescription>
            {isId
              ? "Buat stiker foto atau emoji khusus berdua untuk Watch Party, Chat, Diary & Galeri!"
              : "Create custom photo stickers & emoji badges to share across Watch Party, Chat, Diary & Gallery!"}
          </DialogDescription>
        </DialogHeader>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1 rounded-full border border-border bg-paper-cream p-1">
          {(
            [
              { id: "photo", label: isId ? "Stiker Foto" : "Photo Sticker" },
              { id: "badge", label: isId ? "Emoji Kustom" : "Custom Emoji" },
              { id: "pack", label: `${isId ? "Koleksi" : "Our Pack"} (${stickers.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "min-h-[34px] rounded-full px-2 text-xs font-semibold transition-colors cursor-pointer",
                tab === t.id
                  ? "bg-[#2c2420] text-[#faf6f0] shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Setup required notice when migration 0016 hasn't been executed */}
        {setupRequired && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-2xl border border-amber-gold/45 bg-amber-gold/10 p-3 text-xs text-foreground"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-gold" />
              <div className="space-y-1">
                <p className="font-semibold">
                  {isId
                    ? "Pengaturan database diperlukan"
                    : "Database setup required"}
                </p>
                <p className="text-muted-foreground">
                  {isId ? (
                    <>
                      Tabel <code>custom_stickers</code> belum dibuat di Supabase.
                      Jalankan{" "}
                      <code>supabase/migrations/0016_custom_stickers.sql</code>{" "}
                      di Supabase SQL Editor (kamu tetap bisa mengunduh PNG).
                    </>
                  ) : (
                    <>
                      The <code>custom_stickers</code> table isn&apos;t created
                      in Supabase yet. Run{" "}
                      <code>supabase/migrations/0016_custom_stickers.sql</code>{" "}
                      in Supabase SQL Editor (PNG download still works).
                    </>
                  )}
                </p>
              </div>
            </div>
            <div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isRechecking}
                onClick={() => void handleRecheck()}
                className="h-7 rounded-full px-3 text-[11px]"
              >
                {isRechecking ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <RefreshCw className="h-3 w-3" />
                )}
                {isId ? "Cek Ulang" : "Recheck"}
              </Button>
            </div>
          </div>
        )}

        {/* ── TAB 1: PHOTO STICKER MAKER ──────────────────────────────────── */}
        {tab === "photo" && (
          <div className="space-y-3.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-paper-cream/60 p-3">
              <div
                className="relative flex h-52 w-52 items-center justify-center rounded-2xl border border-dashed border-border"
                style={{
                  backgroundImage:
                    "radial-gradient(circle, rgba(180,152,122,0.18) 1px, transparent 1px)",
                  backgroundSize: "14px 14px",
                }}
              >
                <canvas
                  ref={canvasRef}
                  width={512}
                  height={512}
                  className="h-48 w-48 object-contain"
                />
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-full"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {sourceImg
                    ? isId
                      ? "Ganti Foto"
                      : "Change Photo"
                    : isId
                    ? "Pilih Foto"
                    : "Pick Photo"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadSticker}
                  className="rounded-full"
                >
                  <Download className="h-3.5 w-3.5" />
                  PNG
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-muted-foreground">
                  {isId ? "Teks Stiker" : "Sticker Text"}
                </label>
                <input
                  type="text"
                  maxLength={22}
                  value={stickerLabel}
                  onChange={(e) => setStickerLabel(e.target.value)}
                  placeholder="MISS U"
                  className="min-h-[40px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-muted-foreground">
                  {isId ? "Zoom Foto" : "Photo Zoom"} ({zoom.toFixed(1)}x)
                </label>
                <input
                  type="range"
                  min={0.8}
                  max={2.4}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="mt-2.5 w-full accent-amber-gold"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-muted-foreground">
                {isId ? "Bentuk" : "Cutout Shape"}
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {STICKER_SHAPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setShape(s.id)}
                    className={cn(
                      "rounded-xl border py-1.5 text-[11px] font-semibold cursor-pointer",
                      shape === s.id
                        ? "border-amber-gold bg-amber-gold/20 text-foreground"
                        : "border-border bg-paper-cream text-muted-foreground"
                    )}
                  >
                    {isId ? s.labelId : s.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {STICKER_BORDER_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setBorderHex(c.hex)}
                    title={c.label}
                    className={cn(
                      "h-7 w-7 rounded-full border-2 cursor-pointer transition-transform hover:scale-105",
                      borderHex === c.hex ? "border-foreground" : "border-border"
                    )}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-muted-foreground">
                {isId ? "Emoji Sudut" : "Corner Emoji"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCornerEmoji("")}
                  className={cn(
                    "inline-flex h-8 items-center rounded-full border px-2.5 text-[10.5px] font-semibold cursor-pointer",
                    !cornerEmoji
                      ? "border-amber-gold bg-amber-gold/20"
                      : "border-border bg-paper-cream text-muted-foreground"
                  )}
                >
                  Off
                </button>
                {MINI_STICKER_CORNERS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setCornerEmoji(em)}
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-full border text-base cursor-pointer",
                      cornerEmoji === em
                        ? "border-amber-gold bg-amber-gold/25"
                        : "border-border bg-paper-cream"
                    )}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <Button
              type="button"
              disabled={isSaving || setupRequired}
              onClick={() => void handleSavePhotoSticker()}
              className="w-full rounded-full bg-[#2c2420] text-[#faf6f0] hover:bg-[#3d322c]"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {isId ? "Simpan ke Koleksi Stiker" : "Save to Our Sticker Pack"}
            </Button>
          </div>
        )}

        {/* ── TAB 2: CUSTOM EMOJI BADGE ───────────────────────────────────── */}
        {tab === "badge" && (
          <form onSubmit={handleSaveBadge} className="space-y-4">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-paper-cream/65 p-5">
              <span
                className="inline-flex min-h-[76px] min-w-[76px] items-center justify-center gap-2 rounded-3xl px-5 text-4xl shadow-md"
                style={{ backgroundColor: badgeBg }}
              >
                <span>{badgeEmoji || "💛"}</span>
              </span>
              <p className="mt-2 font-serif text-base font-bold text-foreground">
                {badgeLabel || (isId ? "Nama Emoji" : "Emoji Name")}
              </p>
              <p className="text-[11px] text-muted-foreground">
                :{(badgeShortcode || badgeLabel || "custom").toLowerCase().replace(/[^a-z0-9]+/g, "")}:
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-muted-foreground">
                  {isId ? "Label" : "Label"}
                </label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  value={badgeLabel}
                  onChange={(e) => setBadgeLabel(e.target.value)}
                  placeholder="Peluk!"
                  className="min-h-[40px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-muted-foreground">
                  {isId ? "Emoji / Simbol" : "Emoji"}
                </label>
                <input
                  type="text"
                  required
                  maxLength={12}
                  value={badgeEmoji}
                  onChange={(e) => setBadgeEmoji(e.target.value)}
                  placeholder="🫶"
                  className="min-h-[40px] w-full rounded-xl border border-border bg-paper-cream px-3 text-center text-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-muted-foreground">
                {isId ? "Warna Latar" : "Badge Color"}
              </p>
              <div className="flex flex-wrap gap-2">
                {BADGE_BG_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setBadgeBg(p.bg)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-[11px] font-semibold cursor-pointer",
                      badgeBg === p.bg ? "border-foreground ring-2 ring-amber-gold/50" : "border-border"
                    )}
                    style={{ backgroundColor: p.bg, color: p.text }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSaving || setupRequired || !badgeLabel.trim()}
              className="w-full rounded-full bg-[#2c2420] text-[#faf6f0] hover:bg-[#3d322c]"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {isId ? "Tambah Emoji Kustom" : "Add Custom Emoji"}
            </Button>
          </form>
        )}

        {/* ── TAB 3: OUR PACK ─────────────────────────────────────────────── */}
        {tab === "pack" && (
          <div className="space-y-3">
            {stickers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border py-10 text-center">
                <p className="text-3xl">✨</p>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {isId
                    ? "Belum ada stiker tersimpan."
                    : "No custom stickers or emojis yet."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                {stickers.map((st) => (
                  <div
                    key={st.id}
                    className="relative flex flex-col items-center gap-1 rounded-2xl border border-border bg-paper-cream/75 p-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => void handleDelete(st.id)}
                      aria-label="Delete"
                      className={cn(
                        "absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full cursor-pointer",
                        confirmDeleteId === st.id
                          ? "bg-rose-600 text-white"
                          : "bg-card/80 text-muted-foreground hover:text-rose-600"
                      )}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>

                    {st.kind === "sticker" && st.signedUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={st.signedUrl}
                        alt={st.label}
                        className="h-16 w-16 object-contain"
                      />
                    ) : (
                      <span
                        className="inline-flex h-14 w-14 items-center justify-center rounded-2xl text-3xl shadow-sm"
                        style={{ backgroundColor: st.bg_color || "#fef3c7" }}
                      >
                        {st.emoji_char || "💛"}
                      </span>
                    )}
                    <p className="max-w-full truncate text-[10.5px] font-semibold text-foreground">
                      {st.label}
                    </p>
                    <p className="text-[9px] text-muted-foreground">
                      by {st.author_key === "ririn" ? profile.wifeName : profile.husbandName}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
