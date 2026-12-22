"use client";

import React, { useState } from "react";
import { BookHeart, Download, Loader2, Printer, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { exportMemoriesBackupAction, type BackupPayload } from "@/lib/actions/backup";
import { Button } from "@/components/ui/button";

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function openPrintableBook(data: BackupPayload) {
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) {
    toast.error("Please allow pop-ups to open the printable book preview.");
    return;
  }

  const diaryHtml = data.diaryEntries
    .map(
      (e) => `<article class="card">
        <div class="meta">${escapeHtml(e.entry_date)} · ${escapeHtml(e.mood)} · ${escapeHtml(e.author_key ?? "")}</div>
        <h3>${escapeHtml(e.title)}</h3>
        <p>${escapeHtml(e.body).replaceAll("\n", "<br/>")}</p>
      </article>`
    )
    .join("");

  const momentsHtml = data.lifeMoments
    .map(
      (m) => `<article class="card">
        <div class="meta">${escapeHtml(m.moment_date)} · ${escapeHtml(m.chapter)}</div>
        <h3>${escapeHtml(m.emoji)} ${escapeHtml(m.title)}</h3>
        <p>${escapeHtml(m.story).replaceAll("\n", "<br/>")}</p>
      </article>`
    )
    .join("");

  const japanHtml = data.japanAndFood
    .map(
      (j) => `<li><strong>${escapeHtml(j.title)}</strong> (${escapeHtml(j.region || j.category)})${
        j.note ? ` — ${escapeHtml(j.note)}` : ""
      }</li>`
    )
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Untuk Ririn — Our Keepsake Book</title>
  <style>
    body { font-family: Georgia, serif; background: #faf6f0; color: #2c2420; margin: 0; padding: 32px; line-height: 1.65; }
    .cover { text-align: center; padding: 80px 24px; border: 2px solid #d49b35; border-radius: 24px; margin-bottom: 40px; page-break-after: always; }
    h1 { font-size: 36px; margin: 0 0 12px; }
    h2 { font-size: 22px; color: #8c621b; border-bottom: 1px solid #e2d5c4; padding-bottom: 6px; margin-top: 32px; }
    h3 { font-size: 17px; margin: 4px 0 8px; }
    .meta { font-family: system-ui, sans-serif; font-size: 11px; color: #7a6a60; text-transform: uppercase; letter-spacing: 0.08em; }
    .card { background: #fffdf9; border: 1px solid #e2d5c4; border-radius: 14px; padding: 16px 20px; margin: 12px 0; break-inside: avoid; }
    .actions { position: sticky; top: 12px; text-align: right; margin-bottom: 16px; }
    button { background: #2c2420; color: #faf6f0; border: none; border-radius: 999px; padding: 10px 20px; font-weight: 600; cursor: pointer; }
    @media print { .actions { display: none; } body { background: #fff; padding: 12px; } }
  </style>
</head>
<body>
  <div class="actions"><button onclick="window.print()">Print / Save as PDF</button></div>
  <section class="cover">
    <p style="font-size:40px;margin:0 0 12px;">💛</p>
    <h1>Untuk Ririn, Istriku Tersayang</h1>
    <p>Our Private Keepsake Book · Vinay &amp; Ririn</p>
    <p style="font-size:13px;color:#7a6a60;">16 November 2026 — Always &amp; Forever</p>
    <p style="font-size:11px;color:#7a6a60;margin-top:24px;">Exported on ${escapeHtml(
      data.exportedAt.slice(0, 10)
    )}</p>
  </section>
  <h2>Our Life Story (${data.lifeMoments.length})</h2>
  ${momentsHtml || "<p>No moments yet.</p>"}
  <h2>Diary Notes (${data.diaryEntries.length})</h2>
  ${diaryHtml || "<p>No diary entries yet.</p>"}
  <h2>Japan Dream &amp; Food List (${data.japanAndFood.length})</h2>
  <ul>${japanHtml || "<li>No items yet.</li>"}</ul>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}

export function BackupBookPanel() {
  const { lang } = useLanguage();
  const [busy, setBusy] = useState<"json" | "print" | null>(null);

  const runExport = async (mode: "json" | "print") => {
    setBusy(mode);
    const res = await exportMemoriesBackupAction();
    setBusy(null);
    if (res.error || !res.data) {
      toast.error(res.error ?? "Export failed");
      return;
    }

    if (mode === "json") {
      const dateStr = res.data.exportedAt.slice(0, 10);
      const blob = new Blob([JSON.stringify(res.data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `untuk-ririn-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(
        lang === "id"
          ? "Backup kenangan berhasil diunduh 💛"
          : "Memories backup downloaded safely 💛"
      );
      return;
    }

    openPrintableBook(res.data);
  };

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl border border-amber-gold/35 bg-paper-cream/75 p-4 space-y-1.5">
        <p className="inline-flex items-center gap-1.5 font-serif text-base font-semibold text-foreground">
          <BookHeart className="h-4 w-4 text-amber-gold" />
          {lang === "id"
            ? "Cadangan & Buku Kenangan Seumur Hidup"
            : "Lifelong Backup & Keepsake Book"}
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {lang === "id"
            ? "Simpan salinan pribadi semua diary, cerita hidup, watchlist, dan wishlist kita kapan saja — atau cetak jadi buku PDF kenangan fisik untuk Ririn 💛"
            : "Save a private copy of all our diary notes, life story, watchlist, and wishlists anytime — or print a physical PDF keepsake book for Ririn 💛"}
        </p>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <Button
          type="button"
          onClick={() => void runExport("json")}
          disabled={busy !== null}
          className="min-h-[46px] rounded-2xl bg-[#2c2420] text-[#faf6f0] hover:bg-[#3d322c]"
        >
          {busy === "json" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          {lang === "id" ? "Unduh Backup (.json)" : "Download Backup (.json)"}
        </Button>

        <Button
          type="button"
          variant="soft"
          onClick={() => void runExport("print")}
          disabled={busy !== null}
          className="min-h-[46px] rounded-2xl"
        >
          {busy === "print" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Printer className="h-4 w-4" />
          )}
          {lang === "id" ? "Cetak Buku (PDF)" : "Print Book (PDF)"}
        </Button>
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-border bg-card/70 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
        <span>
          {lang === "id"
            ? "Surat Time Capsule yang belum terbuka dan kejutan rahasia yang belum terkirim tetap aman terkunci di dalam file backup."
            : "Sealed Time Capsule letters and undelivered mystery surprises stay safely masked inside exports too."}
        </span>
      </p>
    </div>
  );
}
