"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Clapperboard,
  Headphones,
  LayoutPanelLeft,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Phone,
  PhoneOff,
  PictureInPicture2,
  Play,
  RefreshCw,
  RotateCcw,
  Timer,
  Tv,
  Upload,
  Video,
  VideoOff,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PartyMode = "youtube" | "local" | "timer";

interface YTPlayerInstance {
  destroy: () => void;
  loadVideoById: (id: string, startSeconds?: number) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement | string,
    opts: {
      videoId: string;
      host?: string;
      width?: string;
      height?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const CHANNEL_NAME = "untuk-ririn-watch-party-room";
const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};
const REACTION_EMOJIS = ["💛", "😂", "😭", "🥹", "🍿", "❤️"] as const;

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.slice(1).split("/")[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    const v = u.searchParams.get("v");
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const match = /\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/.exec(u.pathname);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function WatchPartyPanel({
  currentPerson,
  initialTitleHint = "",
}: {
  currentPerson: "vinay" | "ririn";
  initialTitleHint?: string;
}) {
  const { lang, dict } = useLanguage();
  const partnerKey: "vinay" | "ririn" =
    currentPerson === "vinay" ? "ririn" : "vinay";
  const partnerName = partnerKey === "ririn" ? "Ririn" : "Vinay";

  const [mode, setMode] = useState<PartyMode>("youtube");
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [pipOverlay, setPipOverlay] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hidePipCams, setHidePipCams] = useState(false);
  const theatreRef = useRef<HTMLDivElement>(null);

  // YouTube state (empty until user loads a link — avoids dead/unavailable default videos!)
  const [ytInput, setYtInput] = useState(initialTitleHint);
  const [ytVideoId, setYtVideoId] = useState<string>("");
  const [ytReady, setYtReady] = useState(false);
  const ytContainerRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ignoreNextYtEvent = useRef(false);

  // Local video file state
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [localFileName, setLocalFileName] = useState("");
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const localInputRef = useRef<HTMLInputElement>(null);
  const ignoreNextLocalEvent = useRef(false);

  // Netflix / Disney+ 3-2-1 Companion Timer state
  const [countdown, setCountdown] = useState<number | null>(null);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSec, setTimerSec] = useState(0);

  // Floating reactions
  const [reactions, setReactions] = useState<
    Array<{ id: number; emoji: string; left: number }>
  >([]);

  // WebRTC live video call state
  const [inCall, setInCall] = useState(false);
  const [callStatus, setCallStatus] = useState<
    "idle" | "connecting" | "connected"
  >("idle");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const localCamRef = useRef<HTMLVideoElement>(null);
  const remoteCamRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const channelRef = useRef<ReturnType<
    ReturnType<typeof createBrowserClient>["channel"]
  > | null>(null);
  const inCallRef = useRef(false);

  useEffect(() => {
    inCallRef.current = inCall;
  }, [inCall]);

  const spawnReaction = useCallback((emoji: string) => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;
    const id = Date.now() + Math.floor(Math.random() * 1000);
    const left = 15 + Math.floor(Math.random() * 70);
    setReactions((prev) => [...prev.slice(-10), { id, emoji, left }]);
    window.setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2200);
  }, []);

  const broadcast = useCallback(
    (event: string, payload: Record<string, unknown>) => {
      void channelRef.current?.send({
        type: "broadcast",
        event,
        payload: { ...payload, by: currentPerson },
      });
    },
    [currentPerson]
  );

  const cleanupCall = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    pendingIceRef.current = [];
    if (localCamRef.current) localCamRef.current.srcObject = null;
    if (remoteCamRef.current) remoteCamRef.current.srcObject = null;
    setInCall(false);
    setCallStatus("idle");
  }, []);

  const createPeerConnection = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
    }
    const pc = new RTCPeerConnection(RTC_CONFIG);

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
    }

    pc.ontrack = (ev) => {
      const [stream] = ev.streams;
      if (stream) {
        remoteStreamRef.current = stream;
        if (remoteCamRef.current) {
          remoteCamRef.current.srcObject = stream;
          void remoteCamRef.current.play().catch(() => {});
        }
        setCallStatus("connected");
      }
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        broadcast("webrtc-ice", { candidate: ev.candidate.toJSON() });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") setCallStatus("connected");
      if (
        pc.connectionState === "disconnected" ||
        pc.connectionState === "failed"
      ) {
        setCallStatus("connecting");
      }
    };

    pcRef.current = pc;
    return pc;
  }, [broadcast]);

  const flushIceQueue = useCallback(async (pc: RTCPeerConnection) => {
    while (pendingIceRef.current.length > 0) {
      const cand = pendingIceRef.current.shift();
      if (cand) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch {
          // ignore stale ICE
        }
      }
    }
  }, []);

  const sendOffer = useCallback(async () => {
    if (!inCallRef.current) return;
    const pc = createPeerConnection();
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    broadcast("webrtc-offer", { sdp: offer });
  }, [broadcast, createPeerConnection]);

  const joinCall = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      toast.error(dict.watchParty.callError);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          facingMode: "user",
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      localStreamRef.current = stream;
      if (localCamRef.current) {
        localCamRef.current.srcObject = stream;
        void localCamRef.current.play().catch(() => {});
      }
      setInCall(true);
      inCallRef.current = true;
      setMicOn(true);
      setCamOn(true);
      setCallStatus("connecting");
      broadcast("call-ready", {});
      if (currentPerson === "vinay") {
        void sendOffer();
      }
    } catch {
      toast.error(dict.watchParty.callError);
    }
  }, [broadcast, currentPerson, dict.watchParty.callError, sendOffer]);

  const leaveCall = useCallback(() => {
    broadcast("call-leave", {});
    cleanupCall();
  }, [broadcast, cleanupCall]);

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const toggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const startSyncedCountdown = useCallback(() => {
    setCountdown(3);
    setTimerRunning(false);
    let n = 3;
    const iv = window.setInterval(() => {
      n -= 1;
      if (n <= 0) {
        window.clearInterval(iv);
        setCountdown(null);
        setTimerRunning(true);
      } else {
        setCountdown(n);
      }
    }, 1000);
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const iv = window.setInterval(() => {
      setTimerSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(iv);
  }, [timerRunning]);

  // Supabase Realtime channel (Presence + Playback Sync + WebRTC Signaling)
  useEffect(() => {
    const supabase = createBrowserClient();
    const channel = supabase.channel(CHANNEL_NAME, {
      config: {
        presence: { key: currentPerson },
        broadcast: { self: false },
      },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const others = Object.keys(state).filter((k) => k !== currentPerson);
        setPartnerOnline(others.length > 0);
      })
      .on("broadcast", { event: "reaction" }, ({ payload }) => {
        if (typeof payload?.emoji === "string") spawnReaction(payload.emoji);
      })
      .on("broadcast", { event: "mode" }, ({ payload }) => {
        if (
          payload?.mode === "youtube" ||
          payload?.mode === "local" ||
          payload?.mode === "timer"
        ) {
          setMode(payload.mode);
        }
      })
      .on("broadcast", { event: "yt-load" }, ({ payload }) => {
        const id = payload?.videoId;
        if (typeof id === "string" && /^[a-zA-Z0-9_-]{11}$/.test(id)) {
          setMode("youtube");
          setYtVideoId(id);
          toast.success(
            dict.watchParty.partnerSyncedToast.replace("{name}", partnerName)
          );
        }
      })
      .on("broadcast", { event: "yt-state" }, ({ payload }) => {
        const player = ytPlayerRef.current;
        if (!player) return;
        const targetTime = Number(payload?.time ?? 0);
        const curTime = player.getCurrentTime?.() ?? 0;
        ignoreNextYtEvent.current = true;
        if (Math.abs(curTime - targetTime) > 1.8) {
          player.seekTo(targetTime, true);
        }
        if (payload?.action === "play") player.playVideo();
        if (payload?.action === "pause") player.pauseVideo();
        window.setTimeout(() => {
          ignoreNextYtEvent.current = false;
        }, 400);
      })
      .on("broadcast", { event: "local-state" }, ({ payload }) => {
        const vid = localVideoRef.current;
        if (!vid) return;
        const targetTime = Number(payload?.time ?? 0);
        ignoreNextLocalEvent.current = true;
        if (Math.abs(vid.currentTime - targetTime) > 1.5) {
          vid.currentTime = targetTime;
        }
        if (payload?.action === "play") void vid.play().catch(() => {});
        if (payload?.action === "pause") vid.pause();
        window.setTimeout(() => {
          ignoreNextLocalEvent.current = false;
        }, 350);
      })
      .on("broadcast", { event: "timer-cmd" }, ({ payload }) => {
        if (payload?.cmd === "start") {
          setMode("timer");
          startSyncedCountdown();
        } else if (payload?.cmd === "pause") {
          setTimerRunning(false);
          if (typeof payload?.sec === "number") setTimerSec(payload.sec);
        } else if (payload?.cmd === "reset") {
          setTimerRunning(false);
          setCountdown(null);
          setTimerSec(0);
        }
      })
      .on("broadcast", { event: "call-ready" }, () => {
        if (currentPerson === "vinay" && inCallRef.current) {
          void sendOffer();
        }
      })
      .on("broadcast", { event: "webrtc-offer" }, async ({ payload }) => {
        if (!inCallRef.current || !payload?.sdp) return;
        const pc = createPeerConnection();
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushIceQueue(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        broadcast("webrtc-answer", { sdp: answer });
      })
      .on("broadcast", { event: "webrtc-answer" }, async ({ payload }) => {
        const pc = pcRef.current;
        if (!pc || !payload?.sdp) return;
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushIceQueue(pc);
      })
      .on("broadcast", { event: "webrtc-ice" }, async ({ payload }) => {
        const cand = payload?.candidate;
        if (!cand) return;
        const pc = pcRef.current;
        if (pc && pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {
            // ignore
          }
        } else {
          pendingIceRef.current.push(cand);
        }
      })
      .on("broadcast", { event: "call-leave" }, () => {
        if (remoteCamRef.current) remoteCamRef.current.srcObject = null;
        remoteStreamRef.current = null;
        setCallStatus(inCallRef.current ? "connecting" : "idle");
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ person: currentPerson, at: Date.now() });
        }
      });

    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      cleanupCall();
      void supabase.removeChannel(channel);
    };
  }, [
    broadcast,
    cleanupCall,
    createPeerConnection,
    currentPerson,
    dict.watchParty.partnerSyncedToast,
    flushIceQueue,
    partnerName,
    sendOffer,
    spawnReaction,
    startSyncedCountdown,
  ]);

  // Keep video refs synced whenever layout toggles between PiP Overlay & Side-by-Side
  useEffect(() => {
    if (localCamRef.current && localStreamRef.current) {
      localCamRef.current.srcObject = localStreamRef.current;
      void localCamRef.current.play().catch(() => {});
    }
    if (remoteCamRef.current && remoteStreamRef.current) {
      remoteCamRef.current.srcObject = remoteStreamRef.current;
      void remoteCamRef.current.play().catch(() => {});
    }
  }, [inCall, callStatus, pipOverlay]);

  // Mount YouTube IFrame API cleanly inside a fresh child div (never detaches React ref!)
  useEffect(() => {
    if (mode !== "youtube" || !ytVideoId || !ytContainerRef.current) return;

    let cancelled = false;
    const container = ytContainerRef.current;

    const mountPlayer = () => {
      if (cancelled || !window.YT?.Player) return;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
      container.innerHTML = "";
      const target = document.createElement("div");
      target.style.width = "100%";
      target.style.height = "100%";
      container.appendChild(target);

      ytPlayerRef.current = new window.YT.Player(target, {
        videoId: ytVideoId,
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: {
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: () => {
            if (!cancelled) setYtReady(true);
          },
          onStateChange: (ev) => {
            if (ignoreNextYtEvent.current) return;
            const time = ytPlayerRef.current?.getCurrentTime?.() ?? 0;
            if (ev.data === 1) {
              broadcast("yt-state", { action: "play", time });
            } else if (ev.data === 2) {
              broadcast("yt-state", { action: "pause", time });
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      mountPlayer();
    } else {
      const existing = document.getElementById("yt-iframe-api-script");
      if (!existing) {
        const s = document.createElement("script");
        s.id = "yt-iframe-api-script";
        s.src = "https://www.youtube.com/iframe_api";
        document.body.appendChild(s);
      }
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        mountPlayer();
      };
    }

    return () => {
      cancelled = true;
      setYtReady(false);
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
    };
  }, [broadcast, mode, ytVideoId]);

  // Separate effect ONLY for revoking local movie blob URL
  useEffect(() => {
    return () => {
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [localUrl]);

  // Listen for native fullscreen exit (Esc)
  useEffect(() => {
    const onFsChange = () => {
      const fsEl =
        document.fullscreenElement ||
        (document as Document & { webkitFullscreenElement?: Element | null })
          .webkitFullscreenElement;
      if (!fsEl && isFullscreen) {
        // Keep CSS cinema fullscreen active only if user didn't leave native FS
        setIsFullscreen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
      window.removeEventListener("keydown", onKey);
    };
  }, [isFullscreen]);

  const toggleFullscreen = useCallback(async () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    const el = theatreRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> })
      | null;
    try {
      if (next && el) {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      } else if (!next && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // iOS Safari / blocked fullscreen API cleanly falls back to CSS `fixed inset-0` cinema mode!
    }
  }, [isFullscreen]);

  // Ensure camera streams re-attach whenever fullscreen toggles
  useEffect(() => {
    if (localCamRef.current && localStreamRef.current) {
      localCamRef.current.srcObject = localStreamRef.current;
      void localCamRef.current.play().catch(() => {});
    }
    if (remoteCamRef.current && remoteStreamRef.current) {
      remoteCamRef.current.srcObject = remoteStreamRef.current;
      void remoteCamRef.current.play().catch(() => {});
    }
  }, [isFullscreen, hidePipCams]);

  const handleLoadYt = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeId(ytInput);
    if (!id) {
      toast.error(dict.watchParty.ytInvalid);
      return;
    }
    setYtVideoId(id);
    broadcast("yt-load", { videoId: id });
  };

  const handleSyncNow = () => {
    if (mode === "youtube" && ytPlayerRef.current) {
      const time = ytPlayerRef.current.getCurrentTime?.() ?? 0;
      const state = ytPlayerRef.current.getPlayerState?.();
      broadcast("yt-state", {
        action: state === 1 ? "play" : "pause",
        time,
      });
    } else if (mode === "local" && localVideoRef.current) {
      const v = localVideoRef.current;
      broadcast("local-state", {
        action: v.paused ? "pause" : "play",
        time: v.currentTime,
      });
    }
    toast.success("Synced 🍿");
  };

  const handlePickLocalFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setLocalUrl(URL.createObjectURL(file));
    setLocalFileName(file.name);
  };

  const sendReaction = (emoji: string) => {
    spawnReaction(emoji);
    broadcast("reaction", { emoji });
  };

  const callControls = (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {!inCall ? (
        <Button
          type="button"
          onClick={() => void joinCall()}
          className="rounded-full bg-emerald-600 px-5 text-white hover:bg-emerald-700"
        >
          <Phone className="h-4 w-4" />
          {dict.watchParty.joinCall}
        </Button>
      ) : (
        <>
          <Button
            type="button"
            variant={micOn ? "outline" : "soft"}
            size="sm"
            onClick={toggleMic}
            className="h-9 w-9 rounded-full p-0"
            aria-label="Toggle mic"
          >
            {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          </Button>
          <Button
            type="button"
            variant={camOn ? "outline" : "soft"}
            size="sm"
            onClick={toggleCam}
            className="h-9 w-9 rounded-full p-0"
            aria-label="Toggle camera"
          >
            {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          </Button>
          <Button
            type="button"
            onClick={leaveCall}
            size="sm"
            className="h-9 rounded-full bg-rose-600 px-3.5 text-white hover:bg-rose-700"
          >
            <PhoneOff className="h-4 w-4" />
            {dict.watchParty.leaveCall}
          </Button>
        </>
      )}
    </div>
  );

  return (
    <div
      ref={theatreRef}
      className={cn(
        "space-y-3",
        isFullscreen
          ? "fixed inset-0 z-[90] flex flex-col bg-[#120e0c] p-2 sm:p-3"
          : "w-full"
      )}
    >
      {/* Top Bar: Sync Modes + Layout Toggle + Fullscreen + Presence */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2",
          isFullscreen
            ? "shrink-0 border-white/15 bg-black/55 text-white backdrop-blur-md"
            : "border-border bg-card/95"
        )}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "youtube", label: dict.watchParty.modeYoutube, icon: Tv },
              { key: "local", label: dict.watchParty.modeLocal, icon: Clapperboard },
              { key: "timer", label: dict.watchParty.modeTimer, icon: Timer },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMode(key);
                broadcast("mode", { mode: key });
              }}
              className={cn(
                "inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer",
                mode === key
                  ? isFullscreen
                    ? "border-amber-gold bg-amber-gold text-[#1d1613]"
                    : "border-espresso bg-espresso text-ivory"
                  : isFullscreen
                  ? "border-white/20 bg-white/10 text-white/80 hover:bg-white/20"
                  : "border-border bg-paper-cream text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isFullscreen && (
            <button
              type="button"
              onClick={() => setPipOverlay((p) => !p)}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-border bg-paper-cream px-2.5 text-[11px] font-semibold text-foreground/85 cursor-pointer"
            >
              {pipOverlay ? (
                <LayoutPanelLeft className="h-3.5 w-3.5 text-amber-gold" />
              ) : (
                <PictureInPicture2 className="h-3.5 w-3.5 text-amber-gold" />
              )}
              {pipOverlay
                ? lang === "id"
                  ? "Samping"
                  : "Side-by-Side"
                : "Top Strip"}
            </button>
          )}

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className={cn(
              "inline-flex min-h-[32px] items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer",
              isFullscreen
                ? "border-amber-gold/70 bg-amber-gold/20 text-amber-300"
                : "border-amber-gold/45 bg-amber-gold/15 text-foreground hover:bg-amber-gold/25"
            )}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5 text-amber-gold" />
            )}
            {isFullscreen
              ? lang === "id"
                ? "Keluar"
                : "Exit Full"
              : lang === "id"
              ? "Layar Penuh"
              : "Fullscreen"}
          </button>

          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
              partnerOnline
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : isFullscreen
                ? "bg-white/10 text-white/75"
                : "bg-muted text-muted-foreground"
            )}
          >
            <Wifi className="h-3 w-3" />
            {partnerOnline
              ? dict.watchParty.bothOnline
              : dict.watchParty.waitingPartner.replace("{name}", partnerName)}
          </span>
        </div>
      </div>

      {/* Movie + Live Video Call Simultaneous Container */}
      <div
        className={cn(
          "grid gap-3",
          isFullscreen
            ? "min-h-0 flex-1 grid-cols-1"
            : !pipOverlay && "lg:grid-cols-[minmax(0,1fr)_300px]"
        )}
      >
        <div className={cn("flex flex-col gap-3", isFullscreen && "min-h-0 flex-1")}>
          {/* Source Input Bar */}
          {mode === "youtube" && !isFullscreen && (
            <form onSubmit={handleLoadYt} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={ytInput}
                onChange={(e) => setYtInput(e.target.value)}
                placeholder={dict.watchParty.ytPlaceholder}
                className="min-h-[42px] flex-1 rounded-xl border border-border bg-card px-3.5 text-base text-foreground focus:border-amber-gold focus:outline-none sm:text-sm"
              />
              <Button
                type="submit"
                className="min-h-[42px] rounded-xl bg-espresso text-ivory hover:bg-espresso/90"
              >
                {dict.watchParty.ytLoadBtn}
              </Button>
            </form>
          )}

          {mode === "local" && !isFullscreen && (
            <div className="space-y-1.5 rounded-2xl border border-border bg-card/85 p-3">
              <input
                ref={localInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={handlePickLocalFile}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => localInputRef.current?.click()}
                  className="rounded-full bg-espresso text-ivory hover:bg-espresso/90"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {dict.watchParty.localPickBtn}
                </Button>
                {localFileName && (
                  <span className="truncate text-xs text-muted-foreground">
                    {localFileName}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {dict.watchParty.localHint}
              </p>
            </div>
          )}

          {/* Always-visible Video Call Strip RIGHT ABOVE MOVIE in Top Strip mode */}
          {pipOverlay && !isFullscreen && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-amber-gold/35 bg-card/95 p-2.5">
              <div className="flex items-center gap-2">
                <div className="relative flex h-16 w-24 items-center justify-center overflow-hidden rounded-xl border border-amber-gold/50 bg-[#1c1614] sm:h-20 sm:w-28">
                  <video
                    ref={remoteCamRef}
                    autoPlay
                    playsInline
                    className="h-full w-full object-cover"
                  />
                  {callStatus !== "connected" && (
                    <span className="absolute px-1 text-center text-[10px] font-medium text-[#faf6f0]/80">
                      {partnerName}
                    </span>
                  )}
                </div>
                <div className="relative flex h-16 w-24 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-[#231b17] sm:h-20 sm:w-28">
                  <video
                    ref={localCamRef}
                    autoPlay
                    muted
                    playsInline
                    className={cn(
                      "h-full w-full -scale-x-100 object-cover",
                      !camOn && "opacity-0"
                    )}
                  />
                  {(!inCall || !camOn) && (
                    <span className="absolute text-[10px] font-medium text-[#faf6f0]/75">
                      {inCall ? dict.watchParty.camOff : "You"}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-end gap-1">
                {callControls}
                <span className="text-[10px] text-muted-foreground">
                  {callStatus === "connected"
                    ? dict.watchParty.callConnected
                    : callStatus === "connecting"
                    ? dict.watchParty.callConnecting
                    : dict.watchParty.headphonesTip}
                </span>
              </div>
            </div>
          )}

          {/* Synchronized Movie Viewport (with floating PiP cameras in Fullscreen!) */}
          <div
            className={cn(
              "relative overflow-hidden rounded-3xl border border-amber-gold/35 bg-[#120e0c] shadow-paper",
              isFullscreen ? "min-h-0 flex-1" : "aspect-video w-full"
            )}
          >
            {mode === "youtube" && (
              <div className="h-full w-full">
                {ytVideoId ? (
                  <div ref={ytContainerRef} className="h-full w-full" />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center text-[#faf6f0]">
                    <span className="text-4xl">🍿</span>
                    <p className="font-serif text-lg font-semibold sm:text-xl">
                      {lang === "id"
                        ? "Tempel link YouTube di atas untuk mulai nonton bareng"
                        : "Paste any YouTube link above to start watching together"}
                    </p>
                    <p className="max-w-sm text-xs text-[#faf6f0]/70">
                      {lang === "id"
                        ? "Nyalakan Video Call & tekan Layar Penuh biar berasa bioskop berdua!"
                        : "Join Call & tap Fullscreen for a true private cinema date together!"}
                    </p>
                  </div>
                )}
              </div>
            )}

            {mode === "local" && (
              <div className="flex h-full w-full items-center justify-center bg-black">
                {localUrl ? (
                  <video
                    ref={localVideoRef}
                    src={localUrl}
                    controls
                    playsInline
                    onPlay={(e) => {
                      if (!ignoreNextLocalEvent.current) {
                        broadcast("local-state", {
                          action: "play",
                          time: e.currentTarget.currentTime,
                        });
                      }
                    }}
                    onPause={(e) => {
                      if (!ignoreNextLocalEvent.current) {
                        broadcast("local-state", {
                          action: "pause",
                          time: e.currentTarget.currentTime,
                        });
                      }
                    }}
                    onSeeked={(e) => {
                      if (!ignoreNextLocalEvent.current) {
                        broadcast("local-state", {
                          action: e.currentTarget.paused ? "pause" : "play",
                          time: e.currentTarget.currentTime,
                        });
                      }
                    }}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <p className="px-4 text-center text-sm text-white/75">
                    {dict.watchParty.localEmpty}
                  </p>
                )}
              </div>
            )}

            {mode === "timer" && (
              <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#2b221d] via-[#1a1411] to-[#2b221d] px-6 text-center text-[#faf6f0]">
                <p className="max-w-md text-xs text-[#faf6f0]/80">
                  {dict.watchParty.timerHint}
                </p>
                <div className="font-mono text-5xl font-bold tracking-wider text-amber-gold sm:text-6xl">
                  {countdown !== null ? countdown : formatClock(timerSec)}
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {!timerRunning && countdown === null ? (
                    <Button
                      type="button"
                      onClick={() => {
                        startSyncedCountdown();
                        broadcast("timer-cmd", { cmd: "start" });
                      }}
                      className="rounded-full bg-amber-gold text-[#1d1613] hover:bg-amber-gold/90"
                    >
                      <Play className="h-4 w-4" />
                      {dict.watchParty.timerStart}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        broadcast("timer-cmd", { cmd: "pause", sec: timerSec });
                      }}
                      className="rounded-full bg-[#faf6f0] text-[#1d1613] hover:bg-white"
                    >
                      <Pause className="h-4 w-4" />
                      {dict.watchParty.timerPause}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setTimerRunning(false);
                      setCountdown(null);
                      setTimerSec(0);
                      broadcast("timer-cmd", { cmd: "reset" });
                    }}
                    className="rounded-full border-white/35 bg-transparent text-[#faf6f0] hover:bg-white/10"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {dict.watchParty.timerReset}
                  </Button>
                </div>
              </div>
            )}

            {/* Floating Live Video Call PiP Overlay INSIDE Fullscreen Cinema */}
            {isFullscreen && (
              <div className="absolute right-3 top-3 z-20 flex flex-col items-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setHidePipCams((h) => !h)}
                  className="rounded-full border border-white/20 bg-black/60 px-2.5 py-1 text-[10px] font-semibold text-white/90 backdrop-blur-md cursor-pointer"
                >
                  {hidePipCams ? "Show Cams 📹" : "Hide Cams"}
                </button>
                {!hidePipCams && (
                  <div className="flex flex-col gap-1.5 sm:flex-row">
                    <div className="relative flex h-24 w-32 items-center justify-center overflow-hidden rounded-2xl border border-amber-gold/60 bg-[#1c1614]/90 shadow-xl backdrop-blur-md sm:h-28 sm:w-36">
                      <video
                        ref={remoteCamRef}
                        autoPlay
                        playsInline
                        className="h-full w-full object-cover"
                      />
                      {callStatus !== "connected" && (
                        <span className="absolute text-[10px] font-medium text-[#faf6f0]/80">
                          {partnerName}
                        </span>
                      )}
                    </div>
                    <div className="relative flex h-20 w-28 items-center justify-center overflow-hidden rounded-2xl border border-white/25 bg-[#231b17]/90 shadow-xl backdrop-blur-md sm:h-28 sm:w-32">
                      <video
                        ref={localCamRef}
                        autoPlay
                        muted
                        playsInline
                        className={cn(
                          "h-full w-full -scale-x-100 object-cover",
                          !camOn && "opacity-0"
                        )}
                      />
                      {(!inCall || !camOn) && (
                        <span className="absolute text-[10px] font-medium text-[#faf6f0]/75">
                          {inCall ? dict.watchParty.camOff : "You"}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Floating Reactions Overlay */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <AnimatePresence>
                {reactions.map((r) => (
                  <motion.span
                    key={r.id}
                    initial={{ opacity: 0, y: 0, scale: 0.7 }}
                    animate={{ opacity: [0, 1, 1, 0], y: -220, scale: 1.35 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 2.1, ease: "easeOut" }}
                    style={{ left: `${r.left}%`, bottom: "12px" }}
                    className="absolute text-3xl drop-shadow-md"
                  >
                    {r.emoji}
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>
          </div>

          {/* Reactions + Call Controls (in Fullscreen) + Sync Now */}
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2",
              isFullscreen
                ? "shrink-0 border-white/15 bg-black/60 text-white backdrop-blur-md"
                : "border-border bg-card/90"
            )}
          >
            <div className="flex flex-wrap gap-1.5">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => sendReaction(em)}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full border text-lg transition-transform hover:scale-110 active:scale-95 cursor-pointer",
                    isFullscreen
                      ? "border-white/20 bg-white/10"
                      : "border-border bg-paper-cream"
                  )}
                >
                  {em}
                </button>
              ))}
            </div>

            {isFullscreen && callControls}

            {mode !== "timer" && (
              <Button
                type="button"
                variant="soft"
                size="sm"
                onClick={handleSyncNow}
                disabled={mode === "youtube" && !ytReady}
                className="rounded-full text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {dict.watchParty.syncNow}
              </Button>
            )}
          </div>
        </div>

        {/* Side-by-Side Mode: Dark Cinema Video Call Panel */}
        {!pipOverlay && !isFullscreen && (
          <aside className="flex flex-col gap-3 rounded-3xl border border-border bg-card/95 p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="font-serif text-base font-bold text-foreground">
                {dict.watchParty.callTitle}
              </p>
              <span className="text-[10.5px] font-semibold text-amber-gold">
                {callStatus === "connected"
                  ? dict.watchParty.callConnected
                  : callStatus === "connecting"
                  ? dict.watchParty.callConnecting
                  : ""}
              </span>
            </div>

            <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border border-amber-gold/35 bg-[#1c1614]">
              <video
                ref={remoteCamRef}
                autoPlay
                playsInline
                className="h-full w-full object-cover"
              />
              {callStatus !== "connected" && (
                <p className="absolute px-3 text-center text-xs font-medium text-[#faf6f0]/80">
                  {inCall
                    ? dict.watchParty.waitingPartner.replace("{name}", partnerName)
                    : partnerName}
                </p>
              )}
            </div>

            <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#231b17]">
              <video
                ref={localCamRef}
                autoPlay
                muted
                playsInline
                className={cn(
                  "h-full w-full -scale-x-100 object-cover",
                  !camOn && "opacity-0"
                )}
              />
              {!inCall && (
                <p className="absolute text-xs font-medium text-[#faf6f0]/75">You</p>
              )}
              {inCall && !camOn && (
                <p className="absolute text-xs font-medium text-[#faf6f0]/75">
                  {dict.watchParty.camOff}
                </p>
              )}
            </div>

            {callControls}

            <p className="flex items-start gap-1.5 rounded-xl bg-paper-cream/75 px-3 py-2 text-[10.5px] leading-relaxed text-muted-foreground">
              <Headphones className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-gold" />
              <span>{dict.watchParty.headphonesTip}</span>
            </p>
          </aside>
        )}
      </div>
    </div>
  );
}
