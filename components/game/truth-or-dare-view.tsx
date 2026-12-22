"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  Check,
  Copy,
  Flame,
  Heart,
  History,
  Loader2,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  Shuffle,
  SkipForward,
  Sparkles,
  Timer,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { BUILTIN_GAME_DECK } from "@/lib/game-deck";
import { SpinWheel } from "./spin-wheel";
import type { GameHistoryRow, GameKind, GameLevel, GamePromptRow } from "@/lib/types";
import {
  addGamePromptAction,
  deleteGameHistoryAction,
  deleteGamePromptAction,
  getGameStateAction,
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
  audience?: "both" | "vinay" | "ririn";
  text: string;
  isCustom: boolean;
}

const SOUND_PREF_KEY = "ririn_game_sound";
const SYNC_POLL_MS = 10_000;

function detectSecondsInPrompt(text: string): number | null {
  const match = text.match(/(\d{1,3})\s*(?:second|sec|detik|dtk)/i);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) && val >= 3 && val <= 180 ? val : null;
}

function playSoftChime(kind: "flip" | "done") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = kind === "done" ? [523.25, 659.25, 783.99] : [440];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.38);
    });
    window.setTimeout(() => void ctx.close().catch(() => {}), 800);
  } catch {
    // Ignore audio errors on restricted devices
  }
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
  const [historyFilter, setHistoryFilter] = useState<"all" | GameLevel>("all");
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [activeCard, setActiveCard] = useState<ActiveCard | null>(null);
  const [flipKey, setFlipKey] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [roundNote, setRoundNote] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Dare countdown timer
  const [timerLeft, setTimerLeft] = useState<number | null>(null);
  const [timerTotal, setTimerTotal] = useState<number>(0);

  // Custom prompt creator dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newKind, setNewKind] = useState<GameKind>("truth");
  const [newLevel, setNewLevel] = useState<GameLevel>("sweet");
  const [newTextId, setNewTextId] = useState("");
  const [newTextEn, setNewTextEn] = useState("");
  const [isSavingCard, setIsSavingCard] = useState(false);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [confirmDeleteCustomId, setConfirmDeleteCustomId] = useState<string | null>(null);
  const [confirmDeleteHistoryId, setConfirmDeleteHistoryId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const spinTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [externalSpin, setExternalSpin] = useState<{
    id: number;
    result: GameKind;
  } | null>(null);

  // Realtime Presence & live sync so both see when they're online together!
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel("untuk-ririn-play-room", {
      config: {
        presence: { key: currentPerson },
        broadcast: { self: false },
      },
    });
    channelRef.current = channel;

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const otherKey = currentPerson === "vinay" ? "ririn" : "vinay";
        setPartnerOnline(Boolean(state[otherKey]?.length));
      })
      .on("broadcast", { event: "spin" }, ({ payload }) => {
        const p = payload as { id?: number; result?: GameKind };
        if (p?.id && p?.result) {
          setExternalSpin({ id: p.id, result: p.result });
        }
      })
      .on("broadcast", { event: "card" }, ({ payload }) => {
        const p = payload as { card?: ActiveCard; turn?: "vinay" | "ririn" };
        if (p?.turn) setTurnPerson(p.turn);
        if (p?.card) {
          setTimerLeft(null);
          setRoundNote("");
          setActiveCard(p.card);
          setFlipKey((k) => k + 1);
        }
      })
      .on("broadcast", { event: "turn" }, ({ payload }) => {
        const p = payload as { turn?: "vinay" | "ririn" };
        if (p?.turn) setTurnPerson(p.turn);
      })
      .subscribe(async (subStatus) => {
        if (subStatus === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      void channel.unsubscribe();
      channelRef.current = null;
    };
  }, [currentPerson]);

  // Load saved sound preference once
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SOUND_PREF_KEY);
      if (saved === "0") {
        queueMicrotask(() => setSoundEnabled(false));
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) window.clearTimeout(spinTimerRef.current);
      if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    };
  }, []);

  // Dare countdown tick
  useEffect(() => {
    if (timerLeft === null) return;
    if (timerLeft <= 0) {
      if (soundEnabled) playSoftChime("done");
      toast.success(dict.game.timerDone);
      queueMicrotask(() => setTimerLeft(null));
      return;
    }
    const id = window.setTimeout(() => setTimerLeft((t) => (t === null ? null : t - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [dict.game.timerDone, soundEnabled, timerLeft]);

  const syncGameState = useCallback(async (manual = false) => {
    if (manual) setIsSyncing(true);
    const res = await getGameStateAction();
    if (manual) setIsSyncing(false);
    if (res.error) {
      if (manual) toast.error(res.error);
      return;
    }
    if (res.customPrompts) setCustomPrompts(res.customPrompts);
    if (res.history) setHistory(res.history);
  }, []);

  // Live sync while playing together over video call (visible tab only)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) {
        setNowMs(Date.now());
        void syncGameState(false);
      }
    }, SYNC_POLL_MS);
    const onVis = () => {
      if (!document.hidden) {
        setNowMs(Date.now());
        void syncGameState(false);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [syncGameState]);

  const combinedDeck = useMemo<ActiveCard[]>(() => {
    const builtins: ActiveCard[] = BUILTIN_GAME_DECK.map((c) => ({
      id: c.id,
      kind: c.kind,
      level: c.level,
      audience: c.audience ?? "both",
      text: lang === "en" ? c.textEn : c.textId,
      isCustom: false,
    }));
    const customs: ActiveCard[] = customPrompts.map((c) => ({
      id: c.id,
      kind: c.kind,
      level: c.level,
      audience: "both",
      text: lang === "en" ? c.text_en || c.text_id : c.text_id,
      isCustom: true,
    }));
    return [...customs, ...builtins];
  }, [customPrompts, lang]);

  const levelCards = useMemo(
    () => combinedDeck.filter((c) => c.level === level),
    [combinedDeck, level]
  );

  const seenInLevel = useMemo(
    () => levelCards.filter((c) => usedIds.includes(c.id)).length,
    [levelCards, usedIds]
  );

  const stats = useMemo(() => {
    let vinayDone = 0;
    let ririnDone = 0;
    let totalDone = 0;
    let sessionDone = 0;
    const threeHoursAgo = nowMs - 3 * 60 * 60 * 1000;
    for (const h of history) {
      if (h.outcome === "done") {
        totalDone++;
        if (h.player_key === "ririn") ririnDone++;
        else vinayDone++;
        const ts = Date.parse(h.created_at);
        if (Number.isFinite(ts) && ts >= threeHoursAgo) sessionDone++;
      }
    }
    return { vinayDone, ririnDone, totalDone, sessionDone };
  }, [history, nowMs]);

  const filteredHistory = useMemo(
    () =>
      historyFilter === "all"
        ? history
        : history.filter((h) => h.level === historyFilter),
    [history, historyFilter]
  );

  const pickAndShow = useCallback(
    (
      kindChoice: GameKind | "random",
      levelOverride?: GameLevel,
      broadcast = true
    ) => {
      const targetLevel = levelOverride ?? level;
      const desiredKind: GameKind =
        kindChoice === "random"
          ? Math.random() < 0.5
            ? "truth"
            : "dare"
          : kindChoice;

      const matching = combinedDeck.filter(
        (c) =>
          c.level === targetLevel &&
          c.kind === desiredKind &&
          (!c.audience || c.audience === "both" || c.audience === turnPerson)
      );
      const pool =
        matching.length > 0
          ? matching
          : combinedDeck.filter((c) => c.kind === desiredKind);
      if (pool.length === 0) return;

      const fresh = pool.filter(
        (c) => !usedIds.includes(c.id) && c.id !== activeCard?.id
      );
      const candidates =
        fresh.length > 0
          ? fresh
          : pool.filter((c) => c.id !== activeCard?.id || pool.length === 1);
      const picked = candidates[Math.floor(Math.random() * candidates.length)];

      setUsedIds((prev) =>
        fresh.length === 0
          ? [...prev.filter((id) => !pool.some((p) => p.id === id)), picked.id]
          : [...prev, picked.id]
      );
      setTimerLeft(null);
      setRoundNote("");
      setActiveCard(picked);
      setFlipKey((k) => k + 1);
      if (soundEnabled) playSoftChime("flip");
      if (broadcast && channelRef.current) {
        void channelRef.current.send({
          type: "broadcast",
          event: "card",
          payload: { card: picked, turn: turnPerson },
        });
      }
    },
    [activeCard?.id, combinedDeck, level, soundEnabled, turnPerson, usedIds]
  );

  const drawCard = useCallback(
    (kindChoice: GameKind | "random") => {
      if (isSpinning) return;
      if (kindChoice === "random") {
        setIsSpinning(true);
        spinTimerRef.current = window.setTimeout(() => {
          setIsSpinning(false);
          pickAndShow("random");
        }, 420);
        return;
      }
      pickAndShow(kindChoice);
    },
    [isSpinning, pickAndShow]
  );

  // Desktop quick-play keyboard shortcuts (T = Truth, D = Dare, S = Spin)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (createOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT"
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "t") drawCard("truth");
      else if (key === "d") drawCard("dare");
      else if (key === "s") drawCard("random");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [createOpen, drawCard]);

  const triggerHeartBurst = () => {
    setShowHeartBurst(true);
    if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => setShowHeartBurst(false), 1200);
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
      setHistory((prev) => [res.data!, ...prev].slice(0, 40));
    }
    setTimerLeft(null);
    setRoundNote("");
    setTurnPerson((prev) => (prev === "vinay" ? "ririn" : "vinay"));
    setActiveCard(null);
    if (outcome === "done") {
      triggerHeartBurst();
      if (soundEnabled) playSoftChime("done");
      toast.success(dict.game.roundSavedToast);
    }
  };

  const handleShareOrCopy = async (mode: "copy" | "share") => {
    if (!activeCard) return;
    const turnName = turnPerson === "ririn" ? "Ririn" : "Vinay";
    const text = `💛 ${activeCard.kind.toUpperCase()} · ${turnName}\n“${activeCard.text}”`;
    if (
      mode === "share" &&
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        // User cancelled or unsupported — fall through cleanly to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success(dict.game.copiedCard);
    } catch {
      toast.error(dict.common.errorGeneric);
    }
  };

  const startTimer = (seconds: number) => {
    setTimerTotal(seconds);
    setTimerLeft(seconds);
  };

  const openCreateModal = () => {
    setNewLevel(level);
    setCreateOpen(true);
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
    if (confirmDeleteCustomId !== id) {
      setConfirmDeleteCustomId(id);
      window.setTimeout(() => {
        setConfirmDeleteCustomId((prev) => (prev === id ? null : prev));
      }, 3000);
      return;
    }
    setConfirmDeleteCustomId(null);
    const res = await deleteGamePromptAction(id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setCustomPrompts((prev) => prev.filter((c) => c.id !== id));
  };

  const handleDeleteHistory = async (id: string) => {
    if (confirmDeleteHistoryId !== id) {
      setConfirmDeleteHistoryId(id);
      window.setTimeout(() => {
        setConfirmDeleteHistoryId((prev) => (prev === id ? null : prev));
      }, 3000);
      return;
    }
    setConfirmDeleteHistoryId(null);
    const res = await deleteGameHistoryAction(id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setHistory((prev) => prev.filter((h) => h.id !== id));
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem(SOUND_PREF_KEY, next ? "1" : "0");
    } catch {
      // Ignore
    }
  };

  const levels: Array<{
    key: GameLevel;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
    count: number;
  }> = [
    {
      key: "sweet",
      label: dict.game.levelSweet,
      icon: Heart,
      accent: "border-amber-gold bg-amber-gold/18 text-foreground",
      count: combinedDeck.filter((c) => c.level === "sweet").length,
    },
    {
      key: "deep",
      label: dict.game.levelDeep,
      icon: Moon,
      accent: "border-sky-500/60 bg-sky-500/15 text-foreground",
      count: combinedDeck.filter((c) => c.level === "deep").length,
    },
    {
      key: "flirty",
      label: dict.game.levelFlirty,
      icon: Flame,
      accent: "border-rose-500/70 bg-rose-500/15 text-foreground",
      count: combinedDeck.filter((c) => c.level === "flirty").length,
    },
  ];

  const turnAvatar = turnPerson === "ririn" ? avatars.ririn : avatars.vinay;
  const turnName = turnPerson === "ririn" ? "Ririn" : "Vinay";
  const detectedSec = activeCard ? detectSecondsInPrompt(activeCard.text) : null;
  const deckPct =
    levelCards.length > 0
      ? Math.round((seenInLevel / levelCards.length) * 100)
      : 0;

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col overflow-hidden px-2.5 py-2 sm:px-4 sm:py-3">
      <div className="pane-scroll h-full min-h-0 flex-1 space-y-4 overflow-y-auto rounded-[1.5rem] border border-border bg-paper p-4 paper-shadow sm:p-7">
        {/* Header + Quick Toolbar */}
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
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? dict.game.soundOn : dict.game.soundOff}
              title={soundEnabled ? dict.game.soundOn : dict.game.soundOff}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-paper-cream/70 text-foreground hover:bg-card cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-amber-gold" />
              ) : (
                <VolumeX className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void syncGameState(true)}
              disabled={isSyncing}
              aria-label={dict.game.syncBtn}
              title={dict.game.syncBtn}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-paper-cream/70 text-foreground hover:bg-card cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={cn("h-4 w-4 text-amber-gold", isSyncing && "animate-spin")}
              />
            </button>
            <Button
              type="button"
              variant="soft"
              onClick={openCreateModal}
              className="flex-1 sm:flex-none min-h-[40px]"
            >
              <Plus className="h-4 w-4" />
              {dict.game.customBtn}
            </Button>
          </div>
        </div>

        {/* Turn switcher + Scoreboard + Levels */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-border bg-paper-cream/65 px-3.5 py-2.5 lg:col-span-5">
            <div className="flex items-center gap-2.5 min-w-0">
              {turnAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={turnAvatar}
                  alt={turnName}
                  className={cn(
                    "h-10 w-10 shrink-0 rounded-full object-cover object-top border-2",
                    turnPerson === "ririn" ? "border-[#eab848]" : "border-espresso"
                  )}
                />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card font-bold">
                  {turnName[0]}
                </span>
              )}
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {dict.game.turnLabel}
                </p>
                <p className="truncate font-serif text-base font-semibold text-foreground">
                  {turnPerson === "ririn" ? "💛 Ririn" : "🤍 Vinay"}
                </p>
                <p className="text-[10px] text-muted-foreground tabular-nums">
                  🤍 {stats.vinayDone} · 💛 {stats.ririnDone} · {stats.totalDone}{" "}
                  {dict.game.playedLabel}
                  {stats.sessionDone > 0 && (
                    <span className="ml-1.5 rounded-full bg-amber-gold/20 px-1.5 py-0.5 text-[9px] font-semibold text-amber-gold">
                      ✨ {stats.sessionDone} {dict.game.streakTonight}
                    </span>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setTurnPerson((prev) => {
                  const next = prev === "vinay" ? "ririn" : "vinay";
                  if (channelRef.current) {
                    void channelRef.current.send({
                      type: "broadcast",
                      event: "turn",
                      payload: { turn: next },
                    });
                  }
                  return next;
                })
              }
              className="shrink-0 rounded-full border border-border bg-paper px-3 py-1.5 text-[11px] font-medium text-foreground hover:bg-card cursor-pointer"
            >
              {dict.game.switchTurn}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 lg:col-span-7">
            {levels.map((lvl) => {
              const Icon = lvl.icon;
              const active = level === lvl.key;
              return (
                <button
                  key={lvl.key}
                  type="button"
                  onClick={() => {
                    setLevel(lvl.key);
                    setTimerLeft(null);
                    setActiveCard(null);
                  }}
                  className={cn(
                    "flex min-h-[58px] flex-col items-center justify-center gap-0.5 rounded-2xl border px-1.5 py-2 text-center text-[10.5px] font-semibold transition-all cursor-pointer sm:px-2 sm:text-xs",
                    active
                      ? lvl.accent
                      : "border-border bg-paper text-muted-foreground hover:bg-card hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="leading-tight break-words">{lvl.label}</span>
                  <span className="text-[9.5px] font-normal opacity-75 tabular-nums">
                    {lvl.count} {dict.game.cardsWord}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Consent reminder + Live Online Together Presence + Deck progress */}
        <div className="flex flex-col gap-2 rounded-2xl border border-amber-gold/35 bg-amber-gold/10 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold",
                partnerOnline
                  ? "border-emerald-600/35 bg-emerald-600/15 text-emerald-700 dark:text-emerald-300"
                  : "border-border bg-paper text-muted-foreground"
              )}
            >
              <Users className="h-3 w-3" />
              {partnerOnline
                ? lang === "id"
                  ? "Berdua Online 💛"
                  : "Both Online 💛"
                : lang === "id"
                ? `Menunggu ${currentPerson === "ririn" ? "Vinay" : "Ririn"}...`
                : `Waiting for ${currentPerson === "ririn" ? "Vinay" : "Ririn"}...`}
            </span>
            <p className="text-xs leading-relaxed text-foreground">
              {dict.game.consentBanner}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-[10.5px] font-medium text-muted-foreground">
            <span className="tabular-nums">
              {dict.game.deckProgress}: {seenInLevel}/{levelCards.length}
            </span>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-paper">
              <div
                className="h-full rounded-full bg-amber-gold transition-all duration-300"
                style={{ width: `${deckPct}%` }}
              />
            </div>
            {seenInLevel > 0 && (
              <button
                type="button"
                onClick={() =>
                  setUsedIds((prev) =>
                    prev.filter((id) => !levelCards.some((c) => c.id === id))
                  )
                }
                className="rounded-full border border-border/80 bg-paper px-2 py-0.5 text-[9.5px] font-semibold text-foreground hover:border-amber-gold cursor-pointer"
              >
                {dict.game.resetDeck}
              </button>
            )}
          </div>
        </div>

        {/* Main Card Stage */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="relative space-y-4 lg:col-span-7">
            {/* Soft Heart Burst Celebration on Round Done */}
            {showHeartBurst && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-12 z-20 flex justify-center gap-6"
              >
                {["💛", "🥹", "💛", "✨", "💛"].map((emoji, i) => (
                  <span
                    key={i}
                    className="heart-burst-item text-2xl"
                    style={{ animationDelay: `${i * 75}ms` }}
                  >
                    {emoji}
                  </span>
                ))}
              </div>
            )}

            <div
              key={flipKey}
              className={cn(
                "card-deal-flip relative flex min-h-[280px] flex-col justify-between overflow-hidden rounded-3xl border p-5 shadow-md transition-colors sm:min-h-[310px] sm:p-8",
                activeCard?.level === "flirty"
                  ? "border-rose-400/60 bg-gradient-to-br from-rose-500/12 via-paper to-amber-gold/10"
                  : activeCard?.level === "deep"
                  ? "border-sky-400/55 bg-gradient-to-br from-sky-500/10 via-paper to-paper-cream"
                  : "border-amber-gold/45 bg-gradient-to-br from-paper-cream via-paper to-card"
              )}
            >
              {isSpinning ? (
                <div className="my-auto flex flex-col items-center gap-3 text-center">
                  <Shuffle className="h-10 w-10 animate-spin text-amber-gold" />
                  <p className="font-serif text-xl font-semibold text-foreground">
                    {dict.game.spinning}
                  </p>
                </div>
              ) : activeCard ? (
                <>
                  {/* Card Top Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-paper px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-foreground">
                      <Sparkles className="h-3 w-3 text-amber-gold" />
                      {activeCard.kind === "truth"
                        ? dict.game.pickTruth
                        : dict.game.pickDare}
                      {activeCard.isCustom && (
                        <span className="ml-1 text-amber-gold">· Custom</span>
                      )}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleShareOrCopy("copy")}
                        aria-label={dict.game.copyCard}
                        title={dict.game.copyCard}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-paper text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleShareOrCopy("share")}
                        aria-label={dict.game.shareCard}
                        title={dict.game.shareCard}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-paper text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => pickAndShow(activeCard.kind)}
                        aria-label={dict.game.rerollCard}
                        title={dict.game.rerollCard}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-paper text-amber-gold hover:bg-card cursor-pointer"
                      >
                        <Shuffle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Prompt Text */}
                  <p className="my-5 font-serif text-xl font-medium leading-relaxed text-foreground sm:text-2xl">
                    “{activeCard.text}”
                  </p>

                  {/* Optional Dare Countdown Timer */}
                  {activeCard.kind === "dare" && (
                    <div className="mb-3 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Timer className="h-3.5 w-3.5 text-amber-gold" />
                        {timerLeft !== null ? (
                          <>
                            <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                              {timerLeft}s
                            </span>
                            <button
                              type="button"
                              onClick={() => setTimerLeft(null)}
                              className="rounded-full border border-border bg-paper px-2.5 py-0.5 text-[10.5px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                            >
                              {dict.game.timerStop}
                            </button>
                          </>
                        ) : (
                          (detectedSec
                            ? [detectedSec, 30]
                            : [10, 20, 30]
                          )
                            .filter((v, idx, arr) => arr.indexOf(v) === idx)
                            .map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() => startTimer(sec)}
                                className="rounded-full border border-border bg-paper/85 px-2.5 py-0.5 text-[10.5px] font-medium text-foreground hover:border-amber-gold cursor-pointer"
                              >
                                {dict.game.timerStart} {sec}s
                              </button>
                            ))
                        )}
                      </div>
                      {timerLeft !== null && timerTotal > 0 && (
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper">
                          <div
                            className="h-full rounded-full bg-amber-gold transition-all duration-1000 ease-linear"
                            style={{
                              width: `${Math.max(
                                0,
                                Math.round((timerLeft / timerTotal) * 100)
                              )}%`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Note + Done / Skip Actions */}
                  <div className="space-y-2.5">
                    <Input
                      value={roundNote}
                      onChange={(e) => setRoundNote(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                          e.preventDefault();
                          void handleFinishRound("done");
                        }
                      }}
                      maxLength={300}
                      placeholder={dict.game.notePlaceholder}
                      className="min-h-[44px] bg-paper/90 text-[16px] sm:text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        onClick={() => void handleFinishRound("done")}
                        disabled={isRecording}
                        className="min-h-[44px]"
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
                        className="min-h-[44px]"
                      >
                        <SkipForward className="h-4 w-4" />
                        {dict.game.markSkip}
                      </Button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="my-auto flex flex-col items-center text-center">
                  <SpinWheel
                    externalSpin={externalSpin}
                    labelTruth={dict.game.pickTruth.toUpperCase()}
                    labelDare={dict.game.pickDare.toUpperCase()}
                    onSpinStart={(result) => {
                      if (channelRef.current) {
                        void channelRef.current.send({
                          type: "broadcast",
                          event: "spin",
                          payload: { id: Date.now(), result },
                        });
                      }
                    }}
                    onLand={(result) => pickAndShow(result, level, true)}
                  />
                  <h2 className="mt-3 font-serif text-xl font-semibold text-foreground">
                    {dict.game.emptyCardTitle}
                  </h2>
                  <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    {lang === "id"
                      ? `Putar roda untuk menentukan giliran ${turnName} — Truth atau Dare!`
                      : `Tap SPIN to decide ${turnName}'s turn — Truth or Dare!`}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setLevel("sweet");
                        pickAndShow("truth", "sweet");
                      }}
                      className="rounded-full border border-amber-gold/50 bg-paper px-3 py-1.5 text-[11px] font-medium text-foreground hover:bg-amber-gold/15 cursor-pointer"
                    >
                      💛 {dict.game.quickSweet}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLevel("flirty");
                        pickAndShow("dare", "flirty");
                      }}
                      className="rounded-full border border-rose-400/50 bg-paper px-3 py-1.5 text-[11px] font-medium text-foreground hover:bg-rose-500/12 cursor-pointer"
                    >
                      🔥 {dict.game.quickFlirty}
                    </button>
                    <button
                      type="button"
                      onClick={() => drawCard("random")}
                      className="rounded-full border border-border bg-paper px-3 py-1.5 text-[11px] font-medium text-foreground hover:bg-card cursor-pointer"
                    >
                      🎲 {dict.game.quickSpin}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Draw buttons */}
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                onClick={() => drawCard("truth")}
                disabled={isSpinning}
                className="min-h-[46px]"
              >
                <Heart className="h-4 w-4" />
                {dict.game.pickTruth}
              </Button>
              <Button
                type="button"
                variant="soft"
                onClick={() => drawCard("dare")}
                disabled={isSpinning}
                className="min-h-[46px]"
              >
                <Flame className="h-4 w-4 text-rose-500" />
                {dict.game.pickDare}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => drawCard("random")}
                disabled={isSpinning}
                className="min-h-[46px]"
              >
                <Shuffle className="h-4 w-4 text-amber-gold" />
                {dict.game.pickRandom}
              </Button>
            </div>
            <p className="hidden text-center text-[10.5px] text-muted-foreground lg:block">
              {dict.game.kbHint}
            </p>
          </div>

          {/* Right: Filtered History & Custom Cards */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-border bg-paper-cream/55 p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <History className="h-3.5 w-3.5 text-amber-gold" />
                  {dict.game.historyTitle} ({filteredHistory.length})
                </p>
                <div className="flex items-center gap-1">
                  {(["all", "sweet", "deep", "flirty"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setHistoryFilter(f)}
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[9.5px] font-semibold capitalize cursor-pointer",
                        historyFilter === f
                          ? "bg-espresso text-ivory"
                          : "bg-paper text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {f === "all" ? dict.game.filterAll : f}
                    </button>
                  ))}
                </div>
              </div>

              {filteredHistory.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border bg-paper/60 px-3 py-5 text-center text-xs text-muted-foreground">
                  {dict.game.historyEmpty}
                </p>
              ) : (
                <div className="pane-scroll max-h-[280px] space-y-2 overflow-y-auto pr-1">
                  {filteredHistory.map((item) => (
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
                            onClick={() => {
                              setLevel(item.level);
                              setTimerLeft(null);
                              setRoundNote("");
                              setActiveCard({
                                id: `replay-${item.id}`,
                                kind: item.kind,
                                level: item.level,
                                text: item.prompt_text,
                                isCustom: false,
                              });
                              setFlipKey((k) => k + 1);
                            }}
                            title={dict.game.replayCard}
                            aria-label={dict.game.replayCard}
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:text-amber-gold cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteHistory(item.id)}
                            aria-label={dict.common.delete}
                            className={cn(
                              "inline-flex items-center justify-center rounded-full px-1.5 h-5 text-[9.5px] font-semibold cursor-pointer transition-colors",
                              confirmDeleteHistoryId === item.id
                                ? "bg-destructive text-white"
                                : "w-5 px-0 text-muted-foreground hover:text-destructive"
                            )}
                          >
                            {confirmDeleteHistoryId === item.id ? (
                              dict.game.deleteConfirmTap
                            ) : (
                              <Trash2 className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistoryId((prev) =>
                            prev === item.id ? null : item.id
                          )
                        }
                        className="mt-1 w-full text-left text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <span
                          className={
                            expandedHistoryId === item.id ? "" : "line-clamp-2"
                          }
                        >
                          {item.prompt_text}
                        </span>
                      </button>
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
                        className={cn(
                          "inline-flex shrink-0 items-center justify-center rounded-full h-6 text-[9.5px] font-semibold cursor-pointer transition-colors",
                          confirmDeleteCustomId === cp.id
                            ? "bg-destructive px-2 text-white"
                            : "w-6 text-muted-foreground hover:text-destructive"
                        )}
                      >
                        {confirmDeleteCustomId === cp.id ? (
                          dict.game.deleteConfirmTap
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}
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
          <form onSubmit={handleSaveCustom} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["truth", "dare"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setNewKind(k)}
                    className={cn(
                      "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors",
                      newKind === k
                        ? "border-amber-gold bg-espresso text-ivory"
                        : "border-border bg-paper text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {k === "truth" ? (
                      <>
                        <Heart className="h-3.5 w-3.5" />
                        {dict.game.pickTruth}
                      </>
                    ) : (
                      <>
                        <Flame className="h-3.5 w-3.5 text-rose-400" />
                        {dict.game.pickDare}
                      </>
                    )}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Mood</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {levels.map((lvl) => {
                  const Icon = lvl.icon;
                  const active = newLevel === lvl.key;
                  return (
                    <button
                      key={lvl.key}
                      type="button"
                      onClick={() => setNewLevel(lvl.key)}
                      className={cn(
                        "flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 py-1.5 text-center text-[10px] font-semibold cursor-pointer transition-colors",
                        active
                          ? lvl.accent
                          : "border-border bg-paper text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="leading-tight">{lvl.label}</span>
                    </button>
                  );
                })}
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
