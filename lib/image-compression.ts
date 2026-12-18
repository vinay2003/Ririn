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

/**
 * Client-side image compression before uploading to Supabase Storage.
 * Resizes largest side to ~1600px and encodes as WebP (or JPEG fallback)
 * so uploads stay fast and gentle on mobile data.
 */
export async function compressImageFile(file: File): Promise<CompressedImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("NOT_AN_IMAGE");
  }

  let bitmap: ImageBitmap | HTMLImageElement;
  let width = 0;
  let height = 0;

  if (typeof createImageBitmap === "function") {
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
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

  // Smooth warm white background in case PNG has transparency
  ctx.fillStyle = "#faf6f0";
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(bitmap as CanvasImageSource, 0, 0, targetWidth, targetHeight);

  if ("close" in bitmap && typeof bitmap.close === "function") {
    bitmap.close();
  }

  // Prefer JPEG for maximum compatibility with older iOS/Android viewers & WebView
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
