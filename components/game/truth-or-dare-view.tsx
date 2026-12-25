"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  Check,
  Flame,
  Heart,
  History,
  Loader2,
  Lock,
  Moon,
  Plus,
  Sparkles,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { BUILTIN_GAME_DECK } from "@/lib/game-deck";
import { SpinWheel, type WheelMode, type WheelResult } from "./spin-wheel";
import type { GameHistoryRow, GameKind, GameLevel, GamePromptRow } from "@/lib/types";
import {
  addGamePromptAction,
  deleteGameHistoryAction,
  deleteGamePromptAction,
  recordGameRoundAction,
} from "@/lib/actions/game";
import { useLanguage } from "@/lib/i18n/context";
import { useAvatars, useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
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

type GamePhase = "pick_first" | "spin_kind" | "card_active";

interface ActiveCard {
  id: string;
  kind: GameKind;
  level: GameLevel;
  audience?: "both" | "vinay" | "ririn";
  text: string;
  isCustom: boolean;
}

interface SyncPayload {
  phase: GamePhase;
  turnPerson: "vinay" | "ririn";
  level: GameLevel;
  activeCard: ActiveCard | null;
  usedIds: string[];
}

const SOUND_PREF_KEY = "ririn_game_sound";

function detectSecondsInPrompt(text: string): number | null {
  const match = text.match(/(\d{1,3})\s*(?:second|sec|detik|dtk)/i);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) && val >= 3 && val <= 180 ? val : null;
}

function playSoftChime(kind: "flip" | "done" | "pick") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes =
      kind === "done"
        ? [523.25, 659.25, 783.99]
        : kind === "pick"
          ? [440, 554.37]
          : [392];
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
    window.setTimeout(() => void ctx.close().catch(() => { }), 800);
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
  const isId = lang === "id";
  const avatars = useAvatars();
  const currentPerson = useCurrentPerson();
  const coupleProfile = useCoupleProfile();
  const nameOf = React.useCallback(
    (p: "vinay" | "ririn") =>
      p === "ririn" ? coupleProfile.wifeName : coupleProfile.husbandName,
    [coupleProfile.husbandName, coupleProfile.wifeName]
  );
  const partnerKey: "vinay" | "ririn" =
    currentPerson === "vinay" ? "ririn" : "vinay";
  const partnerName = nameOf(partnerKey);

  // Core strict alternating game state (synced live between Vinay & Ririn!)
  const [phase, setPhase] = useState<GamePhase>("pick_first");
  const [turnPerson, setTurnPerson] = useState<"vinay" | "ririn">("vinay");
  const [level, setLevel] = useState<GameLevel>("sweet");
  const [activeCard, setActiveCard] = useState<ActiveCard | null>(null);
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [flipKey, setFlipKey] = useState(0);

  // Realtime presence & spin broadcast
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [externalSpin, setExternalSpin] = useState<{
    id: number;
    mode: WheelMode;
    result: WheelResult;
  } | null>(null);
  const [isSpinningSync, setIsSpinningSync] = useState(false);

  // Data
  const [customPrompts, setCustomPrompts] =
    useState<GamePromptRow[]>(initialCustomPrompts);
  const [history, setHistory] = useState<GameHistoryRow[]>(initialHistory);
  const [extrasTab, setExtrasTab] = useState<"none" | "history" | "custom">("none");

  // UI & timers
  const [roundNote, setRoundNote] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [timerLeft, setTimerLeft] = useState<number | null>(null);
  const [timerTotal, setTimerTotal] = useState(0);

  // Custom prompt creator dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newKind, setNewKind] = useState<GameKind>("truth");
  const [newLevel, setNewLevel] = useState<GameLevel>("sweet");
  const [newTextId, setNewTextId] = useState("");
  const [newTextEn, setNewTextEn] = useState("");
  const [isSavingCard, setIsSavingCard] = useState(false);
  const [confirmDeleteCustomId, setConfirmDeleteCustomId] = useState<string | null>(null);
  const [confirmDeleteHistoryId, setConfirmDeleteHistoryId] = useState<string | null>(null);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const soundEnabledRef = useRef(true);
  const isIdRef = useRef(isId);
  const stateRef = useRef<SyncPayload>({
    phase: "pick_first",
    turnPerson: "vinay",
    level: "sweet",
    activeCard: null,
    usedIds: [],
  });

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    isIdRef.current = isId;
  }, [isId]);

  useEffect(() => {
    stateRef.current = { phase, turnPerson, level, activeCard, usedIds };
  }, [phase, turnPerson, level, activeCard, usedIds]);

  useEffect(() => {
    try {
      if (localStorage.getItem(SOUND_PREF_KEY) === "0") {
        queueMicrotask(() => setSoundEnabled(false));
      }
    } catch {
      // ignore
    }
    return () => {
      if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    };
  }, []);

  // Dare countdown timer
  useEffect(() => {
    if (timerLeft === null) return;
    if (timerLeft <= 0) {
      if (soundEnabled) playSoftChime("done");
      toast.success(dict.game.timerDone);
      queueMicrotask(() => setTimerLeft(null));
      return;
    }
    const id = window.setTimeout(
      () => setTimerLeft((t) => (t === null ? null : t - 1)),
      1000
    );
    return () => window.clearTimeout(id);
  }, [dict.game.timerDone, soundEnabled, timerLeft]);

  const broadcast = useCallback(
    (event: string, payload: Record<string, unknown>) => {
      void channelRef.current?.send({
        type: "broadcast",
        event,
        payload,
      });
    },
    []
  );

  const playChannelName = `${coupleProfile.channelPrefix}-play-room`;

  // Realtime room: presence + exact dish spin sync + locked card sync + alternating turn sync
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(playChannelName, {
      config: {
        presence: { key: currentPerson },
        broadcast: { self: false },
      },
    });
    channelRef.current = channel;

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const isPartnerHere = Boolean(state[partnerKey]?.length);
        setPartnerOnline(isPartnerHere);
      })
      .on("broadcast", { event: "state-request" }, () => {
        const cur = stateRef.current;
        if (cur.phase !== "pick_first" || cur.activeCard) {
          void channel.send({
            type: "broadcast",
            event: "state-sync",
            payload: cur,
          });
        }
      })
      .on("broadcast", { event: "state-sync" }, ({ payload }) => {
        const p = payload as Partial<SyncPayload>;
        if (p?.phase) setPhase(p.phase);
        if (p?.turnPerson) setTurnPerson(p.turnPerson);
        if (p?.level) setLevel(p.level);
        if ("activeCard" in p) setActiveCard(p.activeCard ?? null);
        if (Array.isArray(p?.usedIds)) setUsedIds(p.usedIds);
      })
      .on("broadcast", { event: "level" }, ({ payload }) => {
        const p = payload as { level?: GameLevel };
        if (p?.level) setLevel(p.level);
      })
      .on("broadcast", { event: "spin" }, ({ payload }) => {
        const p = payload as {
          id?: number;
          mode?: WheelMode;
          result?: WheelResult;
        };
        if (p?.id && p?.mode && p?.result) {
          setIsSpinningSync(true);
          setExternalSpin({ id: p.id, mode: p.mode, result: p.result });
        }
      })
      .on("broadcast", { event: "first-picked" }, ({ payload }) => {
        const p = payload as { turn?: "vinay" | "ririn" };
        if (p?.turn === "vinay" || p?.turn === "ririn") {
          setIsSpinningSync(false);
          setTurnPerson(p.turn);
          setPhase("spin_kind");
          toast.success(
            isIdRef.current
              ? `${nameOf(p.turn)} mulai duluan! 💛`
              : `${nameOf(p.turn)} starts first! 💛`
          );
        }
      })
      .on("broadcast", { event: "card-locked" }, ({ payload }) => {
        const p = payload as { card?: ActiveCard; turn?: "vinay" | "ririn"; usedIds?: string[] };
        setIsSpinningSync(false);
        if (p?.turn) setTurnPerson(p.turn);
        if (Array.isArray(p?.usedIds)) setUsedIds(p.usedIds);
        if (p?.card) {
          setTimerLeft(null);
          setRoundNote("");
          setActiveCard(p.card);
          setPhase("card_active");
          setFlipKey((k) => k + 1);
          if (soundEnabledRef.current) playSoftChime("flip");
        }
      })
      .on("broadcast", { event: "round-done" }, ({ payload }) => {
        const p = payload as {
          nextTurn?: "vinay" | "ririn";
          entry?: GameHistoryRow;
        };
        if (p?.entry) {
          setHistory((prev) =>
            prev.some((x) => x.id === p.entry!.id)
              ? prev
              : [p.entry!, ...prev].slice(0, 40)
          );
        }
        setTimerLeft(null);
        setRoundNote("");
        setActiveCard(null);
        if (p?.nextTurn === "vinay" || p?.nextTurn === "ririn") {
          setTurnPerson(p.nextTurn);
        }
        setPhase("spin_kind");
        setShowHeartBurst(true);
        if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
        burstTimerRef.current = window.setTimeout(() => setShowHeartBurst(false), 1200);
        if (soundEnabledRef.current) playSoftChime("done");
        toast.success(
          isIdRef.current
            ? `Selesai! Sekarang giliran ${nameOf(p?.nextTurn ?? "vinay")} 💛`
            : `Done! Now it's ${nameOf(p?.nextTurn ?? "vinay")}'s turn 💛`
        );
      })
      .on("broadcast", { event: "reset-game" }, () => {
        setActiveCard(null);
        setTimerLeft(null);
        setRoundNote("");
        setIsSpinningSync(false);
        setPhase("pick_first");
      })
      .subscribe(async (subStatus) => {
        if (subStatus === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
          void channel.send({
            type: "broadcast",
            event: "state-request",
            payload: {},
          });
        }
      });

    return () => {
      void channel.unsubscribe();
      channelRef.current = null;
    };
  }, [currentPerson, nameOf, partnerKey, playChannelName]);

  const combinedDeck = useMemo<ActiveCard[]>(() => {
    const builtins: ActiveCard[] = BUILTIN_GAME_DECK.map((c) => ({
      id: c.id,
      kind: c.kind,
      level: c.level,
      audience: c.audience ?? "both",
      text: lang === "id" ? c.textId : c.textEn,
      isCustom: false,
    }));
    const customs: ActiveCard[] = customPrompts.map((c) => ({
      id: c.id,
      kind: c.kind,
      level: c.level,
      audience: "both",
      text: lang === "id" ? c.text_id : c.text_en || c.text_id,
      isCustom: true,
    }));
    return [...customs, ...builtins];
  }, [customPrompts, lang]);

  const stats = useMemo(() => {
    let vinayDone = 0;
    let ririnDone = 0;
    for (const h of history) {
      if (h.outcome === "done") {
        if (h.player_key === "ririn") ririnDone += 1;
        else vinayDone += 1;
      }
    }
    return { vinayDone, ririnDone, total: vinayDone + ririnDone };
  }, [history]);

  const pickCardForTurn = useCallback(
    (kind: GameKind, targetTurn: "vinay" | "ririn") => {
      const matching = combinedDeck.filter(
        (c) =>
          c.level === level &&
          c.kind === kind &&
          (!c.audience || c.audience === "both" || c.audience === targetTurn)
      );
      const pool =
        matching.length > 0
          ? matching
          : combinedDeck.filter(
            (c) =>
              c.kind === kind &&
              (!c.audience || c.audience === "both" || c.audience === targetTurn)
          );
      if (pool.length === 0) return;

      const fresh = pool.filter((c) => !usedIds.includes(c.id));
      const candidates = fresh.length > 0 ? fresh : pool;
      const picked = candidates[Math.floor(Math.random() * candidates.length)];
      const nextUsed =
        fresh.length === 0
          ? [...usedIds.filter((id) => !pool.some((p) => p.id === id)), picked.id]
          : [...usedIds, picked.id];

      setUsedIds(nextUsed);
      setTimerLeft(null);
      setRoundNote("");
      setActiveCard(picked);
      setPhase("card_active");
      setFlipKey((k) => k + 1);
      setIsSpinningSync(false);
      if (soundEnabled) playSoftChime("flip");
      broadcast("card-locked", {
        card: picked,
        turn: targetTurn,
        usedIds: nextUsed,
      });
    },
    [broadcast, combinedDeck, level, soundEnabled, usedIds]
  );

  // Only the spinner who initiated the wheel emits the result so both phones don't double-draw!
  const didInitiateSpinRef = useRef(false);

  const handleWheelStart = (mode: WheelMode, result: WheelResult) => {
    didInitiateSpinRef.current = true;
    setIsSpinningSync(true);
    broadcast("spin", { id: Date.now(), mode, result });
  };

  const handleWheelLand = (mode: WheelMode, result: WheelResult) => {
    const isInitiator = didInitiateSpinRef.current;
    didInitiateSpinRef.current = false;
    setIsSpinningSync(false);
    if (!isInitiator) return;

    if (mode === "players") {
      const first: "vinay" | "ririn" = result === "ririn" ? "ririn" : "vinay";
      setTurnPerson(first);
      setPhase("spin_kind");
      if (soundEnabled) playSoftChime("pick");
      broadcast("first-picked", { turn: first });
      toast.success(
        isId
          ? `${nameOf(first)} mulai duluan! 💛`
          : `${nameOf(first)} starts first! 💛`
      );
      return;
    }

    const chosenKind: GameKind = result === "dare" ? "dare" : "truth";
    pickCardForTurn(chosenKind, turnPerson);
  };

  const handleCompleteLockedCard = async () => {
    if (!activeCard || isRecording) return;
    setIsRecording(true);
    const res = await recordGameRoundAction({
      kind: activeCard.kind,
      level: activeCard.level,
      prompt_text: activeCard.text,
      player_key: turnPerson,
      outcome: "done",
      note: roundNote.trim(),
    });
    setIsRecording(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    const nextTurn: "vinay" | "ririn" = turnPerson === "vinay" ? "ririn" : "vinay";
    if (res.data) {
      setHistory((prev) => [res.data!, ...prev].slice(0, 40));
    }
    setTimerLeft(null);
    setRoundNote("");
    setActiveCard(null);
    setTurnPerson(nextTurn);
    setPhase("spin_kind");
    setShowHeartBurst(true);
    if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => setShowHeartBurst(false), 1200);
    if (soundEnabled) playSoftChime("done");
    broadcast("round-done", { nextTurn, entry: res.data });
    toast.success(
      isId
        ? `Hebat! Giliran pindah ke ${nameOf(nextTurn)} 💛`
        : `Awesome! Next turn passes to ${nameOf(nextTurn)} 💛`
    );
  };

  const handleLevelChange = (nextLevel: GameLevel) => {
    if (phase === "card_active") {
      toast.info(
        isId
          ? "Selesaikan kartu ini dulu baru ganti mood ya 💛"
          : "Finish this card first before changing mood 💛"
      );
      return;
    }
    setLevel(nextLevel);
    broadcast("level", { level: nextLevel });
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
      window.setTimeout(() => setConfirmDeleteCustomId((p) => (p === id ? null : p)), 3000);
      return;
    }
    setConfirmDeleteCustomId(null);
    const res = await deleteGamePromptAction(id);
    if (!res.error) setCustomPrompts((prev) => prev.filter((c) => c.id !== id));
  };

  const handleDeleteHistory = async (id: string) => {
    if (confirmDeleteHistoryId !== id) {
      setConfirmDeleteHistoryId(id);
      window.setTimeout(() => setConfirmDeleteHistoryId((p) => (p === id ? null : p)), 3000);
      return;
    }
    setConfirmDeleteHistoryId(null);
    const res = await deleteGameHistoryAction(id);
    if (!res.error) setHistory((prev) => prev.filter((h) => h.id !== id));
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem(SOUND_PREF_KEY, next ? "1" : "0");
    } catch {
      // ignore
    }
  };

  const isMyTurn = currentPerson === turnPerson;
  const turnName = nameOf(turnPerson);
  const turnAvatar = turnPerson === "ririn" ? avatars.ririn : avatars.vinay;
  const detectedSec = activeCard ? detectSecondsInPrompt(activeCard.text) : null;

  // Game strictly requires BOTH partners online together!
  const canSpinFirst = partnerOnline && !isSpinningSync;
  const canSpinKind = partnerOnline && isMyTurn && !isSpinningSync;

  const levels: Array<{
    key: GameLevel;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    activeCls: string;
  }> = [
      {
        key: "sweet",
        label: isId ? "Manis" : "Sweet",
        icon: Heart,
        activeCls: "border-amber-gold bg-amber-gold/20 text-foreground",
      },
      {
        key: "deep",
        label: isId ? "Dalam" : "Deep",
        icon: Moon,
        activeCls: "border-sky-500/70 bg-sky-500/18 text-foreground",
      },
      {
        key: "flirty",
        label: isId ? "18+ Panas" : "18+ Flirty",
        icon: Flame,
        activeCls: "border-rose-500/70 bg-rose-500/18 text-foreground",
      },
    ];

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-4xl flex-col overflow-hidden px-2.5 py-2 sm:px-4 sm:py-3">
      <div className="pane-scroll h-full min-h-0 flex-1 space-y-4 overflow-y-auto rounded-[1.75rem] border border-border bg-paper p-4 paper-shadow sm:p-7">
        {/* ── Simple Header ──────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.2em] text-amber-gold">
              <Lock className="h-3 w-3" />
              {isId ? "Live Berdua · Tanpa Skip" : "Live Together · No Skip"}
            </p>
            <h1 className="mt-0.5 font-serif text-2xl font-bold text-foreground sm:text-3xl">
              {isId ? "Truth or Dare Dish 💛" : "Truth or Dare Dish 💛"}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={toggleSound}
              aria-label="Toggle sound"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-paper-cream text-foreground cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-amber-gold" />
              ) : (
                <VolumeX className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
            <Button
              type="button"
              size="sm"
              variant="soft"
              onClick={() => {
                setNewLevel(level);
                setCreateOpen(true);
              }}
              className="h-9 rounded-full"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isId ? "Tambah" : "Add"}</span>
            </Button>
          </div>
        </div>

        {/* ── Live Couple Presence Strip (Both Must Be Online!) ──────────── */}
        <div className="grid grid-cols-2 gap-2.5">
          {(["vinay", "ririn"] as const).map((person) => {
            const isOnline = person === currentPerson ? true : partnerOnline;
            const isActiveTurn = phase !== "pick_first" && turnPerson === person;
            const avatar = person === "ririn" ? avatars.ririn : avatars.vinay;
            const name = nameOf(person);

            return (
              <div
                key={person}
                className={cn(
                  "flex items-center gap-2.5 rounded-2xl border p-2.5 transition-all sm:p-3",
                  isActiveTurn
                    ? "border-amber-gold bg-amber-gold/15 ring-2 ring-amber-gold/30"
                    : "border-border bg-paper-cream/65"
                )}
              >
                <div className="relative shrink-0">
                  {avatar ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={avatar}
                      alt={name}
                      className="h-10 w-10 rounded-full border-2 border-paper object-cover object-top"
                    />
                  ) : (
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-card font-serif font-bold">
                      {name[0]}
                    </span>
                  )}
                  <span
                    className={cn(
                      "absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-paper",
                      isOnline ? "bg-emerald-500" : "bg-stone-400"
                    )}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate font-serif text-sm font-bold text-foreground sm:text-base">
                      {person === "ririn"
                        ? `💛 ${coupleProfile.wifeName}`
                        : `🤍 ${coupleProfile.husbandName}`}
                    </p>
                    {isActiveTurn && (
                      <span className="rounded-full bg-amber-gold px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#1b1410]">
                        {isId ? "Turn" : "Turn"}
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-muted-foreground tabular-nums">
                    {isOnline
                      ? isId
                        ? "Online"
                        : "Online"
                      : isId
                        ? "Offline"
                        : "Waiting..."}
                    {" · "}
                    {person === "ririn" ? stats.ririnDone : stats.vinayDone} ✓
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Simple 3-Mood Selector ─────────────────────────────────────── */}
        <div className="grid grid-cols-3 gap-2">
          {levels.map((lvl) => {
            const Icon = lvl.icon;
            const active = level === lvl.key;
            return (
              <button
                key={lvl.key}
                type="button"
                onClick={() => handleLevelChange(lvl.key)}
                className={cn(
                  "flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border px-2 text-xs font-semibold transition-all cursor-pointer",
                  active
                    ? lvl.activeCls
                    : "border-border bg-paper text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{lvl.label}</span>
              </button>
            );
          })}
        </div>

        {/* ── MAIN CENTER STAGE: One Dish / One Locked Card ──────────────── */}
        <div className="relative flex min-h-[410px] flex-col items-center justify-center overflow-hidden rounded-3xl border border-amber-gold/40 bg-gradient-to-b from-paper-cream via-paper to-card p-5 text-center shadow-md sm:p-8">
          {/* Celebration Hearts */}
          {showHeartBurst && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-10 z-20 flex justify-center gap-6"
            >
              {["💛", "✨", "🥹", "💛", "🎉"].map((emoji, i) => (
                <span
                  key={i}
                  className="heart-burst-item text-3xl"
                  style={{ animationDelay: `${i * 75}ms` }}
                >
                  {emoji}
                </span>
              ))}
            </div>
          )}

          {/* OFFLINE GATE BANNER */}
          {!partnerOnline && (
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-gold/50 bg-amber-gold/15 px-4 py-1.5 text-xs font-semibold text-foreground">
              <Wifi className="h-3.5 w-3.5 animate-pulse text-amber-gold" />
              {isId
                ? `Menunggu ${partnerName} online dulu ya — game baru mulai saat berdua online!`
                : `Waiting for ${partnerName} to come online — game unlocks when both are here!`}
            </div>
          )}

          {/* PHASE 1: NAME DISH (Decides Who Goes First!) */}
          {phase === "pick_first" && (
            <div className="flex flex-col items-center gap-4">
              <div>
                <p className="font-serif text-xl font-bold text-foreground sm:text-2xl">
                  {isId ? "Siapa yang Mulai Duluan?" : "Who Goes First?"}
                </p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  {partnerOnline
                    ? isId
                      ? `Putar dish nama ini! Setelah terpilih, giliran akan bergantian otomatis ${coupleProfile.husbandName} ↔ ${coupleProfile.wifeName} tanpa skip.`
                      : `Spin the name dish! After that, turns alternate strictly ${coupleProfile.husbandName} ↔ ${coupleProfile.wifeName} with zero skipping.`
                    : isId
                      ? `Ajak ${partnerName} buka halaman Play ini sekarang ya.`
                      : `Ask ${partnerName} to open this Play page right now.`}
                </p>
              </div>

              <SpinWheel
                mode="players"
                disabled={!canSpinFirst}
                externalSpin={externalSpin}
                centerLabel="SPIN"
                onSpinStart={(res) => handleWheelStart("players", res)}
                onLand={(res) => handleWheelLand("players", res)}
              />
            </div>
          )}

          {/* PHASE 2: STRICT ALTERNATING TRUTH / DARE DISH */}
          {phase === "spin_kind" && (
            <div className="flex flex-col items-center gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-gold/20 px-3 py-1 text-xs font-bold text-foreground">
                  {turnPerson === "ririn"
                    ? `💛 ${coupleProfile.wifeName}'s Turn`
                    : `🤍 ${coupleProfile.husbandName}'s Turn`}
                </span>
                <p className="mt-2 font-serif text-xl font-bold text-foreground sm:text-2xl">
                  {isMyTurn
                    ? isId
                      ? "Giliran Kamu! Putar Dish 💛"
                      : "Your Turn! Spin the Dish 💛"
                    : isId
                      ? `Giliran ${turnName} memutar dish...`
                      : `Waiting for ${turnName} to spin...`}
                </p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  {isId
                    ? "Tidak bisa pilih Truth/Dare & tidak bisa skip — dish yang menentukan!"
                    : "No choosing Truth or Dare & no skipping — the dish decides for you!"}
                </p>
              </div>

              <SpinWheel
                mode="kind"
                disabled={!canSpinKind}
                externalSpin={externalSpin}
                centerLabel={isMyTurn ? "SPIN" : "TURN"}
                centerSublabel={turnName}
                centerAvatar={turnAvatar}
                labelTruth="TRUTH"
                labelDare="DARE"
                onSpinStart={(res) => handleWheelStart("kind", res)}
                onLand={(res) => handleWheelLand("kind", res)}
              />
            </div>
          )}

          {/* PHASE 3: LOCKED CARD (NO SKIP, NO REROLL, MUST COMPLETE!) */}
          {phase === "card_active" && activeCard && (
            <div
              key={flipKey}
              className="card-deal-flip flex w-full max-w-lg flex-col items-center gap-5"
            >
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-white shadow-sm",
                    activeCard.kind === "dare" ? "bg-rose-600" : "bg-[#b87b1e]"
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {activeCard.kind.toUpperCase()}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-paper px-3 py-1 text-[11px] font-semibold text-foreground">
                  <Lock className="h-3 w-3 text-amber-gold" />
                  {isId ? "Wajib · Tanpa Skip" : "Locked · No Skip"}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                {turnAvatar && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={turnAvatar}
                    alt={turnName}
                    className="h-6 w-6 rounded-full border border-amber-gold object-cover object-top"
                  />
                )}
                <span>
                  {isId
                    ? `Untuk ${turnName}`
                    : `For ${turnName}`}
                </span>
              </div>

              <p className="font-serif text-2xl font-semibold leading-relaxed text-foreground sm:text-[26px]">
                “{activeCard.text}”
              </p>

              {/* Optional Countdown Timer for Timed Dares */}
              {activeCard.kind === "dare" && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Timer className="h-4 w-4 text-amber-gold" />
                  {timerLeft !== null ? (
                    <>
                      <span className="font-mono text-base font-bold text-foreground tabular-nums">
                        {timerLeft}s
                      </span>
                      <button
                        type="button"
                        onClick={() => setTimerLeft(null)}
                        className="rounded-full border border-border bg-paper px-2.5 py-0.5 text-[11px] font-medium cursor-pointer"
                      >
                        Stop
                      </button>
                      {timerTotal > 0 && (
                        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-secondary">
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
                    </>
                  ) : (
                    (detectedSec ? [detectedSec, 30] : [15, 30])
                      .filter((v, i, arr) => arr.indexOf(v) === i)
                      .map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            setTimerTotal(sec);
                            setTimerLeft(sec);
                          }}
                          className="rounded-full border border-border bg-paper px-3 py-1 text-[11px] font-semibold hover:border-amber-gold cursor-pointer"
                        >
                          {sec}s Timer
                        </button>
                      ))
                  )}
                </div>
              )}

              {/* Note + ONLY Complete Button (NO Skip, NO Reroll!) */}
              <div className="w-full space-y-2.5 pt-1">
                <Input
                  value={roundNote}
                  onChange={(e) => setRoundNote(e.target.value)}
                  maxLength={300}
                  placeholder={
                    isId
                      ? "Tulis jawaban / catatan singkat (opsional)..."
                      : "Write answer / quick note (optional)..."
                  }
                  className="min-h-[44px] bg-paper text-center text-[16px] sm:text-sm"
                />
                <Button
                  type="button"
                  disabled={isRecording}
                  onClick={() => void handleCompleteLockedCard()}
                  className="min-h-[48px] w-full rounded-full bg-[#2c2420] text-sm font-bold text-[#faf6f0] hover:bg-[#3d322c]"
                >
                  {isRecording ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4 text-amber-gold" />
                  )}
                  {isId
                    ? `Selesai! Lanjut ke ${turnPerson === "vinay" ? coupleProfile.wifeName : coupleProfile.husbandName}`
                    : `Done! Pass Turn to ${turnPerson === "vinay" ? coupleProfile.wifeName : coupleProfile.husbandName}`}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* ── Subtle Clean Toggle Bar for History & Custom Cards ─────────── */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setExtrasTab((t) => (t === "history" ? "none" : "history"))}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer",
              extrasTab === "history"
                ? "border-amber-gold bg-amber-gold/18 text-foreground"
                : "border-border bg-paper-cream text-muted-foreground hover:text-foreground"
            )}
          >
            <History className="h-3.5 w-3.5" />
            {isId ? "Riwayat" : "History"} ({history.length})
          </button>

          <button
            type="button"
            onClick={() => setExtrasTab((t) => (t === "custom" ? "none" : "custom"))}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer",
              extrasTab === "custom"
                ? "border-amber-gold bg-amber-gold/18 text-foreground"
                : "border-border bg-paper-cream text-muted-foreground hover:text-foreground"
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isId ? "Kartu Buatan" : "Custom Cards"} ({customPrompts.length})
          </button>
        </div>

        {/* Collapsible History */}
        {extrasTab === "history" && (
          <div className="pane-scroll max-h-[260px] space-y-2 overflow-y-auto rounded-2xl border border-border bg-paper-cream/60 p-3">
            {history.length === 0 ? (
              <p className="py-5 text-center text-xs text-muted-foreground">
                {dict.game.historyEmpty}
              </p>
            ) : (
              history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border/80 bg-paper px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      {item.player_key === "ririn"
                        ? `💛 ${coupleProfile.wifeName}`
                        : `🤍 ${coupleProfile.husbandName}`}{" "}
                      ·{" "}
                      <span className="uppercase text-[10px] text-amber-gold">
                        {item.kind}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteHistory(item.id)}
                      className={cn(
                        "inline-flex h-6 items-center justify-center rounded-full px-1.5 text-[9.5px] font-semibold cursor-pointer",
                        confirmDeleteHistoryId === item.id
                          ? "bg-destructive text-white"
                          : "text-muted-foreground hover:text-destructive"
                      )}
                    >
                      {confirmDeleteHistoryId === item.id ? (
                        dict.game.deleteConfirmTap
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                  <p className="mt-1 text-[11.5px] text-foreground/90">
                    {item.prompt_text}
                  </p>
                  {item.note && (
                    <p className="mt-1 text-[11px] italic text-muted-foreground">
                      “{item.note}”
                    </p>
                  )}
                  <p className="mt-1 text-[9.5px] text-muted-foreground/75">
                    {formatRelativeAge(item.created_at, lang)}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {/* Collapsible Custom Cards */}
        {extrasTab === "custom" && (
          <div className="pane-scroll max-h-[260px] space-y-2 overflow-y-auto rounded-2xl border border-border bg-paper-cream/60 p-3">
            {customPrompts.length === 0 ? (
              <p className="py-5 text-center text-xs text-muted-foreground">
                {isId
                  ? "Belum ada kartu buatan sendiri. Tekan + di atas untuk menambah!"
                  : "No custom cards yet. Tap + above to add your own!"}
              </p>
            ) : (
              customPrompts.map((cp) => (
                <div
                  key={cp.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-border/80 bg-paper px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase text-amber-gold">
                      {cp.kind} · {cp.level} ·{" "}
                      {nameOf(cp.author_key)}
                    </span>
                    <p className="text-[11.5px] text-foreground">
                      {lang === "id" ? cp.text_id : cp.text_en || cp.text_id}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCustom(cp.id)}
                    className={cn(
                      "inline-flex h-6 shrink-0 items-center justify-center rounded-full px-1.5 text-[9.5px] font-semibold cursor-pointer",
                      confirmDeleteCustomId === cp.id
                        ? "bg-destructive text-white"
                        : "text-muted-foreground hover:text-destructive"
                    )}
                  >
                    {confirmDeleteCustomId === cp.id ? (
                      dict.game.deleteConfirmTap
                    ) : (
                      <Trash2 className="h-3 w-3" />
                    )}
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Add Custom Card Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{dict.game.customTitle}</DialogTitle>
            <DialogDescription>{dict.game.customDesc}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCustom} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(["truth", "dare"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setNewKind(k)}
                  className={cn(
                    "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold cursor-pointer",
                    newKind === k
                      ? "border-amber-gold bg-[#2c2420] text-[#faf6f0]"
                      : "border-border bg-paper text-muted-foreground"
                  )}
                >
                  {k === "truth" ? (
                    <>
                      <Heart className="h-3.5 w-3.5" />
                      Truth
                    </>
                  ) : (
                    <>
                      <Flame className="h-3.5 w-3.5 text-rose-400" />
                      Dare
                    </>
                  )}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {levels.map((lvl) => {
                const Icon = lvl.icon;
                return (
                  <button
                    key={lvl.key}
                    type="button"
                    onClick={() => setNewLevel(lvl.key)}
                    className={cn(
                      "flex min-h-[40px] items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold cursor-pointer",
                      newLevel === lvl.key
                        ? lvl.activeCls
                        : "border-border bg-paper text-muted-foreground"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {lvl.label}
                  </button>
                );
              })}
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
