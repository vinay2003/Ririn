"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Flame,
  Heart,
  History,
  Loader2,
  Moon,
  Plus,
  Shuffle,
  SkipForward,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { BUILTIN_GAME_DECK } from "@/lib/game-deck";
import type { GameHistoryRow, GameKind, GameLevel, GamePromptRow } from "@/lib/types";
import {
  addGamePromptAction,
  deleteGameHistoryAction,
  deleteGamePromptAction,
  recordGameRoundAction,
} from "@/lib/actions/game";
import { useLanguage } from "@/lib/i18n/context";
import { useAvatars, useCurrentPerson } from "@/components/avatar-context";
import { formatRelativeAge } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ActiveCard {
  id: string;
  kind: GameKind;
  level: GameLevel;
  text: string;
  isCustom: boolean;
}

export function TruthOrDareView({
  initialCustomPrompts,
  initialHistory,
}: {
  initialCustomPrompts: GamePromptRow[];
  initialHistory: GameHistoryRow[];
}) {
  const { lang, dict } = useLanguage();
  const avatars = useAvatars();
  const currentPerson = useCurrentPerson();

  const [level, setLevel] = useState<GameLevel>("sweet");
  const [turnPerson, setTurnPerson] = useState<"vinay" | "ririn">(
    currentPerson === "ririn" ? "ririn" : "vinay"
  );
  const [customPrompts, setCustomPrompts] =
    useState<GamePromptRow[]>(initialCustomPrompts);
  const [history, setHistory] = useState<GameHistoryRow[]>(initialHistory);
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [activeCard, setActiveCard] = useState<ActiveCard | null>(null);
  const [flipKey, setFlipKey] = useState(0);
  const [roundNote, setRoundNote] = useState("");
  const [isRecording, setIsRecording] = useState(false);

  // Custom prompt creator dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newKind, setNewKind] = useState<GameKind>("truth");
  const [newLevel, setNewLevel] = useState<GameLevel>("sweet");
  const [newTextId, setNewTextId] = useState("");
  const [newTextEn, setNewTextEn] = useState("");
  const [isSavingCard, setIsSavingCard] = useState(false);

  const combinedDeck = useMemo<ActiveCard[]>(() => {
    const builtins: ActiveCard[] = BUILTIN_GAME_DECK.map((c) => ({
      id: c.id,
      kind: c.kind,
      level: c.level,
      text: lang === "en" ? c.textEn : c.textId,
      isCustom: false,
    }));
    const customs: ActiveCard[] = customPrompts.map((c) => ({
      id: c.id,
      kind: c.kind,
      level: c.level,
      text: lang === "en" ? c.text_en || c.text_id : c.text_id,
      isCustom: true,
    }));
    return [...customs, ...builtins];
  }, [customPrompts, lang]);

  const drawCard = (kindChoice: GameKind | "random") => {
    const desiredKind: GameKind =
      kindChoice === "random"
        ? Math.random() < 0.5
          ? "truth"
          : "dare"
        : kindChoice;

    const matching = combinedDeck.filter(
      (c) => c.level === level && c.kind === desiredKind
    );
    const pool = matching.length > 0 ? matching : combinedDeck.filter((c) => c.kind === desiredKind);
    if (pool.length === 0) return;

    const fresh = pool.filter((c) => !usedIds.includes(c.id));
    const candidates = fresh.length > 0 ? fresh : pool;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];

    if (fresh.length === 0) {
      setUsedIds([picked.id]);
    } else {
      setUsedIds((prev) => [...prev, picked.id]);
    }

    setRoundNote("");
    setActiveCard(picked);
    setFlipKey((k) => k + 1);
  };

  const handleFinishRound = async (outcome: "done" | "skipped") => {
    if (!activeCard || isRecording) return;
    setIsRecording(true);
    const res = await recordGameRoundAction({
      kind: activeCard.kind,
      level: activeCard.level,
      prompt_text: activeCard.text,
      player_key: turnPerson,
      outcome,
      note: roundNote.trim(),
    });
    setIsRecording(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    if (res.data) {
      setHistory((prev) => [res.data!, ...prev].slice(0, 30));
    }
    setRoundNote("");
    setTurnPerson((prev) => (prev === "vinay" ? "ririn" : "vinay"));
    setActiveCard(null);
    if (outcome === "done") {
      toast.success("💛");
    }
  };

  const handleSaveCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTextId.trim() || isSavingCard) return;
    setIsSavingCard(true);
    const res = await addGamePromptAction({
      kind: newKind,
      level: newLevel,
      text_id: newTextId.trim(),
      text_en: newTextEn.trim(),
    });
    setIsSavingCard(false);
    if (res.error || !res.data) {
      toast.error(res.error ?? dict.common.errorGeneric);
      return;
    }
    setCustomPrompts((prev) => [res.data!, ...prev]);
    setNewTextId("");
    setNewTextEn("");
    setCreateOpen(false);
    toast.success(dict.game.customSaved);
  };

  const handleDeleteCustom = async (id: string) => {
    const res = await deleteGamePromptAction(id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setCustomPrompts((prev) => prev.filter((c) => c.id !== id));
  };

  const handleDeleteHistory = async (id: string) => {
    const res = await deleteGameHistoryAction(id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setHistory((prev) => prev.filter((h) => h.id !== id));
  };

  const levels: Array<{
    key: GameLevel;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
  }> = [
    {
      key: "sweet",
      label: dict.game.levelSweet,
      icon: Heart,
      accent: "border-amber-gold bg-amber-gold/18 text-foreground",
    },
    {
      key: "deep",
      label: dict.game.levelDeep,
      icon: Moon,
      accent: "border-sky-500/60 bg-sky-500/15 text-foreground",
    },
    {
      key: "flirty",
      label: dict.game.levelFlirty,
      icon: Flame,
      accent: "border-rose-500/70 bg-rose-500/15 text-foreground",
    },
  ];

  const turnAvatar = turnPerson === "ririn" ? avatars.ririn : avatars.vinay;
  const turnName = turnPerson === "ririn" ? "Ririn" : "Vinay";

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col overflow-hidden px-3 py-3 sm:px-5 sm:py-4">
      <div className="pane-scroll flex h-full min-h-0 flex-1 flex-col gap-5 overflow-y-auto rounded-[1.5rem] border border-border bg-paper p-4 paper-shadow sm:p-7">
        {/* Header */}
        <div className="flex flex-col items-start justify-between gap-3 border-b border-border/80 pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-gold">
              {dict.game.eyebrow}
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-foreground sm:text-4xl">
              {dict.game.title}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
              {dict.game.subtitle}
            </p>
          </div>
          <Button
            type="button"
            variant="soft"
            onClick={() => setCreateOpen(true)}
            className="w-full sm:w-auto shrink-0"
          >
            <Plus className="h-4 w-4" />
            {dict.game.customBtn}
          </Button>
        </div>

        {/* Turn switcher + Level selector */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-paper-cream/65 px-3.5 py-2.5 lg:col-span-4">
            <div className="flex items-center gap-2.5">
              {turnAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={turnAvatar}
                  alt={turnName}
                  className={cn(
                    "h-10 w-10 rounded-full object-cover object-top border-2",
                    turnPerson === "ririn" ? "border-[#eab848]" : "border-espresso"
                  )}
                />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-card font-bold">
                  {turnName[0]}
                </span>
              )}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {dict.game.turnLabel}
                </p>
                <p className="font-serif text-base font-semibold text-foreground">
                  {turnPerson === "ririn" ? "💛 Ririn" : "🤍 Vinay"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setTurnPerson((prev) => (prev === "vinay" ? "ririn" : "vinay"))
              }
              className="rounded-full border border-border bg-paper px-3 py-1.5 text-[11px] font-medium text-foreground hover:bg-card cursor-pointer"
            >
              {dict.game.switchTurn}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 lg:col-span-8">
            {levels.map((lvl) => {
              const Icon = lvl.icon;
              const active = level === lvl.key;
              return (
                <button
                  key={lvl.key}
                  type="button"
                  onClick={() => {
                    setLevel(lvl.key);
                    setActiveCard(null);
                  }}
                  className={cn(
                    "flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-center text-[11px] font-semibold transition-all cursor-pointer sm:flex-row sm:gap-2 sm:text-xs",
                    active
                      ? lvl.accent
                      : "border-border bg-paper text-muted-foreground hover:bg-card hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="leading-tight">{lvl.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Consent & comfort reminder */}
        <p className="rounded-2xl border border-amber-gold/35 bg-amber-gold/10 px-3.5 py-2 text-xs leading-relaxed text-foreground">
          {dict.game.consentBanner}
        </p>

        {/* Main Card Stage */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div
              key={flipKey}
              className={cn(
                "relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-3xl border p-6 shadow-md transition-all sm:min-h-[290px] sm:p-8",
                activeCard?.level === "flirty"
                  ? "border-rose-400/60 bg-gradient-to-br from-rose-500/12 via-paper to-amber-gold/10"
                  : activeCard?.level === "deep"
                  ? "border-sky-400/55 bg-gradient-to-br from-sky-500/10 via-paper to-paper-cream"
                  : "border-amber-gold/45 bg-gradient-to-br from-paper-cream via-paper to-card"
              )}
            >
              {activeCard ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-paper px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-foreground">
                      <Sparkles className="h-3 w-3 text-amber-gold" />
                      {activeCard.kind === "truth"
                        ? dict.game.pickTruth
                        : dict.game.pickDare}
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {activeCard.isCustom ? "✨ Custom" : turnName}
                    </span>
                  </div>

                  <p className="my-6 font-serif text-xl font-medium leading-relaxed text-foreground sm:text-2xl">
                    “{activeCard.text}”
                  </p>

                  <div className="space-y-2.5">
                    <Input
                      value={roundNote}
                      onChange={(e) => setRoundNote(e.target.value)}
                      maxLength={300}
                      placeholder={dict.game.notePlaceholder}
                      className="min-h-[42px] bg-paper/90 text-[16px] sm:text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        onClick={() => void handleFinishRound("done")}
                        disabled={isRecording}
                        className="min-h-[42px]"
                      >
                        {isRecording ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4" />
                        )}
                        {dict.game.markDone}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => void handleFinishRound("skipped")}
                        disabled={isRecording}
                        className="min-h-[42px]"
                      >
                        <SkipForward className="h-4 w-4" />
                        {dict.game.markSkip}
                      </Button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="my-auto flex flex-col items-center text-center">
                  <span className="text-4xl">
                    {level === "flirty" ? "🔥" : level === "deep" ? "🌙" : "💛"}
                  </span>
                  <h2 className="mt-3 font-serif text-2xl font-semibold text-foreground">
                    {dict.game.emptyCardTitle}
                  </h2>
                  <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
                    {dict.game.emptyCardDesc}
                  </p>
                </div>
              )}
            </div>

            {/* Draw buttons */}
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                onClick={() => drawCard("truth")}
                className="min-h-[46px]"
              >
                <Heart className="h-4 w-4" />
                {dict.game.pickTruth}
              </Button>
              <Button
                type="button"
                variant="soft"
                onClick={() => drawCard("dare")}
                className="min-h-[46px]"
              >
                <Flame className="h-4 w-4 text-rose-500" />
                {dict.game.pickDare}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => drawCard("random")}
                className="min-h-[46px]"
              >
                <Shuffle className="h-4 w-4 text-amber-gold" />
                {dict.game.pickRandom}
              </Button>
            </div>
          </div>

          {/* Right: History & Custom Cards */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-border bg-paper-cream/55 p-3.5">
              <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <History className="h-3.5 w-3.5 text-amber-gold" />
                {dict.game.historyTitle} ({history.length})
              </p>

              {history.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border bg-paper/60 px-3 py-5 text-center text-xs text-muted-foreground">
                  {dict.game.historyEmpty}
                </p>
              ) : (
                <div className="pane-scroll max-h-[260px] space-y-2 overflow-y-auto pr-1">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border/80 bg-paper px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {item.player_key === "ririn" ? "💛 Ririn" : "🤍 Vinay"} ·{" "}
                          <span className="uppercase text-[10px] text-amber-gold">
                            {item.kind}
                          </span>
                        </span>
                        <div className="flex items-center gap-1">
                          <span
                            className={cn(
                              "rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold",
                              item.outcome === "done"
                                ? "bg-emerald-700/15 text-emerald-700 dark:text-emerald-300"
                                : "bg-secondary text-muted-foreground"
                            )}
                          >
                            {item.outcome === "done"
                              ? dict.game.doneBadge
                              : dict.game.skipBadge}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleDeleteHistory(item.id)}
                            aria-label={dict.common.delete}
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:text-destructive cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                        {item.prompt_text}
                      </p>
                      {item.note && (
                        <p className="mt-1 rounded-lg bg-paper-cream px-2 py-1 text-[11px] italic text-foreground">
                          “{item.note}”
                        </p>
                      )}
                      <p className="mt-1 text-[9.5px] text-muted-foreground/75">
                        {formatRelativeAge(item.created_at, lang)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {customPrompts.length > 0 && (
              <div className="rounded-2xl border border-border bg-paper-cream/55 p-3.5">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {dict.game.customListTitle} ({customPrompts.length})
                </p>
                <div className="pane-scroll max-h-[160px] space-y-1.5 overflow-y-auto pr-1">
                  {customPrompts.map((cp) => (
                    <div
                      key={cp.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-border/75 bg-paper px-2.5 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-semibold uppercase text-amber-gold">
                          {cp.kind} · {cp.level} ·{" "}
                          {cp.author_key === "ririn" ? "Ririn" : "Vinay"}
                        </span>
                        <p className="text-[11.5px] text-foreground">
                          {lang === "en" ? cp.text_en || cp.text_id : cp.text_id}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCustom(cp.id)}
                        aria-label={dict.common.delete}
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-destructive cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Custom Card Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{dict.game.customTitle}</DialogTitle>
            <DialogDescription>{dict.game.customDesc}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCustom} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Type</Label>
                <select
                  value={newKind}
                  onChange={(e) => setNewKind(e.target.value as GameKind)}
                  className="flex min-h-[40px] w-full rounded-xl border border-input bg-paper px-3 text-sm"
                >
                  <option value="truth">{dict.game.pickTruth}</option>
                  <option value="dare">{dict.game.pickDare}</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Mood</Label>
                <select
                  value={newLevel}
                  onChange={(e) => setNewLevel(e.target.value as GameLevel)}
                  className="flex min-h-[40px] w-full rounded-xl border border-input bg-paper px-3 text-sm"
                >
                  <option value="sweet">{dict.game.levelSweet}</option>
                  <option value="deep">{dict.game.levelDeep}</option>
                  <option value="flirty">{dict.game.levelFlirty}</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="custom-prompt-id">{dict.game.customTextId}</Label>
              <Textarea
                id="custom-prompt-id"
                value={newTextId}
                onChange={(e) => setNewTextId(e.target.value)}
                required
                maxLength={400}
                rows={3}
                className="text-[16px] sm:text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="custom-prompt-en">{dict.game.customTextEn}</Label>
              <Input
                id="custom-prompt-en"
                value={newTextEn}
                onChange={(e) => setNewTextEn(e.target.value)}
                maxLength={400}
                className="text-[16px] sm:text-sm"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                {dict.common.cancel}
              </Button>
              <Button type="submit" disabled={isSavingCard || !newTextId.trim()}>
                {isSavingCard && <Loader2 className="h-4 w-4 animate-spin" />}
                {dict.game.customSave}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
