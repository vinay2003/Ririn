"use client";

export interface CompressedImage {
  blob: Blob;
  ext: string;
  contentType: string;
  width: number;
  height: number;
  previewUrl: string;
}

const MAX_DIMENSION = 1600;
const QUALITY = 0.82;
const MAX_FALLBACK_BYTES = 10 * 1024 * 1024; // 10 MB bucket limit

const ALLOWED_EXT_TO_MIME: Record<string, { ext: string; mime: string }> = {
  jpg: { ext: "jpg", mime: "image/jpeg" },
  jpeg: { ext: "jpg", mime: "image/jpeg" },
  png: { ext: "png", mime: "image/png" },
  webp: { ext: "webp", mime: "image/webp" },
  heic: { ext: "heic", mime: "image/heic" },
  heif: { ext: "heif", mime: "image/heif" },
};

export function isSupportedImageFile(file: File): boolean {
  const mime = (file.type || "").toLowerCase();
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (mime === "image/svg+xml" || ext === "svg" || ext === "svgz") {
    return false;
  }
  if (mime && mime.startsWith("image/")) return true;
  return ext in ALLOWED_EXT_TO_MIME;
}

/**
 * Verifies leading magic bytes for common safe raster formats (JPEG, PNG, WebP, HEIC/HEIF)
 * to block spoofed HTML/SVG/executable files renamed with image extensions.
 */
async function hasValidImageMagicBytes(file: File): Promise<boolean> {
  try {
    const buf = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (buf.length < 4) return false;
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
    // PNG: 89 50 4E 47
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
    // WebP: RIFF....WEBP
    if (
      buf.length >= 12 &&
      buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
      buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
    ) return true;
    // HEIC/HEIF (ISO BMFF): ....ftyp
    if (
      buf.length >= 8 &&
      buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70
    ) return true;
    return false;
  } catch {
    return false;
  }
}

function getFallbackFormat(file: File): { ext: string; mime: string } {
  const extFromName = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (extFromName in ALLOWED_EXT_TO_MIME) {
    return ALLOWED_EXT_TO_MIME[extFromName];
  }
  if (file.type === "image/png") return { ext: "png", mime: "image/png" };
  if (file.type === "image/webp") return { ext: "webp", mime: "image/webp" };
  if (file.type === "image/heic") return { ext: "heic", mime: "image/heic" };
  if (file.type === "image/heif") return { ext: "heif", mime: "image/heif" };
  return { ext: "jpg", mime: "image/jpeg" };
}

/**
 * Client-side image compression before uploading to Supabase Storage.
 * Resizes largest side to ~1600px and encodes as JPEG for fast mobile uploads.
 * Gracefully falls back to the original file (under 10MB) for formats like HEIC
 * when the browser cannot decode them onto a canvas.
 */
export async function compressImageFile(file: File): Promise<CompressedImage> {
  if (!isSupportedImageFile(file)) {
    throw new Error("NOT_AN_IMAGE");
  }

  try {
    let bitmap: ImageBitmap | HTMLImageElement;
    let width = 0;
    let height = 0;

    if (typeof createImageBitmap === "function") {
      try {
        bitmap = await createImageBitmap(file, {
          imageOrientation: "from-image",
        });
        width = bitmap.width;
        height = bitmap.height;
      } catch {
        bitmap = await loadImageFallback(file);
        width = bitmap.naturalWidth;
        height = bitmap.naturalHeight;
      }
    } else {
      bitmap = await loadImageFallback(file);
      width = bitmap.naturalWidth;
      height = bitmap.naturalHeight;
    }

    const ratio = Math.min(1, MAX_DIMENSION / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * ratio));
    const targetHeight = Math.max(1, Math.round(height * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas context unavailable");
    }

    ctx.fillStyle = "#faf6f0";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(bitmap as CanvasImageSource, 0, 0, targetWidth, targetHeight);

    if ("close" in bitmap && typeof bitmap.close === "function") {
      bitmap.close();
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error("Compression failed"));
        },
        "image/jpeg",
        QUALITY
      );
    });

    const previewUrl = URL.createObjectURL(blob);
    return {
      blob,
      ext: "jpg",
      contentType: "image/jpeg",
      width: targetWidth,
      height: targetHeight,
      previewUrl,
    };
  } catch {
    // Graceful fallback: upload original file directly only if magic bytes match & within limit
    if (file.size > MAX_FALLBACK_BYTES) {
      throw new Error("FILE_TOO_LARGE");
    }
    const magicOk = await hasValidImageMagicBytes(file);
    if (!magicOk) {
      throw new Error("NOT_AN_IMAGE");
    }
    const fmt = getFallbackFormat(file);
    return {
      blob: file,
      ext: fmt.ext,
      contentType: fmt.mime,
      width: 0,
      height: 0,
      previewUrl: URL.createObjectURL(file),
    };
  }
}

function loadImageFallback(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image load failed"));
    };
    img.src = url;
  });
}
