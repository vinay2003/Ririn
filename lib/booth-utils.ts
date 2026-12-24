import type { SharedBoothLayout } from "@/lib/types";

export type BoothLayoutKey = "single" | "split2" | "strip3" | "grid4" | "strip4";
export type FilterKey = "original" | "warm" | "sunset" | "bw" | "sepia";
export type FrameKey = "ivory" | "sakura" | "espresso" | "blush" | "amber";
export type StampKey =
  | "none"
  | "hearts"
  | "cities"
  | "wedding"
  | "vcall"
  | "tokyo"
  | "ramen"
  | "matcha";

export const BOOTH_FILTERS: Array<{ key: FilterKey; label: string; css: string }> = [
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

export const BOOTH_FRAMES: Array<{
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
    key: "sakura",
    label: "Sakura",
    bg: "#FBEAF0",
    text: "#45232E",
    sub: "#A06275",
    swatch: "#EC9AB0",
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

export const BOOTH_STAMPS: Array<{
  key: StampKey;
  label: string;
  badgeText: string;
}> = [
  { key: "none", label: "Clean", badgeText: "" },
  { key: "hearts", label: "💛 Hearts", badgeText: "💛 Forever Together 💛" },
  { key: "cities", label: "🌏 JKT↔IND", badgeText: "Jakarta ↔ India · Same Sky" },
  { key: "wedding", label: "💍 16 Nov", badgeText: "16 Nov 2026 · Wifey & Hubby" },
  { key: "vcall", label: "🌙 Vcall", badgeText: "Late-Night Vcall Date" },
  { key: "tokyo", label: "🌸 Tokyo", badgeText: "🇯🇵 Our Japan Dream · Sakura Date" },
  { key: "ramen", label: "🍜 Ramen", badgeText: "🍜 Ramen & Street Food Date" },
  { key: "matcha", label: "🍵 Matcha", badgeText: "🍵 Matcha & My Favorite Person" },
];

export function getSlotCountForLayout(layout: BoothLayoutKey): number {
  if (layout === "single") return 1;
  if (layout === "split2") return 2;
  if (layout === "strip3") return 3;
  return 4;
}

export function getDefaultOwnersForSharedLayout(
  layout: SharedBoothLayout,
  starter: "vinay" | "ririn"
): Array<"vinay" | "ririn"> {
  const other: "vinay" | "ririn" = starter === "vinay" ? "ririn" : "vinay";
  if (layout === "split2") return [starter, other];
  // Alternate cleanly so both partners appear balanced in 2×2 grid or 4-shot strip
  return [starter, other, starter, other];
}

/**
 * Draws a rounded rectangle path with graceful fallback for older Safari/WebView
 * where CanvasRenderingContext2D.roundRect may be unavailable.
 */
export function safeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, radius);
  } else {
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
  }
  ctx.closePath();
}

/**
 * Decodes a data: URL purely in JS without calling fetch("data:..."),
 * so it never gets blocked by strict Content-Security-Policy connect-src rules.
 */
export function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) throw new Error("Invalid data URL");
  const header = dataUrl.slice(0, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  const mimeMatch = header.match(/^data:([^;,]+)/i);
  const mimeType = mimeMatch?.[1] || "application/octet-stream";

  if (/;base64/i.test(header)) {
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  }

  return new Blob([decodeURIComponent(body)], { type: mimeType });
}

/**
 * Converts a canvas to a Blob directly (avoiding multi-MB base64 data URLs on mobile),
 * falling back to toDataURL -> dataUrlToBlob if toBlob returns null.
 */
export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: "image/png" | "image/jpeg" = "image/png",
  quality = 0.92
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob === "function") {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
            return;
          }
          try {
            resolve(dataUrlToBlob(canvas.toDataURL(mimeType, quality)));
          } catch (err) {
            reject(err);
          }
        },
        mimeType,
        quality
      );
      return;
    }

    try {
      resolve(dataUrlToBlob(canvas.toDataURL(mimeType, quality)));
    } catch (err) {
      reject(err);
    }
  });
}

export function sanitizeDownloadFilename(
  baseName: string,
  ext: "png" | "jpg" | "webp" = "png"
): string {
  const cleaned = baseName
    .toLowerCase()
    .replace(/\.(png|jpe?g|webp)$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return `${cleaned || "untuk-ririn-booth"}.${ext}`;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    link.remove();
  }, 250);
  // Give mobile Safari & Chrome download managers generous time to read the Blob URL.
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 15_000);
}

/**
 * Unified, CSP-safe, mobile-friendly download helper for all Photo Booth modes.
 * Always converts canvases and data URLs into real Blob object URLs before clicking <a download>.
 */
export async function downloadBoothImage(
  source: HTMLCanvasElement | Blob | string,
  filenameBase: string,
  ext: "png" | "jpg" = "png"
): Promise<boolean> {
  const mimeType = ext === "jpg" ? "image/jpeg" : "image/png";
  let blob: Blob;

  if (source instanceof Blob) {
    blob = source;
  } else if (typeof source === "string") {
    if (source.startsWith("data:")) {
      blob = dataUrlToBlob(source);
    } else if (/^https?:\/\//i.test(source)) {
      const res = await fetch(source, { mode: "cors", cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      blob = await res.blob();
    } else {
      const res = await fetch(source);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      blob = await res.blob();
    }
  } else {
    blob = await canvasToBlob(source, mimeType, ext === "jpg" ? 0.92 : 1);
  }

  const resolvedExt: "png" | "jpg" | "webp" = blob.type.includes("png")
    ? "png"
    : blob.type.includes("webp")
    ? "webp"
    : blob.type.includes("jpeg") || blob.type.includes("jpg")
    ? "jpg"
    : ext;

  const filename = sanitizeDownloadFilename(filenameBase, resolvedExt);
  triggerBlobDownload(blob, filename);
  return true;
}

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
  safeRoundRect(ctx, dx, dy, dw, dh, radius);
  ctx.clip();
  ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();
}

/**
 * Loads both data URLs and remote signed URLs safely without tainting the HTML5 Canvas
 * (fetches remote HTTPS images with CORS + no-store so cached non-CORS <img> responses never block export).
 */
async function loadSafeImage(
  src: string
): Promise<{ img: HTMLImageElement; cleanup?: () => void }> {
  let targetUrl = src;
  let cleanup: (() => void) | undefined;

  if (/^https?:\/\//i.test(src)) {
    const res = await fetch(src, { mode: "cors", cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch photo for stitching");
    const blob = await res.blob();
    targetUrl = URL.createObjectURL(blob);
    cleanup = () => URL.revokeObjectURL(targetUrl);
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => {
      cleanup?.();
      reject(new Error("Image load failed"));
    };
    el.src = targetUrl;
  });

  return { img, cleanup };
}

export async function renderBoothCanvas({
  layout,
  sources,
  filterKey,
  frameKey,
  stampKey,
  caption,
  lang,
}: {
  layout: BoothLayoutKey;
  sources: string[];
  filterKey: string;
  frameKey: string;
  stampKey: string;
  caption: string;
  lang: "id" | "en" | "tl";
}): Promise<string> {
  const activeFilter =
    BOOTH_FILTERS.find((f) => f.key === filterKey) ?? BOOTH_FILTERS[0];
  const activeFrame =
    BOOTH_FRAMES.find((f) => f.key === frameKey) ?? BOOTH_FRAMES[0];
  const activeStamp =
    BOOTH_STAMPS.find((s) => s.key === stampKey) ?? BOOTH_STAMPS[0];

  const count = sources.length;
  const isSideBySide = layout === "split2";
  const isGrid4 = layout === "grid4";
  const isSingle = layout === "single" || count === 1;

  let canvasW = 720;
  let canvasH = 900;
  const pad = 40;
  const gap = 22;
  const footerH = 152;
  const boxes: Array<{ x: number; y: number; w: number; h: number }> = [];

  if (isSideBySide) {
    canvasW = 1200;
    const cellW = Math.floor((canvasW - pad * 2 - gap) / 2);
    const cellH = Math.round(cellW * 1.15);
    canvasH = pad + cellH + footerH;
    boxes.push({ x: pad, y: pad, w: cellW, h: cellH });
    boxes.push({ x: pad + cellW + gap, y: pad, w: cellW, h: cellH });
  } else if (isGrid4) {
    canvasW = 1080;
    const cellW = Math.floor((canvasW - pad * 2 - gap) / 2);
    const cellH = Math.round(cellW * 0.96);
    canvasH = pad + cellH * 2 + gap + footerH;
    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      boxes.push({
        x: pad + col * (cellW + gap),
        y: pad + row * (cellH + gap),
        w: cellW,
        h: cellH,
      });
    }
  } else if (isSingle) {
    canvasW = 920;
    const cellW = canvasW - pad * 2;
    const cellH = Math.round(cellW * 0.92);
    canvasH = pad + cellH + footerH;
    boxes.push({ x: pad, y: pad, w: cellW, h: cellH });
  } else {
    canvasW = 720;
    const cellW = canvasW - pad * 2;
    const cellH = Math.round(cellW * 0.72);
    canvasH = pad + count * cellH + (count - 1) * gap + footerH;
    for (let i = 0; i < count; i++) {
      boxes.push({
        x: pad,
        y: pad + i * (cellH + gap),
        w: cellW,
        h: cellH,
      });
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  // Background frame
  ctx.fillStyle = activeFrame.bg;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Subtle gold inner border
  ctx.strokeStyle = "rgba(212, 155, 53, 0.36)";
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, canvasW - 28, canvasH - 28);

  const loaded = await Promise.all(sources.map(loadSafeImage));
  try {
    loaded.forEach(({ img }, idx) => {
      const box = boxes[idx];
      if (!box) return;
      ctx.save();
      ctx.filter = activeFilter.css;
      drawCoverImage(
        ctx,
        img,
        img.naturalWidth || img.width,
        img.naturalHeight || img.height,
        box.x,
        box.y,
        box.w,
        box.h,
        18
      );
      ctx.restore();
    });
  } finally {
    loaded.forEach((l) => l.cleanup?.());
  }

  // Subtle heart divider on split2!
  if (isSideBySide) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "44px system-ui, sans-serif";
    ctx.fillText("💛", canvasW / 2, pad + boxes[0].h / 2);
    ctx.restore();
  }

  // Keepsake footer text
  const centerX = canvasW / 2;
  const footerTop = canvasH - footerH;
  ctx.textAlign = "center";

  ctx.fillStyle = activeFrame.text;
  ctx.font = `italic 600 ${isSideBySide || isGrid4 ? 42 : 36}px Georgia, serif`;
  ctx.fillText(
    caption.trim() || "Vinay & Ririn",
    centerX,
    footerTop + (activeStamp.badgeText ? 48 : 58),
    canvasW - pad * 2
  );

  const dateLocale = lang === "id" ? "id-ID" : lang === "tl" ? "fil-PH" : "en-US";
  const dateText = new Intl.DateTimeFormat(dateLocale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  ctx.fillStyle = activeFrame.sub;
  ctx.font = `500 ${isSideBySide || isGrid4 ? 22 : 19}px system-ui, sans-serif`;
  ctx.fillText(
    `${caption.trim() ? "Vinay & Ririn · " : ""}${dateText} · 💛`,
    centerX,
    footerTop + (activeStamp.badgeText ? 88 : 102),
    canvasW - pad * 2
  );

  if (activeStamp.badgeText) {
    ctx.fillStyle = "#c88f2e";
    ctx.font = `700 ${isSideBySide || isGrid4 ? 19 : 16}px system-ui, sans-serif`;
    ctx.fillText(
      activeStamp.badgeText,
      centerX,
      footerTop + 124,
      canvasW - pad * 2
    );
  }

  return canvas.toDataURL("image/jpeg", 0.92);
}

export function playBoothSound(kind: "tick" | "shutter") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (kind === "tick") {
      osc.type = "sine";
      osc.frequency.value = 660;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } else {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.11);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }
    window.setTimeout(() => void ctx.close().catch(() => {}), 450);
  } catch {
    // Ignore audio restrictions
  }
}
