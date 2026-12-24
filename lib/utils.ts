import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatFriendlyDate(dateStr: string, lang: "id" | "en" | "tl"): string {
  if (!dateStr) return "";
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = year && month && day ? new Date(year, month - 1, day) : new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  const locale = lang === "id" ? "id-ID" : lang === "tl" ? "fil-PH" : "en-US";
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function downloadSignedPhoto(
  url: string,
  filenameHint = "untuk-ririn-memory"
): Promise<boolean> {
  try {
    const res = await fetch(url, { mode: "cors", cache: "no-store" });
    if (!res.ok) return false;
    const blob = await res.blob();
    const ext = blob.type.includes("png")
      ? "png"
      : blob.type.includes("webp")
      ? "webp"
      : "jpg";
    const safeName = filenameHint
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = `${safeName || "untuk-ririn-memory"}.${ext}`;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => a.remove(), 250);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15_000);
    return true;
  } catch {
    return false;
  }
}
