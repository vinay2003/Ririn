"use client";

import React, { useMemo, useState, useTransition } from "react";
import { Check, PiggyBank, Plane, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import {
  addMeetupStepAction,
  addSavingsGoalAction,
  deleteMeetupStepAction,
  deleteSavingsGoalAction,
  toggleMeetupStepAction,
  updateSavingsAmountAction,
} from "@/lib/actions/meetup";
import type {
  MeetupPhase,
  MeetupStepRow,
  SavingsCurrency,
  SavingsGoalRow,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn, formatFriendlyDate } from "@/lib/utils";

const PHASE_LIST: MeetupPhase[] = ["prep", "travel", "first_day", "dream"];

const PHASE_META: Record<
  MeetupPhase,
  { emoji: string; id: string; en: string }
> = {
  prep: { emoji: "🛂", id: "Persiapan", en: "Prep & Docs" },
  travel: { emoji: "✈️", id: "Perjalanan", en: "Travel Day" },
  first_day: { emoji: "🫂", id: "Hari Pertama", en: "First Day Together" },
  dream: { emoji: "🌸", id: "Impian", en: "Dream Plans" },
};

const STEP_EMOJIS = ["✈️", "🛂", "🎟️", "🏨", "🫂", "📸", "🍜", "🌸", "💍", "💛"] as const;
const JAR_EMOJIS = ["🫙", "✈️", "🌸", "🏨", "🍜", "💍", "🎁", "💛"] as const;

const QUICK_DELTAS: Record<SavingsCurrency, number[]> = {
  INR: [500, 1000, 5000],
  IDR: [50000, 100000, 500000],
  USD: [10, 25, 100],
  JPY: [1000, 5000, 10000],
};

function formatCurrency(amount: number, currency: SavingsCurrency): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  try {
    return new Intl.NumberFormat(
      currency === "INR" ? "en-IN" : currency === "IDR" ? "id-ID" : currency === "JPY" ? "ja-JP" : "en-US",
      {
        style: "currency",
        currency,
        maximumFractionDigits: 0,
      }
    ).format(safe);
  } catch {
    return `${currency} ${Math.round(safe).toLocaleString()}`;
  }
}

export function MeetupPlannerPanel({
  initialSteps,
  initialGoals,
}: {
  initialSteps: MeetupStepRow[];
  initialGoals: SavingsGoalRow[];
}) {
  const { lang } = useLanguage();
  const isId = lang === "id";

  const [steps, setSteps] = useState<MeetupStepRow[]>(initialSteps);
  const [goals, setGoals] = useState<SavingsGoalRow[]>(initialGoals);
  const [phaseFilter, setPhaseFilter] = useState<"all" | MeetupPhase>("all");
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [customDeltas, setCustomDeltas] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  // Add Step dialog
  const [stepOpen, setStepOpen] = useState(false);
  const [sPhase, setSPhase] = useState<MeetupPhase>("prep");
  const [sTitle, setSTitle] = useState("");
  const [sNote, setSNote] = useState("");
  const [sDate, setSDate] = useState("");
  const [sEmoji, setSEmoji] = useState("✈️");

  // Add Jar dialog
  const [jarOpen, setJarOpen] = useState(false);
  const [jTitle, setJTitle] = useState("");
  const [jCurrency, setJCurrency] = useState<SavingsCurrency>("INR");
  const [jTarget, setJTarget] = useState("50000");
  const [jSaved, setJSaved] = useState("0");
  const [jNote, setJNote] = useState("");
  const [jEmoji, setJEmoji] = useState("🫙");

  const doneCount = useMemo(() => steps.filter((s) => s.is_done).length, [steps]);
  const progressPct =
    steps.length === 0 ? 0 : Math.round((doneCount / steps.length) * 100);

  const visibleSteps = useMemo(() => {
    if (phaseFilter === "all") return steps;
    return steps.filter((s) => s.phase === phaseFilter);
  }, [phaseFilter, steps]);

  const handleToggleStep = (step: MeetupStepRow) => {
    const nextDone = !step.is_done;
    startTransition(async () => {
      const res = await toggleMeetupStepAction(step.id, nextDone);
      if (res.error || !res.data) {
        toast.error(res.error ?? (isId ? "Gagal memperbarui" : "Could not update"));
        return;
      }
      setSteps((prev) => prev.map((s) => (s.id === step.id ? res.data! : s)));
      if (nextDone) {
        toast.success(
          isId
            ? "Satu langkah lebih dekat untuk bertemu! 💛"
            : "One step closer to meeting! 💛"
        );
      }
    });
  };

  const handleAddStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sTitle.trim()) return;
    startTransition(async () => {
      const res = await addMeetupStepAction({
        phase: sPhase,
        title: sTitle.trim(),
        note: sNote.trim(),
        emoji: sEmoji,
        target_date: sDate || null,
      });
      if (res.error || !res.data) {
        toast.error(res.error ?? (isId ? "Gagal menyimpan" : "Could not add step"));
        return;
      }
      setSteps((prev) => [...prev, res.data!]);
      setSTitle("");
      setSNote("");
      setSDate("");
      setStepOpen(false);
      toast.success(isId ? "Langkah ditambahkan ✈️" : "Step added ✈️");
    });
  };

  const handleDeleteStep = (id: string) => {
    const key = `ms-${id}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      setTimeout(() => setConfirmDeleteKey((c) => (c === key ? null : c)), 3000);
      return;
    }
    setConfirmDeleteKey(null);
    startTransition(async () => {
      const res = await deleteMeetupStepAction(id);
      if (!res.error) setSteps((prev) => prev.filter((s) => s.id !== id));
    });
  };

  const handleAddJar = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(jTarget);
    const savedNum = Number(jSaved || 0);
    if (!jTitle.trim() || !Number.isFinite(targetNum) || targetNum <= 0) return;

    startTransition(async () => {
      const res = await addSavingsGoalAction({
        title: jTitle.trim(),
        emoji: jEmoji,
        currency: jCurrency,
        target_amount: targetNum,
        saved_amount: Number.isFinite(savedNum) ? Math.max(0, savedNum) : 0,
        note: jNote.trim(),
      });
      if (res.error || !res.data) {
        toast.error(res.error ?? (isId ? "Gagal membuat celengan" : "Could not create jar"));
        return;
      }
      setGoals((prev) => [...prev, res.data!]);
      setJTitle("");
      setJTarget("50000");
      setJSaved("0");
      setJNote("");
      setJarOpen(false);
      toast.success(isId ? "Celengan baru dibuat 🫙" : "Savings jar created 🫙");
    });
  };

  const handleAdjustGoal = (goal: SavingsGoalRow, delta: number) => {
    if (!Number.isFinite(delta) || delta === 0) return;
    startTransition(async () => {
      const res = await updateSavingsAmountAction(goal.id, delta);
      if (res.error || !res.data) {
        toast.error(res.error ?? (isId ? "Gagal memperbarui" : "Could not update"));
        return;
      }
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? res.data! : g)));
      if (delta > 0) {
        toast.success(
          `${formatCurrency(delta, goal.currency)} ${isId ? "ditambahkan! 💛" : "added to jar! 💛"}`
        );
      }
    });
  };

  const handleDeleteGoal = (id: string) => {
    const key = `sg-${id}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      setTimeout(() => setConfirmDeleteKey((c) => (c === key ? null : c)), 3000);
      return;
    }
    setConfirmDeleteKey(null);
    startTransition(async () => {
      const res = await deleteSavingsGoalAction(id);
      if (!res.error) setGoals((prev) => prev.filter((g) => g.id !== id));
    });
  };

  return (
    <div className="space-y-6">
      {/* ── SHARED SAVINGS JARS ───────────────────────────────────────────── */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="inline-flex items-center gap-2 font-serif text-xl font-bold text-foreground">
              <PiggyBank className="h-5 w-5 text-amber-gold" />
              {isId ? "Celengan Bersama" : "Shared Savings Jars"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isId
                ? "Catat tabungan pertemuan & liburan Jepang secara manual — tanpa perlu sambungkan bank."
                : "Manually track our meetup & Japan dream funds together — zero bank keys needed."}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setJarOpen(true)}
            className="rounded-full bg-[#2c2420] text-[#faf6f0] hover:bg-[#3d322c]"
          >
            <Plus className="h-3.5 w-3.5" />
            {isId ? "Tambah Celengan" : "New Jar"}
          </Button>
        </div>

        {goals.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-10 text-center">
            <p className="text-3xl">🫙</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {isId
                ? "Belum ada celengan. Yuk buat satu untuk pertemuan pertama!"
                : "No savings jars yet. Create one for our first meetup!"}
            </p>
          </div>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {goals.map((goal) => {
              const pct = Math.min(
                100,
                goal.target_amount > 0
                  ? Math.round((goal.saved_amount / goal.target_amount) * 100)
                  : 0
              );
              const rawCustom = customDeltas[goal.id] ?? "";
              const quick = QUICK_DELTAS[goal.currency] ?? QUICK_DELTAS.INR;

              return (
                <article
                  key={goal.id}
                  className={cn(
                    "flex flex-col justify-between gap-3.5 rounded-3xl border p-4 shadow-sm sm:p-5",
                    pct >= 100
                      ? "border-amber-gold bg-gradient-to-br from-amber-gold/15 via-card to-paper-cream"
                      : "border-border bg-card/95"
                  )}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <h3 className="font-serif text-lg font-bold text-foreground">
                          {goal.emoji} {goal.title}
                        </h3>
                        {goal.note && (
                          <p className="text-xs text-muted-foreground">{goal.note}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-full bg-amber-gold/20 px-2.5 py-0.5 text-[11px] font-bold text-foreground">
                          {pct}%
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleDeleteGoal(goal.id)}
                          aria-label={isId ? "Hapus celengan" : "Delete jar"}
                          className={cn(
                            "h-8 w-8 rounded-full p-0",
                            confirmDeleteKey === `sg-${goal.id}`
                              ? "bg-rose-500/15 text-rose-600"
                              : "text-muted-foreground hover:text-rose-600"
                          )}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-bold text-foreground">
                          {formatCurrency(goal.saved_amount, goal.currency)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          / {formatCurrency(goal.target_amount, goal.currency)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-gold via-[#e2a93b] to-amber-500 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-border/70 pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {quick.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          disabled={isPending}
                          onClick={() => handleAdjustGoal(goal, amt)}
                          className="min-h-[32px] rounded-full border border-amber-gold/45 bg-amber-gold/12 px-2.5 text-[11px] font-semibold text-foreground transition-colors hover:bg-amber-gold/25 disabled:opacity-50 cursor-pointer"
                        >
                          +{amt.toLocaleString()}
                        </button>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const val = Number(rawCustom);
                        if (!Number.isFinite(val) || val === 0) return;
                        handleAdjustGoal(goal, val);
                        setCustomDeltas((p) => ({ ...p, [goal.id]: "" }));
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="number"
                        step="any"
                        value={rawCustom}
                        onChange={(e) =>
                          setCustomDeltas((p) => ({ ...p, [goal.id]: e.target.value }))
                        }
                        placeholder={
                          isId
                            ? `Nominal +/- (${goal.currency})`
                            : `Custom +/- (${goal.currency})`
                        }
                        className="min-h-[38px] min-w-0 flex-1 rounded-full border border-border bg-paper-cream px-3 text-base sm:text-xs"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={isPending || !rawCustom.trim()}
                        className="h-[38px] rounded-full bg-[#2c2420] px-4 text-xs text-[#faf6f0] hover:bg-[#3d322c]"
                      >
                        {isId ? "Simpan" : "Add"}
                      </Button>
                    </form>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ── "WHEN WE FINALLY MEET" CHECKLIST ──────────────────────────────── */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="inline-flex items-center gap-2 font-serif text-xl font-bold text-foreground">
              <Plane className="h-5 w-5 text-amber-gold" />
              {isId ? "Checklist Pertemuan Pertama" : "When We Finally Meet Checklist"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isId
                ? `${doneCount} dari ${steps.length} langkah selesai (${progressPct}%)`
                : `${doneCount} of ${steps.length} steps completed (${progressPct}%)`}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setStepOpen(true)}
            className="rounded-full bg-[#2c2420] text-[#faf6f0] hover:bg-[#3d322c]"
          >
            <Plus className="h-3.5 w-3.5" />
            {isId ? "Tambah Langkah" : "Add Step"}
          </Button>
        </div>

        {/* Overall Progress Bar */}
        <div className="rounded-2xl border border-amber-gold/35 bg-paper-cream/70 p-3.5">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-gold" />
              {isId ? "Menuju Pelukan Pertama" : "Road to Our First Hug"}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-gold via-[#e2a93b] to-emerald-500 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Phase Filters */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setPhaseFilter("all")}
            className={cn(
              "inline-flex min-h-[34px] items-center rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
              phaseFilter === "all"
                ? "border-amber-gold bg-amber-gold/20 font-semibold text-foreground"
                : "border-border bg-card/80 text-muted-foreground"
            )}
          >
            {isId ? "Semua" : "All"} ({steps.length})
          </button>
          {PHASE_LIST.map((ph) => {
            const count = steps.filter((s) => s.phase === ph).length;
            return (
              <button
                key={ph}
                type="button"
                onClick={() => setPhaseFilter(ph)}
                className={cn(
                  "inline-flex min-h-[34px] items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium cursor-pointer",
                  phaseFilter === ph
                    ? "border-amber-gold bg-amber-gold/20 font-semibold text-foreground"
                    : "border-border bg-card/80 text-muted-foreground"
                )}
              >
                <span>{PHASE_META[ph].emoji}</span>
                <span>{isId ? PHASE_META[ph].id : PHASE_META[ph].en}</span>
                <span className="opacity-70">({count})</span>
              </button>
            );
          })}
        </div>

        {visibleSteps.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-10 text-center">
            <p className="text-3xl">✈️</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {isId
                ? "Belum ada langkah di tahap ini."
                : "No checklist steps in this phase yet."}
            </p>
          </div>
        ) : (
          <div className="grid gap-2.5 md:grid-cols-2">
            {visibleSteps.map((step) => (
              <div
                key={step.id}
                className={cn(
                  "flex items-start gap-3 rounded-2xl border p-3.5 transition-colors",
                  step.is_done
                    ? "border-emerald-500/35 bg-emerald-500/8"
                    : "border-border bg-card/95"
                )}
              >
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleToggleStep(step)}
                  aria-label={step.is_done ? "Mark undone" : "Mark done"}
                  className={cn(
                    "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors cursor-pointer",
                    step.is_done
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-amber-gold/70 bg-transparent hover:bg-amber-gold/15"
                  )}
                >
                  {step.is_done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </button>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold">
                    <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                      {PHASE_META[step.phase].emoji}{" "}
                      {isId ? PHASE_META[step.phase].id : PHASE_META[step.phase].en}
                    </span>
                    {step.target_date && (
                      <span className="text-muted-foreground">
                        {formatFriendlyDate(step.target_date, lang)}
                      </span>
                    )}
                  </div>
                  <p
                    className={cn(
                      "font-serif text-sm font-bold leading-snug",
                      step.is_done
                        ? "text-muted-foreground line-through"
                        : "text-foreground"
                    )}
                  >
                    {step.emoji} {step.title}
                  </p>
                  {step.note && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {step.note}
                    </p>
                  )}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleDeleteStep(step.id)}
                  aria-label={isId ? "Hapus langkah" : "Delete step"}
                  className={cn(
                    "h-8 w-8 shrink-0 rounded-full p-0",
                    confirmDeleteKey === `ms-${step.id}`
                      ? "bg-rose-500/15 text-rose-600"
                      : "text-muted-foreground hover:text-rose-600"
                  )}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add Meetup Step Dialog */}
      <Dialog open={stepOpen} onOpenChange={setStepOpen}>
        <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {isId ? "Tambah Langkah Pertemuan" : "Add Meetup Step"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddStep} className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {STEP_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setSEmoji(em)}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full border text-lg cursor-pointer",
                    sEmoji === em
                      ? "border-amber-gold bg-amber-gold/25"
                      : "border-border bg-paper-cream"
                  )}
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={sPhase}
                onChange={(e) => setSPhase(e.target.value as MeetupPhase)}
                className="min-h-[42px] rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
              >
                {PHASE_LIST.map((ph) => (
                  <option key={ph} value={ph}>
                    {PHASE_META[ph].emoji} {isId ? PHASE_META[ph].id : PHASE_META[ph].en}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={sDate}
                onChange={(e) => setSDate(e.target.value)}
                className="min-h-[42px] rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
              />
            </div>
            <input
              type="text"
              required
              value={sTitle}
              onChange={(e) => setSTitle(e.target.value)}
              placeholder={
                isId
                  ? "Contoh: Pesan tiket ke Jakarta ✈️"
                  : "e.g., Book flight tickets to Jakarta"
              }
              className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
            />
            <textarea
              rows={2}
              value={sNote}
              onChange={(e) => setSNote(e.target.value)}
              placeholder={isId ? "Catatan kecil (opsional)" : "Optional note"}
              className="w-full rounded-xl border border-border bg-paper-cream p-3 text-base sm:text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStepOpen(false)}
                className="rounded-full"
              >
                {isId ? "Batal" : "Cancel"}
              </Button>
              <Button
                type="submit"
                disabled={isPending || !sTitle.trim()}
                className="rounded-full bg-[#2c2420] text-[#faf6f0] hover:bg-[#3d322c]"
              >
                {isId ? "Simpan" : "Save"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Savings Jar Dialog */}
      <Dialog open={jarOpen} onOpenChange={setJarOpen}>
        <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {isId ? "Buat Celengan Bersama" : "Create Savings Jar"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddJar} className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {JAR_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setJEmoji(em)}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full border text-lg cursor-pointer",
                    jEmoji === em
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
              value={jTitle}
              onChange={(e) => setJTitle(e.target.value)}
              placeholder={
                isId
                  ? "Contoh: Dana Tiket & Hotel Pertama"
                  : "e.g., First Meetup Flights & Hotel"
              }
              className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={jCurrency}
                onChange={(e) => setJCurrency(e.target.value as SavingsCurrency)}
                className="min-h-[42px] rounded-xl border border-border bg-paper-cream px-2 text-base sm:text-sm"
              >
                <option value="INR">INR (₹)</option>
                <option value="IDR">IDR (Rp)</option>
                <option value="JPY">JPY (¥)</option>
                <option value="USD">USD ($)</option>
              </select>
              <input
                type="number"
                required
                min={1}
                value={jTarget}
                onChange={(e) => setJTarget(e.target.value)}
                placeholder={isId ? "Target" : "Target"}
                className="min-h-[42px] rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
              />
              <input
                type="number"
                min={0}
                value={jSaved}
                onChange={(e) => setJSaved(e.target.value)}
                placeholder={isId ? "Awal" : "Saved"}
                className="min-h-[42px] rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
              />
            </div>
            <input
              type="text"
              value={jNote}
              onChange={(e) => setJNote(e.target.value)}
              placeholder={isId ? "Catatan kecil (opsional)" : "Short note (optional)"}
              className="min-h-[42px] w-full rounded-xl border border-border bg-paper-cream px-3 text-base sm:text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setJarOpen(false)}
                className="rounded-full"
              >
                {isId ? "Batal" : "Cancel"}
              </Button>
              <Button
                type="submit"
                disabled={isPending || !jTitle.trim()}
                className="rounded-full bg-[#2c2420] text-[#faf6f0] hover:bg-[#3d322c]"
              >
                {isId ? "Buat" : "Create"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
