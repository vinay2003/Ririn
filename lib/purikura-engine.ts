import { safeRoundRect } from "@/lib/booth-utils";

export type PurikuraPoseId =
  | "standing_together"
  | "heart_between_us"
  | "holding_hands"
  | "romantic_shoulder"
  | "japanese_purikura"
  | "cute_face_to_face"
  | "long_distance_love"
  | "matching_heart_hands";

export type PurikuraBackdropId =
  | "sakura_dream"
  | "lavender_arcade"
  | "sunset_beach"
  | "matcha_cream"
  | "tokyo_night";

export type PurikuraFilterId =
  | "natural"
  | "purikura_glow"
  | "sakura_soft"
  | "warm_film"
  | "lavender_mist"
  | "vintage_bw";

export type PurikuraOutputFormat =
  | "portrait_square"
  | "vertical_strip"
  | "collage_4"
  | "collage_6";

export interface PersonTransform {
  x: number; // -1..1 horizontal pan
  y: number; // -1..1 vertical pan
  zoom: number; // 1..2.6
  rotation: number; // -12..12 deg
  flipX: boolean;
}

export const DEFAULT_PERSON_TRANSFORM: PersonTransform = {
  x: 0,
  y: 0,
  zoom: 1,
  rotation: 0,
  flipX: false,
};

export interface LoadedBoothPhoto {
  objectUrl: string;
  width: number;
  height: number;
  aspectRatio: number;
  orientation: "portrait" | "landscape" | "square";
  fileName: string;
  img: HTMLImageElement;
}

export interface PurikuraConfig {
  pose: PurikuraPoseId;
  backdrop: PurikuraBackdropId;
  filter: PurikuraFilterId;
  format: PurikuraOutputFormat;
  leftName: string;
  rightName: string;
  routeLabel: string;
  anniversaryDate: string;
  caption: string;
  subtitle: string;
  showRouteBanner: boolean;
  showStickers: boolean;
  showJapaneseText: boolean;
  showDateStamp: boolean;
}

export const PURIKURA_POSES: Array<{
  id: PurikuraPoseId;
  emoji: string;
  label: string;
  labelId: string;
  jpText: string;
  feather: number; // 0..1 edge soften amount
  gapRatio: number; // negative = slight overlap, positive = airy spacing
  tiltDeg: number; // symmetric gentle inward tilt
  heartScale: number;
}> = [
  {
    id: "standing_together",
    emoji: "🫶",
    label: "Standing Together",
    labelId: "Berdiri Berdampingan",
    jpText: "ふたりで",
    feather: 0.24,
    gapRatio: -0.015,
    tiltDeg: 0,
    heartScale: 0.78,
  },
  {
    id: "heart_between_us",
    emoji: "💖",
    label: "Heart Between Us",
    labelId: "Hati di Antara Kita",
    jpText: "心はひとつ",
    feather: 0.16,
    gapRatio: 0.025,
    tiltDeg: 0,
    heartScale: 1.25,
  },
  {
    id: "holding_hands",
    emoji: "🤝",
    label: "Holding Hands",
    labelId: "Bergandengan Tangan",
    jpText: "手をつないで",
    feather: 0.26,
    gapRatio: -0.025,
    tiltDeg: 1.8,
    heartScale: 0.9,
  },
  {
    id: "romantic_shoulder",
    emoji: "🥰",
    label: "Romantic Shoulder Pose",
    labelId: "Bersandar Manis",
    jpText: "そばにいて",
    feather: 0.34,
    gapRatio: -0.055,
    tiltDeg: 2.8,
    heartScale: 0.85,
  },
  {
    id: "japanese_purikura",
    emoji: "🌸",
    label: "Japanese Purikura Couple",
    labelId: "Purikura Jepang",
    jpText: "ずっと一緒",
    feather: 0.1,
    gapRatio: 0.032,
    tiltDeg: -1.8,
    heartScale: 1.0,
  },
  {
    id: "cute_face_to_face",
    emoji: "😘",
    label: "Cute Face-to-Face",
    labelId: "Saling Berhadapan",
    jpText: "大好きだよ",
    feather: 0.08,
    gapRatio: 0.04,
    tiltDeg: 4.5,
    heartScale: 1.05,
  },
  {
    id: "long_distance_love",
    emoji: "✈️",
    label: "Long Distance Love",
    labelId: "Cinta Jarak Jauh",
    jpText: "距離を超えて",
    feather: 0.12,
    gapRatio: 0.05,
    tiltDeg: 0,
    heartScale: 1.1,
  },
  {
    id: "matching_heart_hands",
    emoji: "🫶",
    label: "Matching Heart Hands",
    labelId: "Pose Hati Berdua",
    jpText: "おそろい♡",
    feather: 0.22,
    gapRatio: -0.01,
    tiltDeg: 1.2,
    heartScale: 1.15,
  },
];

export const PURIKURA_BACKDROPS: Array<{
  id: PurikuraBackdropId;
  label: string;
  colors: [string, string, string];
  textDark: string;
  textSub: string;
  accent: string;
  frameColor: string;
  swatch: string;
  isDark: boolean;
}> = [
  {
    id: "sakura_dream",
    label: "Sakura",
    colors: ["#FDE8F0", "#FFF8FB", "#F4E5F7"],
    textDark: "#4B2B3A",
    textSub: "#946278",
    accent: "#EC7FA1",
    frameColor: "#FFFFFF",
    swatch: "linear-gradient(135deg,#FDE8F0,#E9C8F2)",
    isDark: false,
  },
  {
    id: "lavender_arcade",
    label: "Lavender",
    colors: ["#EBE4FA", "#FAF7FF", "#FCE7F3"],
    textDark: "#382B54",
    textSub: "#77669C",
    accent: "#A480E8",
    frameColor: "#FFFFFF",
    swatch: "linear-gradient(135deg,#DDD0F9,#F8CFE6)",
    isDark: false,
  },
  {
    id: "sunset_beach",
    label: "Sunset",
    colors: ["#FDE5D2", "#FFF6EA", "#FADCE5"],
    textDark: "#492D21",
    textSub: "#9A6C56",
    accent: "#E0974A",
    frameColor: "#FFFDF9",
    swatch: "linear-gradient(135deg,#FCD5B5,#F8C9D8)",
    isDark: false,
  },
  {
    id: "matcha_cream",
    label: "Matcha",
    colors: ["#E8F1E7", "#FBFDF9", "#F7EBF0"],
    textDark: "#2A3E2D",
    textSub: "#657E67",
    accent: "#6FA07A",
    frameColor: "#FFFFFF",
    swatch: "linear-gradient(135deg,#CFE3CE,#F4DCE6)",
    isDark: false,
  },
  {
    id: "tokyo_night",
    label: "Tokyo Night",
    colors: ["#261C33", "#3D2643", "#1F2038"],
    textDark: "#FFF5F9",
    textSub: "#E6C7D6",
    accent: "#F3B06B",
    frameColor: "#3A2840",
    swatch: "linear-gradient(135deg,#261C33,#633C6B)",
    isDark: true,
  },
];

export const PURIKURA_FILTERS: Array<{
  id: PurikuraFilterId;
  label: string;
  css: string;
  tint?: string;
}> = [
  { id: "natural", label: "Natural", css: "none" },
  {
    id: "purikura_glow",
    label: "Purikura Glow",
    css: "brightness(1.09) contrast(0.96) saturate(1.1) sepia(0.06)",
    tint: "rgba(255, 224, 236, 0.14)",
  },
  {
    id: "sakura_soft",
    label: "Sakura Soft",
    css: "brightness(1.06) contrast(1.02) saturate(1.18) sepia(0.14) hue-rotate(-10deg)",
    tint: "rgba(252, 198, 219, 0.16)",
  },
  {
    id: "warm_film",
    label: "Warm Film",
    css: "brightness(1.04) contrast(1.05) saturate(1.12) sepia(0.2)",
    tint: "rgba(246, 208, 148, 0.1)",
  },
  {
    id: "lavender_mist",
    label: "Lavender",
    css: "brightness(1.07) contrast(0.98) saturate(1.06) hue-rotate(8deg)",
    tint: "rgba(214, 198, 248, 0.16)",
  },
  {
    id: "vintage_bw",
    label: "Soft B&W",
    css: "grayscale(1) brightness(1.06) contrast(1.08)",
  },
];

export const PURIKURA_FORMATS: Array<{
  id: PurikuraOutputFormat;
  label: string;
  sub: string;
  width: number;
  height: number;
}> = [
  {
    id: "portrait_square",
    label: "Square",
    sub: "1:1 Portrait",
    width: 1200,
    height: 1200,
  },
  {
    id: "vertical_strip",
    label: "JP Strip",
    sub: "Vertical 3-Cut",
    width: 860,
    height: 1960,
  },
  {
    id: "collage_4",
    label: "4-Collage",
    sub: "2×2 Print",
    width: 1200,
    height: 1460,
  },
  {
    id: "collage_6",
    label: "6-Collage",
    sub: "2×3 Arcade",
    width: 1200,
    height: 1760,
  },
];

export async function loadPurikuraPhoto(
  fileOrUrl: File | Blob | string,
  fileName = "photo.jpg"
): Promise<LoadedBoothPhoto> {
  let objectUrl: string;
  if (typeof fileOrUrl === "string") {
    if (/^https?:\/\//i.test(fileOrUrl)) {
      const res = await fetch(fileOrUrl, { mode: "cors", cache: "no-store" });
      if (!res.ok) throw new Error("Could not load photo");
      const blob = await res.blob();
      objectUrl = URL.createObjectURL(blob);
    } else {
      objectUrl = fileOrUrl;
    }
  } else {
    objectUrl = URL.createObjectURL(fileOrUrl);
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Unsupported or corrupted image file"));
    el.src = objectUrl;
  });

  const width = img.naturalWidth || img.width || 1;
  const height = img.naturalHeight || img.height || 1;
  const aspectRatio = width / height;
  const orientation: LoadedBoothPhoto["orientation"] =
    aspectRatio > 1.08 ? "landscape" : aspectRatio < 0.92 ? "portrait" : "square";

  return { objectUrl, width, height, aspectRatio, orientation, fileName, img };
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  safeRoundRect(ctx, x, y, w, h, r);
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
  alpha = 0.85
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const outerX = Math.cos(angle) * size;
    const outerY = Math.sin(angle) * size;
    const midAngle = angle + Math.PI / 4;
    const innerX = Math.cos(midAngle) * (size * 0.24);
    const innerY = Math.sin(midAngle) * (size * 0.24);
    if (i === 0) ctx.moveTo(outerX, outerY);
    else ctx.lineTo(outerX, outerY);
    ctx.lineTo(innerX, innerY);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  glowColor?: string,
  strokeColor?: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = size * 0.65;
  }
  ctx.beginPath();
  ctx.moveTo(0, size * 0.36);
  ctx.bezierCurveTo(
    -size * 0.56,
    -size * 0.06,
    -size * 0.56,
    -size * 0.58,
    0,
    -size * 0.22
  );
  ctx.bezierCurveTo(
    size * 0.56,
    -size * 0.58,
    size * 0.56,
    -size * 0.06,
    0,
    size * 0.36
  );
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (strokeColor) {
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1.5, size * 0.07);
    ctx.strokeStyle = strokeColor;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSakuraPetal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  rot: number,
  color: string,
  alpha = 0.72
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, size, size * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCuteBow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(-size * 0.45, 0, size * 0.42, size * 0.26, -0.25, 0, Math.PI * 2);
  ctx.ellipse(size * 0.45, 0, size * 0.42, size * 0.26, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFF9FB";
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a single person onto an offscreen canvas with:
 * - Zero facial distortion (uniform aspect-ratio cover scaling)
 * - Manual pan (x, y), zoom, tilt rotation & horizontal mirror flip
 * - Soft feathered inner seam gradient so two separate photos melt harmoniously into one booth
 */
function renderPersonLayer({
  photo,
  transform,
  targetW,
  targetH,
  side,
  featherRatio,
  filterCss,
  filterTint,
  cornerRadius,
  frameStroke,
}: {
  photo: LoadedBoothPhoto;
  transform: PersonTransform;
  targetW: number;
  targetH: number;
  side: "left" | "right";
  featherRatio: number;
  filterCss: string;
  filterTint?: string;
  cornerRadius: number;
  frameStroke?: string;
}): HTMLCanvasElement {
  const off = document.createElement("canvas");
  off.width = Math.max(1, Math.round(targetW));
  off.height = Math.max(1, Math.round(targetH));
  const ctx = off.getContext("2d");
  if (!ctx) return off;

  ctx.save();
  roundedRectPath(ctx, 0, 0, off.width, off.height, cornerRadius);
  ctx.clip();

  // Compute uniform cover scale so facial proportions are NEVER stretched
  const srcW = photo.width;
  const srcH = photo.height;
  const baseScale = Math.max(off.width / srcW, off.height / srcH);
  const scale = baseScale * Math.max(1, Math.min(2.6, transform.zoom));
  const drawW = srcW * scale;
  const drawH = srcH * scale;

  const maxPanX = Math.max(0, (drawW - off.width) / 2);
  const maxPanY = Math.max(0, (drawH - off.height) / 2);
  // Allow gentle extra nudge inside frame while keeping photos nicely centered
  const offsetX = transform.x * Math.max(maxPanX, off.width * 0.16);
  const offsetY = transform.y * Math.max(maxPanY, off.height * 0.16);

  ctx.filter = filterCss;
  ctx.translate(off.width / 2 + offsetX, off.height / 2 + offsetY);
  if (transform.rotation) {
    ctx.rotate((transform.rotation * Math.PI) / 180);
  }
  if (transform.flipX) {
    ctx.scale(-1, 1);
  }
  ctx.drawImage(photo.img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.filter = "none";

  // Soft beauty glow / pastel tint overlay centered on the portrait frame
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (filterTint) {
    ctx.fillStyle = filterTint;
    ctx.fillRect(0, 0, off.width, off.height);
  }

  // Gentle studio edge glow so lighting between two different countries feels closer
  const lumGrad = ctx.createRadialGradient(
    off.width / 2,
    off.height * 0.38,
    off.width * 0.16,
    off.width / 2,
    off.height / 2,
    Math.max(off.width, off.height) * 0.78
  );
  lumGrad.addColorStop(0, "rgba(255,248,250,0.06)");
  lumGrad.addColorStop(1, "rgba(45,25,40,0.11)");
  ctx.fillStyle = lumGrad;
  ctx.fillRect(0, 0, off.width, off.height);
  ctx.restore();

  // Inner seam feathering ONLY on blended poses (uses destination-out so the entire face stays 100% sharp!)
  if (featherRatio > 0.14) {
    const fadeW = off.width * featherRatio;
    const maskGrad =
      side === "left"
        ? ctx.createLinearGradient(off.width - fadeW, 0, off.width, 0)
        : ctx.createLinearGradient(0, 0, fadeW, 0);
    if (side === "left") {
      // Alpha 0 = keep fully opaque; Alpha 1 = fade softly into backdrop at the inner right edge
      maskGrad.addColorStop(0, "rgba(0,0,0,0)");
      maskGrad.addColorStop(0.55, "rgba(0,0,0,0.22)");
      maskGrad.addColorStop(1, "rgba(0,0,0,0.92)");
    } else {
      // Alpha 1 = fade softly at the inner left edge; Alpha 0 = keep rest fully opaque
      maskGrad.addColorStop(0, "rgba(0,0,0,0.92)");
      maskGrad.addColorStop(0.45, "rgba(0,0,0,0.22)");
      maskGrad.addColorStop(1, "rgba(0,0,0,0)");
    }
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = maskGrad;
    ctx.fillRect(side === "left" ? off.width - fadeW : 0, 0, fadeW, off.height);
    ctx.restore();
  }

  // Crisp Purikura white border on framed arcade poses
  if (frameStroke && featherRatio <= 0.14) {
    ctx.save();
    roundedRectPath(ctx, 2, 2, off.width - 4, off.height - 4, cornerRadius);
    ctx.strokeStyle = frameStroke;
    ctx.lineWidth = Math.max(4, off.width * 0.015);
    ctx.stroke();
    ctx.restore();
  }

  return off;
}

/**
 * Draws ONE complete romantic Japanese Purikura couple frame inside (bx, by, bw, bh).
 * Reused cleanly for Square Portrait, Vertical Strip, 4-Collage, and 6-Collage!
 */
function drawCoupleScene({
  ctx,
  bx,
  by,
  bw,
  bh,
  leftPhoto,
  rightPhoto,
  leftTransform,
  rightTransform,
  config,
  filterOverrideId,
  variantZoom = 1,
  variantTiltBonus = 0,
  showFooter = true,
  frameSeed = 0,
}: {
  ctx: CanvasRenderingContext2D;
  bx: number;
  by: number;
  bw: number;
  bh: number;
  leftPhoto: LoadedBoothPhoto | null;
  rightPhoto: LoadedBoothPhoto | null;
  leftTransform: PersonTransform;
  rightTransform: PersonTransform;
  config: PurikuraConfig;
  filterOverrideId?: PurikuraFilterId;
  variantZoom?: number;
  variantTiltBonus?: number;
  showFooter?: boolean;
  frameSeed?: number;
}) {
  const pose =
    PURIKURA_POSES.find((p) => p.id === config.pose) ?? PURIKURA_POSES[0];
  const backdrop =
    PURIKURA_BACKDROPS.find((b) => b.id === config.backdrop) ??
    PURIKURA_BACKDROPS[0];
  const filter =
    PURIKURA_FILTERS.find((f) => f.id === (filterOverrideId ?? config.filter)) ??
    PURIKURA_FILTERS[0];

  const radius = Math.round(Math.min(bw, bh) * 0.036);

  ctx.save();
  roundedRectPath(ctx, bx, by, bw, bh, radius);
  ctx.clip();

  // Shared dreamy Japanese Purikura backdrop gradient
  const grad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  grad.addColorStop(0, backdrop.colors[0]);
  grad.addColorStop(0.52, backdrop.colors[1]);
  grad.addColorStop(1, backdrop.colors[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(bx, by, bw, bh);

  // Soft glowing bokeh circles in shared backdrop
  const bokehCoords = [
    [0.14, 0.18, 0.12],
    [0.86, 0.16, 0.11],
    [0.5, 0.42, 0.18],
    [0.22, 0.84, 0.09],
    [0.78, 0.82, 0.1],
  ];
  bokehCoords.forEach(([px, py, pr], i) => {
    ctx.save();
    ctx.fillStyle =
      i === 2
        ? `${backdrop.accent}33`
        : backdrop.isDark
        ? "rgba(255,220,235,0.12)"
        : "rgba(255,255,255,0.52)";
    ctx.beginPath();
    ctx.arc(bx + bw * px, by + bh * py, Math.min(bw, bh) * pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Compute natural side-by-side portrait boxes inside scene
  const padX = bw * 0.045;
  const topSpace = config.showRouteBanner && showFooter ? bh * 0.105 : bh * 0.05;
  const botSpace = showFooter ? bh * 0.155 : bh * 0.055;
  const availW = bw - padX * 2;
  const availH = bh - topSpace - botSpace;

  const gapPx = availW * pose.gapRatio;
  const personW = (availW - gapPx) / 2;
  const personH = availH;

  const leftBoxX = bx + padX;
  const rightBoxX = bx + padX + personW + gapPx;
  const boxY = by + topSpace;
  const innerRadius = Math.round(
    Math.min(personW, personH) * (pose.id === "cute_face_to_face" ? 0.14 : 0.06)
  );

  // Subtle drop shadow behind both people inside shared arcade backdrop
  const drawEmptySlot = (x: number, y: number, w: number, h: number, label: string) => {
    ctx.save();
    roundedRectPath(ctx, x, y, w, h, innerRadius);
    ctx.fillStyle = backdrop.isDark
      ? "rgba(255,255,255,0.06)"
      : "rgba(255,255,255,0.62)";
    ctx.fill();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = `${backdrop.accent}AA`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = backdrop.textSub;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.round(Math.min(w, h) * 0.075)}px system-ui, sans-serif`;
    ctx.fillText(label, x + w / 2, y + h / 2);
    ctx.restore();
  };

  // Helper to place a rotated/feathered person layer cleanly
  const placeLayer = (
    photo: LoadedBoothPhoto | null,
    transform: PersonTransform,
    x: number,
    y: number,
    side: "left" | "right",
    emptyLabel: string
  ) => {
    if (!photo) {
      drawEmptySlot(x, y, personW, personH, emptyLabel);
      return;
    }
    const effectiveTransform: PersonTransform = {
      ...transform,
      zoom: Math.min(2.6, Math.max(1, transform.zoom * variantZoom)),
    };
    const layer = renderPersonLayer({
      photo,
      transform: effectiveTransform,
      targetW: personW,
      targetH: personH,
      side,
      featherRatio: pose.feather,
      filterCss: filter.css,
      filterTint: filter.tint,
      cornerRadius: innerRadius,
      frameStroke: backdrop.frameColor,
    });

    ctx.save();
    ctx.translate(x + personW / 2, y + personH / 2);
    const tilt =
      (side === "left" ? pose.tiltDeg : -pose.tiltDeg) +
      (side === "left" ? variantTiltBonus : -variantTiltBonus);
    if (tilt) ctx.rotate((tilt * Math.PI) / 180);
    if (pose.feather <= 0.14) {
      ctx.shadowColor = "rgba(65, 32, 52, 0.16)";
      ctx.shadowBlur = Math.round(bw * 0.025);
      ctx.shadowOffsetY = Math.round(bh * 0.008);
    }
    ctx.drawImage(layer, -personW / 2, -personH / 2, personW, personH);
    ctx.restore();
  };

  placeLayer(leftPhoto, leftTransform, leftBoxX, boxY, "left", config.leftName || "Left");
  placeLayer(rightPhoto, rightTransform, rightBoxX, boxY, "right", config.rightName || "Right");

  // Pose-specific romantic seam visual touches (tasteful, NEVER over faces!)
  const midX = bx + bw / 2;
  const midY = boxY + personH * 0.52;

  if (pose.id === "matching_heart_hands") {
    // Delicate glowing dashed heart outline curving gently over the center seam
    ctx.save();
    ctx.strokeStyle = "rgba(255, 250, 240, 0.82)";
    ctx.lineWidth = Math.max(2, bw * 0.004);
    ctx.setLineDash([bw * 0.012, bw * 0.009]);
    const hs = Math.min(bw, bh) * 0.19;
    ctx.translate(midX, boxY + personH * 0.62);
    ctx.beginPath();
    ctx.moveTo(0, hs * 0.42);
    ctx.bezierCurveTo(-hs * 0.68, -hs * 0.05, -hs * 0.62, -hs * 0.58, 0, -hs * 0.22);
    ctx.bezierCurveTo(hs * 0.62, -hs * 0.58, hs * 0.68, -hs * 0.05, 0, hs * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  if (pose.id === "long_distance_love") {
    // Subtle glowing arc & heart linking both halves like a flight path
    ctx.save();
    ctx.strokeStyle = backdrop.accent;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = Math.max(2, bw * 0.0032);
    ctx.setLineDash([bw * 0.012, bw * 0.01]);
    ctx.beginPath();
    ctx.moveTo(leftBoxX + personW * 0.35, boxY + personH * 0.9);
    ctx.quadraticCurveTo(midX, boxY + personH * 0.78, rightBoxX + personW * 0.65, boxY + personH * 0.9);
    ctx.stroke();
    ctx.restore();
  }

  if (pose.id === "holding_hands") {
    // Sweet ribbon bow & sparkling lower-center bridge
    drawCuteBow(
      ctx,
      midX,
      boxY + personH * 0.89,
      Math.min(bw, bh) * 0.044,
      backdrop.accent
    );
  }

  // Central glowing heart badge (cleanly placed along lower seam or exact center if heart_between_us)
  const heartY =
    pose.id === "heart_between_us" ? midY : boxY + personH * 0.78;
  drawHeart(
    ctx,
    midX,
    heartY,
    Math.min(bw, bh) * 0.068 * pose.heartScale,
    backdrop.accent,
    `${backdrop.accent}99`,
    "#FFFFFF"
  );

  // Cute edge stickers, stars & sakura petals (NEVER over faces!)
  if (config.showStickers) {
    const s = Math.min(bw, bh);
    drawSparkle(ctx, bx + bw * 0.09, boxY + s * 0.08, s * 0.028, "#FFFDF5", 0.95);
    drawSparkle(ctx, bx + bw * 0.91, boxY + s * 0.09, s * 0.024, backdrop.accent, 0.85);
    drawSparkle(ctx, bx + bw * 0.11, boxY + personH - s * 0.06, s * 0.022, backdrop.accent, 0.85);
    drawSparkle(ctx, bx + bw * 0.89, boxY + personH - s * 0.08, s * 0.028, "#FFFDF5", 0.92);
    drawSakuraPetal(ctx, bx + bw * 0.06, by + bh * 0.28 + (frameSeed % 2) * 14, s * 0.018, 0.5, "#F9B4CC");
    drawSakuraPetal(ctx, bx + bw * 0.94, by + bh * 0.34 - (frameSeed % 2) * 12, s * 0.016, -0.7, "#E8B7F5");
    drawCuteBow(ctx, bx + bw * 0.09, boxY + s * 0.03, s * 0.032, backdrop.accent);
    drawCuteBow(ctx, bx + bw * 0.91, boxY + s * 0.03, s * 0.032, "#F5B8CC");
  }

  // Optional Long-Distance Route Header Pill
  if (showFooter && config.showRouteBanner) {
    const pillText = (config.routeLabel || "INDIA ❤️ INDONESIA").toUpperCase();
    const pillFontSize = Math.round(Math.min(bw, bh) * 0.024);
    ctx.save();
    ctx.font = `700 ${pillFontSize}px system-ui, sans-serif`;
    const textW = ctx.measureText(pillText).width;
    const pillW = textW + pillFontSize * 2.2;
    const pillH = pillFontSize * 2.15;
    const pillX = midX - pillW / 2;
    const pillY = by + topSpace * 0.22;
    roundedRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = backdrop.isDark
      ? "rgba(255,255,255,0.12)"
      : "rgba(255,255,255,0.82)";
    ctx.fill();
    ctx.strokeStyle = `${backdrop.accent}66`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = backdrop.textDark;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pillText, midX, pillY + pillH / 2 + 1);
    ctx.restore();
  }

  // Optional Japanese Purikura corner text
  if (config.showJapaneseText && showFooter) {
    ctx.save();
    ctx.fillStyle = backdrop.accent;
    ctx.globalAlpha = 0.85;
    ctx.font = `700 ${Math.round(Math.min(bw, bh) * 0.028)}px system-ui, sans-serif`;
    ctx.textAlign = "right";
    ctx.fillText(pose.jpText, bx + bw - padX, boxY + personH * 0.96);
    ctx.restore();
  }

  // Keepsake Romantic Footer
  if (showFooter) {
    const footerCenterY = by + bh - botSpace * 0.56;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const titleSize = Math.round(Math.min(bw, bh) * 0.044);
    ctx.fillStyle = backdrop.textDark;
    ctx.font = `italic 600 ${titleSize}px Georgia, serif`;
    ctx.fillText(
      config.caption.trim() || `${config.leftName} & ${config.rightName}`,
      midX,
      footerCenterY - titleSize * 0.32,
      bw - padX * 2
    );

    const metaParts: string[] = [];
    if (config.subtitle.trim()) metaParts.push(config.subtitle.trim());
    if (config.showDateStamp && config.anniversaryDate.trim()) {
      metaParts.push(config.anniversaryDate.trim());
    }
    const metaText = metaParts.join(" · ") || "Miles Apart, Together at Heart 💛";
    const subSize = Math.round(Math.min(bw, bh) * 0.021);
    ctx.fillStyle = backdrop.textSub;
    ctx.font = `600 ${subSize}px system-ui, sans-serif`;
    ctx.fillText(metaText, midX, footerCenterY + titleSize * 0.52, bw - padX * 2);
    ctx.restore();
  }

  // Crisp inner arcade border
  ctx.strokeStyle = backdrop.isDark
    ? "rgba(255, 224, 240, 0.25)"
    : "rgba(255, 255, 255, 0.92)";
  ctx.lineWidth = Math.max(4, bw * 0.008);
  roundedRectPath(ctx, bx + 2, by + 2, bw - 4, bh - 4, radius);
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders the final high-resolution PNG export for any of the 4 Purikura layouts.
 */
export function renderPurikuraCanvas({
  leftPhoto,
  rightPhoto,
  leftTransform,
  rightTransform,
  config,
  previewScale = 1,
}: {
  leftPhoto: LoadedBoothPhoto | null;
  rightPhoto: LoadedBoothPhoto | null;
  leftTransform: PersonTransform;
  rightTransform: PersonTransform;
  config: PurikuraConfig;
  previewScale?: number;
}): HTMLCanvasElement {
  const fmt =
    PURIKURA_FORMATS.find((f) => f.id === config.format) ?? PURIKURA_FORMATS[0];
  const backdrop =
    PURIKURA_BACKDROPS.find((b) => b.id === config.backdrop) ??
    PURIKURA_BACKDROPS[0];

  const width = Math.round(fmt.width * previewScale);
  const height = Math.round(fmt.height * previewScale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Outer pastel Purikura print sheet backdrop
  const sheetGrad = ctx.createLinearGradient(0, 0, width, height);
  sheetGrad.addColorStop(0, backdrop.frameColor);
  sheetGrad.addColorStop(1, backdrop.colors[0]);
  ctx.fillStyle = sheetGrad;
  ctx.fillRect(0, 0, width, height);

  const outerPad = Math.round(width * 0.042);

  if (config.format === "portrait_square") {
    drawCoupleScene({
      ctx,
      bx: outerPad,
      by: outerPad,
      bw: width - outerPad * 2,
      bh: height - outerPad * 2,
      leftPhoto,
      rightPhoto,
      leftTransform,
      rightTransform,
      config,
      showFooter: true,
    });
    return canvas;
  }

  // Multi-frame arcade layouts: subtle cute variations per cut!
  const variants: Array<{
    filter?: PurikuraFilterId;
    zoom: number;
    tilt: number;
  }> = [
    { filter: config.filter, zoom: 1.0, tilt: 0 },
    { filter: "purikura_glow", zoom: 1.06, tilt: -1.1 },
    { filter: "sakura_soft", zoom: 1.08, tilt: 1.0 },
    { filter: "warm_film", zoom: 1.04, tilt: -0.8 },
    { filter: "lavender_mist", zoom: 1.1, tilt: 1.2 },
    { filter: "vintage_bw", zoom: 1.03, tilt: 0 },
  ];

  const cols = config.format === "vertical_strip" ? 1 : 2;
  const rows =
    config.format === "vertical_strip" ? 3 : config.format === "collage_4" ? 2 : 3;
  const gap = Math.round(width * 0.028);
  const footerH = Math.round(height * 0.115);
  const cellW = (width - outerPad * 2 - gap * (cols - 1)) / cols;
  const cellH = (height - outerPad * 2 - footerH - gap * (rows - 1)) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const v = variants[idx % variants.length];
      drawCoupleScene({
        ctx,
        bx: outerPad + c * (cellW + gap),
        by: outerPad + r * (cellH + gap),
        bw: cellW,
        bh: cellH,
        leftPhoto,
        rightPhoto,
        leftTransform,
        rightTransform,
        config,
        filterOverrideId: v.filter,
        variantZoom: v.zoom,
        variantTiltBonus: v.tilt,
        showFooter: false,
        frameSeed: idx,
      });
    }
  }

  // Print sheet keepsake footer
  const footerY = height - footerH * 0.56;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = backdrop.textDark;
  ctx.font = `italic 600 ${Math.round(width * 0.044)}px Georgia, serif`;
  ctx.fillText(
    config.caption.trim() || `${config.leftName} & ${config.rightName}`,
    width / 2,
    footerY - footerH * 0.14,
    width - outerPad * 2
  );

  const subPieces: string[] = [];
  if (config.showRouteBanner && config.routeLabel.trim()) {
    subPieces.push(config.routeLabel.trim().toUpperCase());
  }
  if (config.showDateStamp && config.anniversaryDate.trim()) {
    subPieces.push(config.anniversaryDate.trim());
  }
  if (config.subtitle.trim()) subPieces.push(config.subtitle.trim());
  ctx.fillStyle = backdrop.textSub;
  ctx.font = `600 ${Math.round(width * 0.02)}px system-ui, sans-serif`;
  ctx.fillText(
    subPieces.join(" · ") || "Miles Apart, Together at Heart 💛",
    width / 2,
    footerY + footerH * 0.22,
    width - outerPad * 2
  );

  if (config.showJapaneseText) {
    ctx.fillStyle = backdrop.accent;
    ctx.font = `700 ${Math.round(width * 0.022)}px system-ui, sans-serif`;
    ctx.textAlign = "right";
    ctx.fillText("ずっと一緒 ♡", width - outerPad, height - outerPad * 0.65);
  }
  ctx.restore();

  return canvas;
}
