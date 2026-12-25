"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Moon, Sun, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { useCoupleProfile } from "@/components/avatar-context";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import {
  getMagicBarStateAction,
  sendLovePulseAction,
  setSleepStateAction,
} from "@/lib/actions/magic";
import type { SleepState, SleepStatusRow } from "@/lib/types";
import { cn } from "@/lib/utils";

interface MagicContextValue {
  todayCount: number;
  sendingPulse: boolean;
  sleep: Record<"vinay" | "ririn", SleepStatusRow>;
  currentPerson: "vinay" | "ririn";
  sendPulse: () => Promise<void>;
  setMySleep: (next: SleepState) => Promise<void>;
}

const MagicContext = createContext<MagicContextValue | null>(null);

const SLEEP_META: Record<
  SleepState,
  { emoji: string; icon: typeof Sun; cls: string }
> = {
  awake: { emoji: "☀️", icon: Sun, cls: "text-amber-600 dark:text-amber-400" },
  sleepy: { emoji: "🌙", icon: Sparkles, cls: "text-indigo-500 dark:text-indigo-300" },
  asleep: { emoji: "💤", icon: Moon, cls: "text-slate-500 dark:text-slate-300" },
};

export function MagicPulseProvider({
  currentPerson,
  children,
}: {
  currentPerson: "vinay" | "ririn";
  children: React.ReactNode;
}) {
  const { dict } = useLanguage();
  const coupleProfile = useCoupleProfile();
  const partnerKey: "vinay" | "ririn" =
    currentPerson === "vinay" ? "ririn" : "vinay";
  const partnerName =
    partnerKey === "ririn" ? coupleProfile.wifeName : coupleProfile.husbandName;
  const magicChannelName = `${coupleProfile.channelPrefix}-magic-room`;

  const [todayCount, setTodayCount] = useState(0);
  const [sendingPulse, setSendingPulse] = useState(false);
  const [rippleKey, setRippleKey] = useState<number | null>(null);
  const [sleep, setSleep] = useState<Record<"vinay" | "ririn", SleepStatusRow>>({
    vinay: { person_key: "vinay", state: "awake", updated_at: "" },
    ririn: { person_key: "ririn", state: "awake", updated_at: "" },
  });

  const channelRef = useRef<ReturnType<
    ReturnType<typeof createBrowserClient>["channel"]
  > | null>(null);

  const triggerRipple = useCallback(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!prefersReduced) {
      setRippleKey(Date.now());
      window.setTimeout(() => setRippleKey(null), 1600);
    }
    try {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate?.([35, 30, 70]);
      }
    } catch {
      // Ignore unsupported vibrate errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    void getMagicBarStateAction().then((res) => {
      if (!active || !res.data) return;
      setTodayCount(res.data.todayCount);
      setSleep(res.data.sleep);
    });

    const supabase = createBrowserClient();
    const channel = supabase.channel(magicChannelName, {
      config: { broadcast: { self: false } },
    });

    channel
      .on("broadcast", { event: "pulse" }, (payload) => {
        const from =
          payload.payload?.from === "ririn"
            ? coupleProfile.wifeName
            : coupleProfile.husbandName;
        if (typeof payload.payload?.todayCount === "number") {
          setTodayCount(payload.payload.todayCount);
        } else {
          setTodayCount((c) => c + 1);
        }
        triggerRipple();
        toast.success(dict.magic.pulseReceived.replace("{name}", from));
      })
      .on("broadcast", { event: "sleep" }, (payload) => {
        const pKey = payload.payload?.person_key;
        const st = payload.payload?.state;
        if (
          (pKey === "vinay" || pKey === "ririn") &&
          (st === "awake" || st === "sleepy" || st === "asleep")
        ) {
          setSleep((prev) => ({
            ...prev,
            [pKey]: {
              person_key: pKey,
              state: st,
              updated_at: new Date().toISOString(),
            },
          }));
        }
      })
      .subscribe();

    channelRef.current = channel;
    return () => {
      active = false;
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [coupleProfile.husbandName, coupleProfile.wifeName, dict.magic.pulseReceived, magicChannelName, triggerRipple]);

  const sendPulse = useCallback(async () => {
    if (sendingPulse) return;
    setSendingPulse(true);
    triggerRipple();
    const res = await sendLovePulseAction();
    setSendingPulse(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    const nextCount = res.todayCount ?? todayCount + 1;
    setTodayCount(nextCount);
    toast.success(dict.magic.pulseSent.replace("{name}", partnerName));
    void channelRef.current?.send({
      type: "broadcast",
      event: "pulse",
      payload: { from: currentPerson, todayCount: nextCount, at: Date.now() },
    });
  }, [
    currentPerson,
    dict.magic.pulseSent,
    partnerName,
    sendingPulse,
    todayCount,
    triggerRipple,
  ]);

  const setMySleep = useCallback(
    async (next: SleepState) => {
      setSleep((prev) => ({
        ...prev,
        [currentPerson]: {
          person_key: currentPerson,
          state: next,
          updated_at: new Date().toISOString(),
        },
      }));
      const res = await setSleepStateAction(next);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      void channelRef.current?.send({
        type: "broadcast",
        event: "sleep",
        payload: { person_key: currentPerson, state: next },
      });
    },
    [currentPerson]
  );

  return (
    <MagicContext.Provider
      value={{
        todayCount,
        sendingPulse,
        sleep,
        currentPerson,
        sendPulse,
        setMySleep,
      }}
    >
      {children}

      {/* Soft Global Golden Heart Pulse Ripple Overlay */}
      <AnimatePresence>
        {rippleKey !== null && (
          <motion.div
            key={rippleKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.3, opacity: 0.85 }}
              animate={{ scale: 2.2, opacity: 0 }}
              transition={{ duration: 1.25, ease: "easeOut" }}
              className="absolute h-48 w-48 rounded-full border-2 border-amber-gold/70 bg-amber-gold/15"
            />
            <motion.div
              initial={{ scale: 0.6, y: 12, opacity: 0 }}
              animate={{ scale: 1.25, y: -24, opacity: [0, 1, 0] }}
              transition={{ duration: 1.35, ease: "easeOut" }}
              className="text-6xl drop-shadow-lg"
            >
              💛
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </MagicContext.Provider>
  );
}

export function useMagicPulse() {
  return useContext(MagicContext);
}

export function MagicHeaderPulseButton() {
  const ctx = useMagicPulse();
  const { dict } = useLanguage();
  if (!ctx) return null;

  return (
    <button
      type="button"
      onClick={() => void ctx.sendPulse()}
      disabled={ctx.sendingPulse}
      title={dict.magic.pulseTooltip}
      aria-label={dict.magic.pulseBtn}
      className={cn(
        "inline-flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-xl border border-primary/55 bg-primary/15 px-2.5 text-xs font-semibold text-foreground transition-transform active:scale-95 cursor-pointer",
        ctx.sendingPulse && "opacity-70"
      )}
    >
      <Heart className="h-3.5 w-3.5 fill-amber-gold text-amber-gold" />
      <span className="tabular-nums text-[11px]">{ctx.todayCount}</span>
    </button>
  );
}

export function MagicSidebarWidget() {
  const ctx = useMagicPulse();
  const { dict } = useLanguage();
  const coupleProfile = useCoupleProfile();
  if (!ctx) return null;

  const partnerKey: "vinay" | "ririn" =
    ctx.currentPerson === "vinay" ? "ririn" : "vinay";
  const partnerName =
    partnerKey === "ririn" ? coupleProfile.wifeName : coupleProfile.husbandName;
  const partnerState = ctx.sleep[partnerKey].state;
  const myState = ctx.sleep[ctx.currentPerson].state;

  return (
    <div className="space-y-2 rounded-2xl border border-amber-gold/35 bg-paper/75 p-2.5">
      <button
        type="button"
        onClick={() => void ctx.sendPulse()}
        disabled={ctx.sendingPulse}
        title={dict.magic.pulseTooltip}
        className="flex w-full items-center justify-between gap-2 rounded-xl bg-gradient-to-r from-amber-gold/20 via-amber-gold/12 to-paper-cream px-3 py-2 text-xs font-semibold text-foreground transition-all hover:from-amber-gold/30 active:scale-[0.98] cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <Heart className="h-3.5 w-3.5 fill-amber-gold text-amber-gold" />
          {dict.magic.pulseBtn}
        </span>
        <span className="rounded-full bg-ink-fixed/90 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-cream-fixed">
          {ctx.todayCount}
        </span>
      </button>

      {/* Virtual Goodnight Lamp */}
      <div className="space-y-1.5 pt-0.5">
        <div className="flex items-center justify-between px-1 text-[10px] text-muted-foreground">
          <span className="font-semibold">{dict.magic.sleepLabel}</span>
          <span className="inline-flex items-center gap-1 font-medium text-foreground/85">
            {partnerName}: {SLEEP_META[partnerState].emoji}{" "}
            {dict.magic.sleepStates[partnerState]}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(["awake", "sleepy", "asleep"] as const).map((st) => {
            const active = myState === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => void ctx.setMySleep(st)}
                className={cn(
                  "rounded-lg border px-1 py-1 text-[10px] font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-amber-gold bg-amber-gold/20 text-foreground"
                    : "border-border/70 bg-card/60 text-muted-foreground hover:text-foreground"
                )}
              >
                {SLEEP_META[st].emoji} {dict.magic.sleepStates[st]}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
