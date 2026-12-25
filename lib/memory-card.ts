"use client";

/**
 * Pure client-side Polaroid keepsake PNG exporter using HTML5 Canvas.
 * Zero data leaves the user's device.
 */
export interface MemoryCardInput {
  title: string;
  body: string;
  dateLabel: string;
  moodEmoji: string;
  authorLabel?: string;
  coupleTitle: string;
  photoUrl?: string | null;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) {
    lines.push(line);
  }
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:\s]+$/, "")}…`;
  }
  return lines;
}

async function loadImage(url: string): Promise<HTMLImageElement | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    try {
      return await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = objUrl;
      });
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
    }
  } catch {
    return null;
  }
}

export async function renderMemoryPolaroidBlob(
  input: MemoryCardInput
): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  // Read active theme tokens subtly so exported card feels harmonious
  const styles = getComputedStyle(document.documentElement);
  const bg = styles.getPropertyValue("--background").trim() || "#f3ece2";
  const paper = "#fcf9f4";
  const ink = "#2b221d";
  const muted = "#746356";
  const accent = styles.getPropertyValue("--primary").trim() || "#c88f2e";

  // Warm backdrop
  ctx.fillStyle = bg.startsWith("#") ? "#efe6d8" : "#f3ece2";
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative glow
  const grad = ctx.createRadialGradient(W * 0.5, H * 0.25, 40, W * 0.5, H * 0.5, 800);
  grad.addColorStop(0, "rgba(200,143,46,0.12)");
  grad.addColorStop(1, "rgba(200,143,46,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Polaroid card shadow & body
  const cardX = 84;
  const cardY = 84;
  const cardW = W - cardX * 2;
  const cardH = H - cardY * 2;

  ctx.save();
  ctx.shadowColor = "rgba(43,34,29,0.22)";
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 32);
  ctx.fill();
  ctx.restore();

  // Subtle border
  ctx.strokeStyle = "#e2d5c4";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 32);
  ctx.stroke();

  // Washi tape strip
  ctx.save();
  ctx.translate(W / 2, cardY + 6);
  ctx.rotate(-0.04);
  ctx.fillStyle = "rgba(229, 198, 134, 0.72)";
  ctx.fillRect(-105, -24, 210, 48);
  ctx.restore();

  const innerX = cardX + 64;
  const innerW = cardW - 128;
  let y = cardY + 76;

  // Date & mood eyebrow
  ctx.fillStyle = accent;
  ctx.font = "600 26px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${input.moodEmoji}  ${input.dateLabel.toUpperCase()}`, innerX, y);
  y += 28;

  // Divider line
  ctx.strokeStyle = "rgba(200,143,46,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();
  y += 52;

  // Optional cover photo
  if (input.photoUrl) {
    const img = await loadImage(input.photoUrl);
    if (img) {
      const boxH = 440;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(innerX, y, innerW, boxH, 20);
      ctx.clip();
      const scale = Math.max(innerW / img.width, boxH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, innerX + (innerW - dw) / 2, y + (boxH - dh) / 2, dw, dh);
      ctx.restore();
      y += boxH + 54;
    }
  }

  // Title
  ctx.fillStyle = ink;
  ctx.font = "700 48px Georgia, serif";
  const titleLines = wrapText(ctx, input.title, innerW, 2);
  for (const tl of titleLines) {
    ctx.fillText(tl, innerX, y);
    y += 58;
  }
  y += 20;

  // Body lines
  ctx.fillStyle = "#3f332c";
  ctx.font = "400 32px system-ui, -apple-system, sans-serif";
  const maxBodyLines = input.photoUrl ? 7 : 15;
  const bodyLines = wrapText(ctx, input.body, innerW, maxBodyLines);
  for (const bl of bodyLines) {
    ctx.fillText(bl, innerX, y);
    y += 48;
  }

  // Footer
  const footerY = cardY + cardH - 56;
  ctx.strokeStyle = "#e2d5c4";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY - 44);
  ctx.lineTo(innerX + innerW, footerY - 44);
  ctx.stroke();

  ctx.fillStyle = muted;
  ctx.font = "italic 28px Georgia, serif";
  ctx.fillText(input.authorLabel ? `— ${input.authorLabel}` : "", innerX, footerY);

  ctx.textAlign = "right";
  ctx.fillStyle = accent;
  ctx.font = "600 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(input.coupleTitle, innerX + innerW, footerY);
  ctx.textAlign = "left";

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png", 0.95)
  );
  if (!blob) throw new Error("Could not export memory card");
  return blob;
}

export async function shareOrDownloadMemoryCard(
  input: MemoryCardInput
): Promise<"shared" | "downloaded"> {
  const blob = await renderMemoryPolaroidBlob(input);
  const slug =
    input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "memory";
  const filename = `${slug}-keepsake.png`;
  const file = new File([blob], filename, { type: "image/png" });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: input.title,
      });
      return "shared";
    } catch {
      // User cancelled share sheet or unsupported — fall through to download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}
