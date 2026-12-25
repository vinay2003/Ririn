"use client";

import React, { useState, useTransition } from "react";
import { Lock, MailOpen, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile } from "@/components/avatar-context";
import {
  createTimeCapsuleAction,
  deleteTimeCapsuleAction,
  markTimeCapsuleOpenedAction,
} from "@/lib/actions/magic";
import type { TimeCapsuleRow } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatFriendlyDate } from "@/lib/utils";

const SEAL_EMOJIS = ["💌", "💍", "🌸", "🎂", "💛", "🌙", "✈️", "🎁"] as const;

function daysUntilIso(targetIso: string): number {
  const [y, m, d] = targetIso.split("-").map(Number);
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const targetUtc = Date.UTC(y, m - 1, d);
  return Math.round((targetUtc - todayUtc) / (24 * 60 * 60 * 1000));
}

export function TimeCapsulesPanel({
  initialCapsules,
  currentPerson,
}: {
  initialCapsules: TimeCapsuleRow[];
  currentPerson: "vinay" | "ririn";
}) {
  const { lang, dict } = useLanguage();
  const profile = useCoupleProfile();
  const nameOf = (p: "vinay" | "ririn") =>
    p === "ririn" ? profile.wifeName : profile.husbandName;
  const [capsules, setCapsules] = useState<TimeCapsuleRow[]>(initialCapsules);
  const [createOpen, setCreateOpen] = useState(false);
  const [openedCapsule, setOpenedCapsule] = useState<TimeCapsuleRow | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [unlockDate, setUnlockDate] = useState(() => {
    const next = new Date();
    next.setMonth(next.getMonth() + 1);
    return next.toISOString().slice(0, 10);
  });
  const [sealEmoji, setSealEmoji] = useState("💌");
  const [isPending, startTransition] = useTransition();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    startTransition(async () => {
      const res = await createTimeCapsuleAction({
        title: title.trim(),
        body: body.trim(),
        unlock_date: unlockDate,
        seal_emoji: sealEmoji,
      });
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setCapsules((prev) =>
        [...prev, res.data!].sort((a, b) =>
          a.unlock_date.localeCompare(b.unlock_date)
        )
      );
      setTitle("");
      setBody("");
      setCreateOpen(false);
      toast.success(dict.magic.capsuleSealedToast);
    });
  };

  const handleOpen = (capsule: TimeCapsuleRow) => {
    if (capsule.isLockedForViewer) return;
    const isAuthorPreview =
      daysUntilIso(capsule.unlock_date) > 0 &&
      capsule.from_person === currentPerson;
    if (isAuthorPreview) {
      setOpenedCapsule(capsule);
      return;
    }
    startTransition(async () => {
      const res = await markTimeCapsuleOpenedAction(capsule.id);
      if (res.error || !res.data) {
        toast.error(res.error ?? dict.common.errorGeneric);
        return;
      }
      setCapsules((prev) =>
        prev.map((c) => (c.id === capsule.id ? res.data! : c))
      );
      setOpenedCapsule(res.data);
    });
  };

  const handleDelete = (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      setTimeout(() => setConfirmDeleteId((c) => (c === id ? null : c)), 3000);
      return;
    }
    setConfirmDeleteId(null);
    startTransition(async () => {
      const res = await deleteTimeCapsuleAction(id);
      if (!res.error) setCapsules((prev) => prev.filter((c) => c.id !== id));
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {capsules.length} {dict.magic.tabCapsules.toLowerCase()}
        </p>
        <Button
          type="button"
          size="sm"
          onClick={() => setCreateOpen(true)}
          className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
        >
          <Plus className="h-3.5 w-3.5" />
          {dict.magic.capsuleCreateBtn}
        </Button>
      </div>

      {capsules.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-12 text-center">
          <p className="text-3xl">💌</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {dict.magic.capsuleEmpty}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {capsules.map((cap) => {
            const daysLeft = daysUntilIso(cap.unlock_date);
            const isAuthor = cap.from_person === currentPerson;
            const fromName = nameOf(cap.from_person);
            const toName = nameOf(cap.to_person);
            const isFuture = daysLeft > 0;

            return (
              <article
                key={cap.id}
                className={cn(
                  "flex flex-col justify-between gap-3 rounded-3xl border p-5 shadow-sm transition-all",
                  cap.isLockedForViewer
                    ? "border-amber-gold/45 bg-gradient-to-br from-paper-cream via-card to-amber-gold/10"
                    : "border-border bg-card/95"
                )}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-gold/55 bg-paper-cream text-2xl shadow-sm">
                      {cap.seal_emoji}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[10.5px] font-semibold",
                        cap.opened_at
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : !isFuture
                          ? "bg-amber-gold/25 text-amber-800 dark:text-amber-300"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {cap.opened_at
                        ? dict.magic.capsuleOpenedBadge
                        : !isFuture
                        ? dict.magic.capsuleReadyBadge
                        : `${daysLeft} ${dict.magic.capsuleUnlockIn}`}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-serif text-lg font-bold text-foreground">
                      {cap.title}
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      {fromName} → {toName} · {formatFriendlyDate(cap.unlock_date, lang)}
                    </p>
                  </div>

                  {cap.isLockedForViewer && (
                    <p className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-amber-gold/45 bg-paper/75 px-3 py-2 text-xs text-muted-foreground">
                      <Lock className="h-3.5 w-3.5 text-amber-gold" />
                      {dict.magic.capsuleLockedTitle}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  {!cap.isLockedForViewer ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleOpen(cap)}
                      className="rounded-full bg-ink-fixed text-xs text-cream-fixed hover:bg-ink-fixed/90"
                    >
                      <MailOpen className="h-3.5 w-3.5" />
                      {isFuture && isAuthor
                        ? dict.magic.capsulePreviewBtn
                        : dict.magic.capsuleOpenBtn}
                    </Button>
                  ) : (
                    <span className="text-[11px] italic text-muted-foreground">
                      {formatFriendlyDate(cap.unlock_date, lang)}
                    </span>
                  )}

                  {isAuthor && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleDelete(cap.id)}
                      className={cn(
                        "rounded-full",
                        confirmDeleteId === cap.id
                          ? "bg-rose-500/15 text-rose-600"
                          : "text-muted-foreground hover:text-rose-600"
                      )}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Seal New Capsule Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {dict.magic.capsuleModalTitle}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {SEAL_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setSealEmoji(em)}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full border text-lg cursor-pointer",
                    sealEmoji === em
                      ? "border-amber-gold bg-amber-gold/25"
                      : "border-border bg-paper-cream"
                  )}
                >
                  {em}
                </button>
              ))}
            </div>

            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={dict.magic.capsuleTitlePh}
              className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
            />

            <label className="block space-y-1 text-xs font-semibold">
              <span>{dict.magic.capsuleUnlockDate}</span>
              <input
                type="date"
                required
                value={unlockDate}
                onChange={(e) => setUnlockDate(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base font-normal sm:text-sm"
              />
            </label>

            <Textarea
              required
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={dict.magic.capsuleBodyPh}
              className="text-base leading-relaxed sm:text-sm"
            />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                className="rounded-full"
              >
                {dict.common.cancel}
              </Button>
              <Button
                type="submit"
                disabled={isPending || !title.trim() || !body.trim()}
                className="rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
              >
                {dict.magic.capsuleSealBtn}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reveal Opened Letter Dialog */}
      <Dialog
        open={openedCapsule !== null}
        onOpenChange={(open) => !open && setOpenedCapsule(null)}
      >
        <DialogContent className="max-h-[88dvh] max-w-lg overflow-y-auto bg-gradient-to-br from-paper-cream via-card to-amber-gold/10">
          {openedCapsule && (
            <>
              <DialogHeader>
                <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-full border-2 border-amber-gold bg-paper-cream text-2xl shadow-sm">
                  {openedCapsule.seal_emoji}
                </div>
                <DialogTitle className="text-center font-serif text-2xl">
                  {openedCapsule.title}
                </DialogTitle>
                <p className="text-center text-xs text-muted-foreground">
                  {nameOf(openedCapsule.from_person)} →{" "}
                  {nameOf(openedCapsule.to_person)} ·{" "}
                  {formatFriendlyDate(openedCapsule.unlock_date, lang)}
                </p>
              </DialogHeader>
              <div className="whitespace-pre-wrap rounded-2xl border border-amber-gold/30 bg-paper/85 p-5 font-serif text-[15px] leading-relaxed text-foreground">
                {openedCapsule.body}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
