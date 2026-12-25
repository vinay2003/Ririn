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
  Eye,
  EyeOff,
  Headphones,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  MonitorOff,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Phone,
  PhoneOff,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Send,
  Smile,
  SwitchCamera,
  Timer,
  Tv,
  Upload,
  Video,
  VideoOff,
  Wifi,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { loadAvPrefs } from "@/lib/av-prefs";
import { decodeStickerMessage, encodeStickerMessage } from "@/lib/emojis";
import { useStickers } from "@/components/sticker-context";
import { useCoupleProfile } from "@/components/avatar-context";
import { EmojiStickerPicker } from "@/components/stickers/emoji-sticker-picker";
import type { SignedCustomSticker } from "@/lib/types";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PartyMode = "screen" | "youtube" | "local" | "timer";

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

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};
const REACTION_EMOJIS = ["💛", "🥰", "😂", "😭", "🥹", "🍿", "❤️", "🔥"] as const;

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
  const { stickers } = useStickers();
  const coupleProfile = useCoupleProfile();
  const watchPartyChannel = `${coupleProfile.channelPrefix}-watch-party-room`;
  const stickersRef = useRef<SignedCustomSticker[]>(stickers);
  useEffect(() => {
    stickersRef.current = stickers;
  }, [stickers]);
  const partnerKey: "vinay" | "ririn" =
    currentPerson === "vinay" ? "ririn" : "vinay";
  const partnerName =
    partnerKey === "ririn" ? coupleProfile.wifeName : coupleProfile.husbandName;

  const [mode, setMode] = useState<PartyMode>("screen");
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [fsSourceOpen, setFsSourceOpen] = useState(false);
  const [vvStyle, setVvStyle] = useState<React.CSSProperties | undefined>(undefined);
  const [isLandscapeLocked, setIsLandscapeLocked] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [canShareScreen, setCanShareScreen] = useState(true);
  const [showSideStrip, setShowSideStrip] = useState(true);
  const [dockPickerOpen, setDockPickerOpen] = useState(false);
  const [chatPickerOpen, setChatPickerOpen] = useState(false);
  const theatreRef = useRef<HTMLDivElement>(null);

  // YouTube state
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

  // Floating reactions (emojis + custom sticker PNGs!)
  const [reactions, setReactions] = useState<
    Array<{ id: number; emoji: string; imageUrl?: string; left: number }>
  >([]);

  // Live In-Call Text Chat (Google Meet style — visible right away, toggleable anytime!)
  const [chatOpen, setChatOpen] = useState(true);
  const [chatInput, setChatInput] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [messages, setMessages] = useState<
    Array<{ id: string; from: "vinay" | "ririn"; text: string; time: string }>
  >([]);
  const chatOpenRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef(0);

  useEffect(() => {
    chatOpenRef.current = chatOpen;
    if (chatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatOpen, messages.length]);

  // WebRTC call + Screen Share state
  const [inCall, setInCall] = useState(false);
  const [callStatus, setCallStatus] = useState<
    "idle" | "connecting" | "connected"
  >("idle");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [remoteScreenOwner, setRemoteScreenOwner] = useState<string | null>(null);

  const localCamRef = useRef<HTMLVideoElement>(null);
  const remoteCamRef = useRef<HTMLVideoElement>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);

  const localStreamRef = useRef<MediaStream | null>(null);
  const localScreenStreamRef = useRef<MediaStream | null>(null);
  const remoteCamStreamRef = useRef<MediaStream | null>(null);
  const remoteScreenStreamRef = useRef<MediaStream | null>(null);
  const remoteScreenStreamIdRef = useRef<string | null>(null);
  const screenSendersRef = useRef<RTCRtpSender[]>([]);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const channelRef = useRef<ReturnType<
    ReturnType<typeof createBrowserClient>["channel"]
  > | null>(null);
  const inCallRef = useRef(false);

  useEffect(() => {
    inCallRef.current = inCall;
  }, [inCall]);

  const attachAllMedia = useCallback(() => {
    if (localCamRef.current && localStreamRef.current) {
      localCamRef.current.srcObject = localStreamRef.current;
      void localCamRef.current.play().catch(() => {});
    }
    if (remoteCamRef.current && remoteCamStreamRef.current) {
      remoteCamRef.current.srcObject = remoteCamStreamRef.current;
      void remoteCamRef.current.play().catch(() => {});
    }
    if (screenVideoRef.current) {
      const target =
        localScreenStreamRef.current ?? remoteScreenStreamRef.current ?? null;
      if (screenVideoRef.current.srcObject !== target) {
        screenVideoRef.current.srcObject = target;
      }
      if (target) {
        void screenVideoRef.current.play().catch(() => {});
      }
    }
  }, []);

  const spawnReaction = useCallback((emoji: string, imageUrl?: string) => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;
    const id = Date.now() + Math.floor(Math.random() * 1000);
    const left = 12 + Math.floor(Math.random() * 72);
    setReactions((prev) => [...prev.slice(-12), { id, emoji, imageUrl, left }]);
    window.setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2300);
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

  const negotiateOffer = useCallback(
    async (pc?: RTCPeerConnection | null) => {
      const target = pc ?? pcRef.current;
      if (!target) return;
      if (localScreenStreamRef.current) {
        broadcast("screen-meta", {
          streamId: localScreenStreamRef.current.id,
        });
      }
      const offer = await target.createOffer();
      await target.setLocalDescription(offer);
      broadcast("webrtc-offer", { sdp: offer });
    },
    [broadcast]
  );

  const stopScreenShare = useCallback(() => {
    if (localScreenStreamRef.current) {
      localScreenStreamRef.current.getTracks().forEach((t) => t.stop());
      localScreenStreamRef.current = null;
    }
    const pc = pcRef.current;
    if (pc) {
      for (const sender of screenSendersRef.current) {
        try {
          pc.removeTrack(sender);
        } catch {
          // ignore
        }
      }
    }
    screenSendersRef.current = [];
    setIsSharingScreen(false);
    broadcast("screen-stop", {});
    attachAllMedia();
    if (pc && inCallRef.current) {
      void negotiateOffer(pc);
    }
  }, [attachAllMedia, broadcast, negotiateOffer]);

  const cleanupCall = useCallback(() => {
    if (localScreenStreamRef.current) {
      localScreenStreamRef.current.getTracks().forEach((t) => t.stop());
      localScreenStreamRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    screenSendersRef.current = [];
    remoteCamStreamRef.current = null;
    remoteScreenStreamRef.current = null;
    remoteScreenStreamIdRef.current = null;
    pendingIceRef.current = [];
    if (localCamRef.current) localCamRef.current.srcObject = null;
    if (remoteCamRef.current) remoteCamRef.current.srcObject = null;
    if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
    setIsSharingScreen(false);
    setRemoteScreenOwner(null);
    setInCall(false);
    setCallStatus("idle");
  }, []);

  const createPeerConnection = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
    }
    screenSendersRef.current = [];
    const pc = new RTCPeerConnection(RTC_CONFIG);

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
    }

    if (localScreenStreamRef.current) {
      for (const track of localScreenStreamRef.current.getTracks()) {
        const sender = pc.addTrack(track, localScreenStreamRef.current);
        screenSendersRef.current.push(sender);
      }
    }

    pc.ontrack = (ev) => {
      const [stream] = ev.streams;
      if (!stream) return;

      const isKnownScreen =
        remoteScreenStreamIdRef.current &&
        stream.id === remoteScreenStreamIdRef.current;

      if (isKnownScreen) {
        remoteScreenStreamRef.current = stream;
        setMode("screen");
      } else if (!remoteCamStreamRef.current) {
        remoteCamStreamRef.current = stream;
        setCallStatus("connected");
      } else if (remoteCamStreamRef.current.id !== stream.id) {
        remoteScreenStreamRef.current = stream;
        setRemoteScreenOwner(partnerName);
        setMode("screen");
      }

      attachAllMedia();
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
  }, [attachAllMedia, broadcast, partnerName]);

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
    await negotiateOffer(pc);
  }, [createPeerConnection, negotiateOffer]);

  const joinCall = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      toast.error(dict.watchParty.callError);
      return false;
    }
    const prefs = loadAvPrefs();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: prefs.camId
          ? {
              deviceId: { exact: prefs.camId },
              width: { ideal: 480 },
              height: { ideal: 360 },
            }
          : {
              width: { ideal: 480 },
              height: { ideal: 360 },
              facingMode: "user",
            },
        audio: prefs.micId
          ? {
              deviceId: { exact: prefs.micId },
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            }
          : {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
      });
    } catch {
      try {
        // Fallback to default devices if saved ID is disconnected
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: "user" },
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
      } catch {
        toast.error(dict.watchParty.callError);
        return false;
      }
    }

    localStreamRef.current = stream;
    setInCall(true);
    inCallRef.current = true;
    setMicOn(true);
    setCamOn(true);
    setCallStatus("connecting");
    attachAllMedia();
    broadcast("call-ready", {});
    if (currentPerson === "vinay") {
      void sendOffer();
    }
    return true;
  }, [attachAllMedia, broadcast, currentPerson, dict.watchParty.callError, sendOffer]);

  const startScreenShare = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getDisplayMedia
    ) {
      toast.error(dict.watchParty.screenUnsupported);
      return;
    }

    // Auto-join call first (Google Meet style!) if not already in call
    if (!inCallRef.current) {
      const joined = await joinCall();
      if (!joined) return;
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 30 } },
        audio: true,
      });

      if (localScreenStreamRef.current) {
        stopScreenShare();
      }

      localScreenStreamRef.current = screenStream;
      setMode("screen");
      setIsSharingScreen(true);
      broadcast("screen-meta", { streamId: screenStream.id });

      const pc = pcRef.current ?? createPeerConnection();
      screenSendersRef.current = [];
      for (const track of screenStream.getTracks()) {
        const sender = pc.addTrack(track, screenStream);
        screenSendersRef.current.push(sender);
      }

      // Stop cleanly when user presses browser's native "Stop sharing" button
      const videoTrack = screenStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          stopScreenShare();
          void negotiateOffer();
        };
      }

      attachAllMedia();
      await negotiateOffer(pc);
    } catch {
      // User cancelled picker — stay quiet
    }
  }, [
    attachAllMedia,
    broadcast,
    createPeerConnection,
    dict.watchParty.screenUnsupported,
    joinCall,
    negotiateOffer,
    stopScreenShare,
  ]);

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

  const flipCamera = async () => {
    if (!localStreamRef.current || !navigator.mediaDevices?.getUserMedia) return;
    const nextFacing = facing === "user" ? "environment" : "user";
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: nextFacing,
          width: { ideal: 480 },
          height: { ideal: 360 },
        },
        audio: false,
      });
      const newTrack = nextStream.getVideoTracks()[0];
      if (!newTrack) return;
      const oldTrack = localStreamRef.current.getVideoTracks()[0];
      if (oldTrack) {
        localStreamRef.current.removeTrack(oldTrack);
        oldTrack.stop();
      }
      localStreamRef.current.addTrack(newTrack);
      const sender = pcRef.current
        ?.getSenders()
        .find((s) => s.track?.kind === "video");
      if (sender) await sender.replaceTrack(newTrack);
      setFacing(nextFacing);
      setCamOn(true);
      attachAllMedia();
    } catch {
      toast.error(
        lang === "id"
          ? "Gagal membalik kamera di perangkat ini."
          : "Could not flip camera on this device."
      );
    }
  };

  const reconnectCall = useCallback(async () => {
    if (!inCallRef.current) {
      await joinCall();
      return;
    }
    setCallStatus("connecting");
    if (currentPerson === "vinay") {
      await sendOffer();
    } else {
      broadcast("call-ready", {});
    }
    toast.success(lang === "id" ? "Menyambungkan ulang..." : "Reconnecting call...");
  }, [broadcast, currentPerson, joinCall, lang, sendOffer]);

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
    const channel = supabase.channel(watchPartyChannel, {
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
        if (typeof payload?.stickerId === "string") {
          const found = stickersRef.current.find((s) => s.id === payload.stickerId);
          if (found?.signedUrl) {
            spawnReaction(found.emoji_char || "💛", found.signedUrl);
            return;
          }
        }
        if (typeof payload?.emoji === "string") spawnReaction(payload.emoji);
      })
      .on("broadcast", { event: "chat" }, ({ payload }) => {
        const text = typeof payload?.text === "string" ? payload.text.trim() : "";
        if (!text) return;
        const from: "vinay" | "ririn" =
          payload?.by === "ririn" ? "ririn" : "vinay";
        const time =
          typeof payload?.time === "string"
            ? payload.time
            : new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        setMessages((prev) => [
          ...prev.slice(-149),
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            from,
            text,
            time,
          },
        ]);
        setPartnerTyping(false);
        if (!chatOpenRef.current) {
          setUnreadCount((c) => c + 1);
          toast(
            `${
              from === "ririn"
                ? coupleProfile.wifeName
                : coupleProfile.husbandName
            }: ${text.slice(0, 60)}`
          );
        }
      })
      .on("broadcast", { event: "typing" }, () => {
        setPartnerTyping(true);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
          setPartnerTyping(false);
        }, 2400);
      })
      .on("broadcast", { event: "mode" }, ({ payload }) => {
        if (
          payload?.mode === "screen" ||
          payload?.mode === "youtube" ||
          payload?.mode === "local" ||
          payload?.mode === "timer"
        ) {
          setMode(payload.mode);
        }
      })
      .on("broadcast", { event: "screen-meta" }, ({ payload }) => {
        if (typeof payload?.streamId === "string") {
          remoteScreenStreamIdRef.current = payload.streamId;
          setRemoteScreenOwner(partnerName);
          setMode("screen");
        }
      })
      .on("broadcast", { event: "screen-stop" }, () => {
        remoteScreenStreamRef.current = null;
        remoteScreenStreamIdRef.current = null;
        setRemoteScreenOwner(null);
        if (screenVideoRef.current && !localScreenStreamRef.current) {
          screenVideoRef.current.srcObject = null;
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
        } else if (localScreenStreamRef.current && inCallRef.current) {
          // If Ririn is already sharing screen when Vinay joins, announce streamId
          broadcast("screen-meta", {
            streamId: localScreenStreamRef.current.id,
          });
        }
      })
      .on("broadcast", { event: "webrtc-offer" }, async ({ payload }) => {
        if (!inCallRef.current || !payload?.sdp) return;
        const pc = pcRef.current ?? createPeerConnection();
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
        remoteCamStreamRef.current = null;
        remoteScreenStreamRef.current = null;
        remoteScreenStreamIdRef.current = null;
        setRemoteScreenOwner(null);
        attachAllMedia();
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
    attachAllMedia,
    broadcast,
    cleanupCall,
    coupleProfile.husbandName,
    coupleProfile.wifeName,
    createPeerConnection,
    currentPerson,
    dict.watchParty.partnerSyncedToast,
    flushIceQueue,
    partnerName,
    watchPartyChannel,
    sendOffer,
    spawnReaction,
    startSyncedCountdown,
  ]);

  // Re-attach media whenever mode/fullscreen/strip toggles
  useEffect(() => {
    attachAllMedia();
  }, [attachAllMedia, inCall, callStatus, isFullscreen, showSideStrip, mode, isSharingScreen, remoteScreenOwner]);

  // Mount YouTube IFrame API cleanly inside a fresh inner div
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
      container.replaceChildren();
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

  useEffect(() => {
    return () => {
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [localUrl]);

  // Track viewport size & screen-share capability cleanly for mobile cinema UX
  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncViewport = () => {
      setIsCompactViewport(window.innerWidth < 1024);
      setCanShareScreen(Boolean(navigator.mediaDevices?.getDisplayMedia));
    };
    const rafId = window.requestAnimationFrame(syncViewport);
    window.addEventListener("resize", syncViewport);
    window.addEventListener("orientationchange", syncViewport);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", syncViewport);
      window.removeEventListener("orientationchange", syncViewport);
    };
  }, []);

  // Bypass AppShell mobile chrome & parent z-index/overflow traps while fullscreen!
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (isFullscreen) {
      document.body.dataset.watchFs = "1";
    } else {
      delete document.body.dataset.watchFs;
    }
    return () => {
      delete document.body.dataset.watchFs;
    };
  }, [isFullscreen]);

  // Keep fullscreen sized to actual visualViewport on mobile (handles iOS URL bar + keyboard!)
  useEffect(() => {
    if (!isFullscreen || typeof window === "undefined") return;
    const vv = window.visualViewport;
    if (!vv) return;
    const syncVv = () => {
      setVvStyle({
        top: `${vv.offsetTop}px`,
        left: `${vv.offsetLeft}px`,
        height: `${vv.height}px`,
        width: `${vv.width}px`,
      });
    };
    const rafId = window.requestAnimationFrame(syncVv);
    vv.addEventListener("resize", syncVv);
    vv.addEventListener("scroll", syncVv);
    window.addEventListener("resize", syncVv);
    window.addEventListener("orientationchange", syncVv);
    return () => {
      window.cancelAnimationFrame(rafId);
      vv.removeEventListener("resize", syncVv);
      vv.removeEventListener("scroll", syncVv);
      window.removeEventListener("resize", syncVv);
      window.removeEventListener("orientationchange", syncVv);
    };
  }, [isFullscreen]);

  // Native Fullscreen listener + Escape key exit
  useEffect(() => {
    const onFsChange = () => {
      const fsEl =
        document.fullscreenElement ||
        (document as Document & { webkitFullscreenElement?: Element | null })
          .webkitFullscreenElement;
      if (!fsEl) {
        setIsFullscreen(false);
        setIsLandscapeLocked(false);
        setHudHidden(false);
        setFsSourceOpen(false);
        setVvStyle(undefined);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullscreen(false);
        setHudHidden(false);
        setFsSourceOpen(false);
        setVvStyle(undefined);
        setDockPickerOpen(false);
        setChatPickerOpen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const toggleLandscapeLock = useCallback(async () => {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (mode: string) => Promise<void>; unlock?: () => void })
      | undefined;
    if (!orientation?.lock) {
      toast.info(
        lang === "id"
          ? "Putar HP kamu ke samping untuk layar lebih lebar ya 📱"
          : "Rotate your phone sideways for full landscape cinema 📱"
      );
      return;
    }
    try {
      if (!isLandscapeLocked) {
        await orientation.lock("landscape");
        setIsLandscapeLocked(true);
      } else {
        orientation.unlock?.();
        setIsLandscapeLocked(false);
      }
    } catch {
      toast.info(
        lang === "id"
          ? "Putar HP kamu ke samping (auto-rotate) untuk mode landscape 📱"
          : "Turn on auto-rotate & tilt your phone sideways 📱"
      );
    }
  }, [isLandscapeLocked, lang]);

  const enterNativeVideoFs = useCallback(() => {
    const vid = (
      mode === "local" ? localVideoRef.current : screenVideoRef.current
    ) as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!vid) return;
    try {
      if (vid.webkitEnterFullscreen) {
        vid.webkitEnterFullscreen();
      } else if (vid.requestFullscreen) {
        void vid.requestFullscreen();
      }
    } catch {
      // fallback already handled by CSS cinema fullscreen
    }
  }, [mode]);

  const toggleFullscreen = useCallback(async () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    setDockPickerOpen(false);
    setChatPickerOpen(false);
    if (!next) {
      setHudHidden(false);
      setFsSourceOpen(false);
      setVvStyle(undefined);
    } else if (window.innerWidth < 1024) {
      // On phones, start fullscreen with chat collapsed so the movie gets 100% of the screen!
      setChatOpen(false);
    }
    const el = theatreRef.current as
      | (HTMLDivElement & {
          requestFullscreen?: (opts?: FullscreenOptions) => Promise<void>;
          webkitRequestFullscreen?: () => Promise<void>;
        })
      | null;
    try {
      if (next && el) {
        // Avoid calling element.requestFullscreen on iOS where it breaks nested controls
        const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);
        if (!isIos && el.requestFullscreen) {
          await el.requestFullscreen({ navigationUI: "hide" });
        } else if (!isIos && el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        }
      } else if (!next) {
        const fsEl =
          document.fullscreenElement ||
          (document as Document & { webkitFullscreenElement?: Element | null })
            .webkitFullscreenElement;
        if (fsEl && document.exitFullscreen) {
          await document.exitFullscreen();
        }
        const orientation = window.screen?.orientation as
          | (ScreenOrientation & { unlock?: () => void })
          | undefined;
        orientation?.unlock?.();
        setIsLandscapeLocked(false);
      }
    } catch {
      // iOS Safari & webviews smoothly use full-viewport fixed inset-0 cinema mode!
    }
  }, [isFullscreen]);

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

  const sendStickerReaction = (sticker: SignedCustomSticker) => {
    if (sticker.kind === "sticker" && sticker.signedUrl) {
      spawnReaction(sticker.emoji_char || "💛", sticker.signedUrl);
      broadcast("reaction", {
        emoji: sticker.emoji_char || "💛",
        stickerId: sticker.id,
      });
    } else if (sticker.emoji_char) {
      sendReaction(sticker.emoji_char);
    }
  };

  const sendChatSticker = (sticker: SignedCustomSticker) => {
    if (sticker.kind === "sticker" && sticker.signedUrl) {
      sendChatMessage(encodeStickerMessage(sticker.id));
      sendStickerReaction(sticker);
    } else if (sticker.emoji_char) {
      sendChatMessage(sticker.emoji_char);
    }
    setChatPickerOpen(false);
  };

  const sendChatMessage = (rawText?: string) => {
    const text = (rawText ?? chatInput).trim();
    if (!text) return;
    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    setMessages((prev) => [
      ...prev.slice(-149),
      {
        id: `${Date.now()}-me`,
        from: currentPerson,
        text,
        time,
      },
    ]);
    broadcast("chat", { text, time });
    if (rawText === undefined) setChatInput("");
  };

  const handleChatTyping = (val: string) => {
    setChatInput(val);
    const now = Date.now();
    if (val.trim() && now - lastTypingEmitRef.current > 1500) {
      lastTypingEmitRef.current = now;
      broadcast("typing", {});
    }
  };

  const toggleChat = () => {
    setChatOpen((open) => {
      const next = !open;
      if (next) setUnreadCount(0);
      return next;
    });
  };

  const hasActiveScreen = isSharingScreen || Boolean(remoteScreenOwner);
  const myName =
    currentPerson === "ririn"
      ? coupleProfile.wifeName
      : coupleProfile.husbandName;
  const isMobileFs = isFullscreen && isCompactViewport;

  return (
    <div
      ref={theatreRef}
      style={isFullscreen ? vvStyle : undefined}
      className={cn(
        "flex flex-col",
        isFullscreen
          ? "fixed inset-0 z-[120] h-[100dvh] w-[100dvw] gap-1.5 bg-[#0e0a09] pt-safe pb-safe px-safe text-[#faf6f0] overflow-hidden"
          : "w-full gap-2.5 min-h-[calc(100dvh-145px)]"
      )}
    >
      {/* ── Top Bar: Modes + Status (auto-hideable in fullscreen!) ───────── */}
      {!(isFullscreen && hudHidden) && (
      <div
        className={cn(
          "flex shrink-0 items-center justify-between gap-2 rounded-2xl border px-2.5 py-1.5 sm:px-3 sm:py-2",
          isFullscreen
            ? "border-white/10 bg-[#1a1412]/90 text-white backdrop-blur-md"
            : "flex-wrap border-border bg-card/95"
        )}
      >
        <div className="no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto">
          {(
            [
              { key: "screen", label: dict.watchParty.modeScreen, icon: MonitorUp },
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
                "inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer sm:min-h-[34px] sm:px-3 sm:text-xs",
                mode === key
                  ? isFullscreen
                    ? "border-amber-gold bg-amber-gold text-[#1b1410]"
                    : "border-ink-fixed bg-ink-fixed text-cream-fixed"
                  : isFullscreen
                  ? "border-white/15 bg-white/8 text-white/80 hover:bg-white/15"
                  : "border-border bg-paper-cream text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {hasActiveScreen && !isMobileFs && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-gold/25 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
              <MonitorUp className="h-3 w-3" />
              {dict.watchParty.screenSharingBadge.replace(
                "{name}",
                isSharingScreen ? dict.watchParty.youBadge : remoteScreenOwner ?? partnerName
              )}
            </span>
          )}

          {isFullscreen && (mode === "youtube" || mode === "local") && (
            <button
              type="button"
              onClick={() => setFsSourceOpen((o) => !o)}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              {mode === "youtube" ? <Tv className="h-3.5 w-3.5 text-amber-gold" /> : <Upload className="h-3.5 w-3.5 text-amber-gold" />}
              <span className="hidden sm:inline">{lang === "id" ? "Ganti" : "Source"}</span>
            </button>
          )}

          {isFullscreen && (
            <button
              type="button"
              onClick={() => void toggleLandscapeLock()}
              aria-label="Rotate landscape"
              title="Rotate landscape"
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer lg:hidden",
                isLandscapeLocked
                  ? "border-amber-gold bg-amber-gold text-[#1b1410]"
                  : "border-white/20 bg-white/10 text-white"
              )}
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          )}

          {isFullscreen && (
            <button
              type="button"
              onClick={() => setHudHidden(true)}
              aria-label="Hide controls"
              title="Hide controls"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowSideStrip((s) => !s)}
            className={cn(
              "inline-flex min-h-[32px] items-center gap-1 rounded-full border px-2 text-[11px] font-semibold cursor-pointer sm:px-2.5",
              isFullscreen
                ? "border-white/20 bg-white/10 text-white/90 hover:bg-white/20"
                : "border-border bg-paper-cream text-foreground/85"
            )}
          >
            {showSideStrip ? (
              <PanelRightClose className="h-3.5 w-3.5 text-amber-gold" />
            ) : (
              <PanelRightOpen className="h-3.5 w-3.5 text-amber-gold" />
            )}
            <span className="hidden sm:inline">
              {showSideStrip ? dict.watchParty.hideStrip : dict.watchParty.showStrip}
            </span>
          </button>

          {!isMobileFs && (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                partnerOnline
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : isFullscreen
                  ? "bg-white/10 text-white/70"
                  : "bg-muted text-muted-foreground"
              )}
            >
              <Wifi className="h-3 w-3" />
              {partnerOnline
                ? dict.watchParty.bothOnline
                : dict.watchParty.waitingPartner.replace("{name}", partnerName)}
            </span>
          )}

          {isFullscreen && (
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label="Exit fullscreen"
              className="inline-flex h-8 items-center gap-1 rounded-full bg-rose-600 px-2.5 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{lang === "id" ? "Keluar" : "Exit"}</span>
            </button>
          )}
        </div>
      </div>
      )}

      {/* Inline Source Picker (also toggleable inside Fullscreen via Source button!) */}
      {(!isFullscreen || fsSourceOpen) && mode === "youtube" && (
        <form
          onSubmit={(e) => {
            handleLoadYt(e);
            setFsSourceOpen(false);
          }}
          className="flex shrink-0 flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={ytInput}
            onChange={(e) => setYtInput(e.target.value)}
            placeholder={dict.watchParty.ytPlaceholder}
            className={cn(
              "min-h-[40px] flex-1 rounded-xl border px-3.5 text-base focus:border-amber-gold focus:outline-none sm:text-sm",
              isFullscreen
                ? "border-white/20 bg-[#1e1815] text-white placeholder:text-white/50"
                : "border-border bg-card text-foreground"
            )}
          />
          <Button
            type="submit"
            className={cn(
              "min-h-[40px] rounded-xl",
              isFullscreen
                ? "bg-amber-gold text-[#1b1410] hover:bg-amber-gold/90"
                : "bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
            )}
          >
            {dict.watchParty.ytLoadBtn}
          </Button>
        </form>
      )}

      {(!isFullscreen || fsSourceOpen) && mode === "local" && (
        <div
          className={cn(
            "flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5",
            isFullscreen
              ? "border-white/15 bg-[#1e1815] text-white"
              : "border-border bg-card/90"
          )}
        >
          <input
            ref={localInputRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              handlePickLocalFile(e);
              setFsSourceOpen(false);
            }}
          />
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => localInputRef.current?.click()}
              className="rounded-full bg-amber-gold text-[#1b1410] hover:bg-amber-gold/90"
            >
              <Upload className="h-3.5 w-3.5" />
              {dict.watchParty.localPickBtn}
            </Button>
            {localFileName && (
              <span className="max-w-[180px] truncate text-xs opacity-75">
                {localFileName}
              </span>
            )}
          </div>
          <p className="text-[11px] opacity-70">{dict.watchParty.localHint}</p>
        </div>
      )}

      {/* ── Google Meet Main Stage + Right Vertical Strip (Cams + Chat) ───── */}
      <div
        className={cn(
          "relative min-h-0 flex-1",
          isMobileFs
            ? "flex flex-col"
            : cn(
                "grid gap-3",
                showSideStrip || chatOpen
                  ? "grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]"
                  : "grid-cols-1"
              )
        )}
      >
        {/* Main Presentation / Movie Stage (double-click toggles Fullscreen!) */}
        <div
          onDoubleClick={() => void toggleFullscreen()}
          title={dict.watchParty.doubleClickFs}
          className={cn(
            "relative flex flex-1 items-center justify-center overflow-hidden bg-[#110d0b]",
            isMobileFs
              ? "min-h-0 h-full w-full rounded-2xl border border-white/10"
              : "min-h-[280px] rounded-3xl border border-white/10 shadow-paper sm:min-h-[420px]"
          )}
        >
          {/* Floating restore-controls pill when user hid HUD in fullscreen */}
          {isFullscreen && hudHidden && (
            <button
              type="button"
              onClick={() => setHudHidden(false)}
              className="absolute right-3 top-3 z-30 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/65 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-amber-gold" />
              {lang === "id" ? "Kontrol" : "Controls"}
            </button>
          )}

          {/* Native iOS video player fullscreen shortcut for Local MP4 / Active Screen Share */}
          {((mode === "local" && Boolean(localUrl)) ||
            (mode === "screen" && hasActiveScreen)) &&
            isFullscreen &&
            !hudHidden && (
              <button
                type="button"
                onClick={enterNativeVideoFs}
                title="Native player fullscreen"
                className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/65 px-2.5 py-1 text-[10.5px] font-semibold text-white backdrop-blur-md hover:bg-black/80 cursor-pointer lg:hidden"
              >
                <Maximize2 className="h-3 w-3 text-amber-gold" />
                {lang === "id" ? "Full Video" : "Native Full"}
              </button>
            )}

          {/* SCREEN SHARE MODE (Google Meet style!) */}
          {mode === "screen" && (
            <div className="relative flex h-full w-full items-center justify-center bg-[#110d0b]">
              <video
                ref={screenVideoRef}
                autoPlay
                playsInline
                muted={isSharingScreen}
                className={cn(
                  "h-full w-full object-contain",
                  !hasActiveScreen && "hidden"
                )}
              />
              {!hasActiveScreen && (
                <div className="flex max-w-md flex-col items-center gap-3 px-5 text-center text-[#faf6f0]">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-amber-gold/45 bg-amber-gold/15 sm:h-16 sm:w-16">
                    <MonitorUp className="h-7 w-7 text-amber-gold sm:h-8 sm:w-8" />
                  </div>
                  <p className="font-serif text-lg font-bold sm:text-xl">
                    {dict.watchParty.modeScreen}
                  </p>
                  <p className="text-xs leading-relaxed text-[#faf6f0]/75">
                    {canShareScreen
                      ? dict.watchParty.screenHint
                      : dict.watchParty.screenUnsupported}
                  </p>
                  {canShareScreen ? (
                    <Button
                      type="button"
                      onClick={() => void startScreenShare()}
                      className="mt-1 rounded-full bg-amber-gold px-6 font-semibold text-[#1b1410] hover:bg-amber-gold/90"
                    >
                      <MonitorUp className="h-4 w-4" />
                      {dict.watchParty.shareScreenBtn}
                    </Button>
                  ) : (
                    <div className="mt-1 flex flex-wrap justify-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setMode("youtube");
                          broadcast("mode", { mode: "youtube" });
                        }}
                        className="rounded-full bg-amber-gold text-[#1b1410] hover:bg-amber-gold/90"
                      >
                        <Tv className="h-3.5 w-3.5" />
                        YouTube
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setMode("local");
                          broadcast("mode", { mode: "local" });
                        }}
                        className="rounded-full border-white/30 bg-white/10 text-white hover:bg-white/20"
                      >
                        <Clapperboard className="h-3.5 w-3.5" />
                        {dict.watchParty.modeLocal}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setMode("timer");
                          broadcast("mode", { mode: "timer" });
                        }}
                        className="rounded-full border-white/30 bg-white/10 text-white hover:bg-white/20"
                      >
                        <Timer className="h-3.5 w-3.5" />
                        3-2-1
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* YOUTUBE MODE */}
          {mode === "youtube" && (
            <div className="h-full w-full">
              {ytVideoId ? (
                <div ref={ytContainerRef} className="h-full w-full" />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center text-[#faf6f0]">
                  <span className="text-4xl">🍿</span>
                  <p className="font-serif text-lg font-semibold">
                    {lang === "id"
                      ? "Tempel link YouTube di atas untuk mulai nonton bareng"
                      : "Paste any YouTube link above to watch together"}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* LOCAL FILE MODE */}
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

          {/* NETFLIX 3-2-1 TIMER MODE */}
          {mode === "timer" && (
            <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#2b221d] via-[#1a1411] to-[#2b221d] px-6 text-center text-[#faf6f0]">
              <p className="max-w-md text-xs text-[#faf6f0]/80">
                {dict.watchParty.timerHint}
              </p>
              <div className="font-mono text-6xl font-bold tracking-wider text-amber-gold sm:text-7xl">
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

          {/* Floating Reaction Hearts & Custom Stickers */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
            <AnimatePresence>
              {reactions.map((r) => (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 0, y: 0, scale: 0.65 }}
                  animate={{ opacity: [0, 1, 1, 0], y: -260, scale: r.imageUrl ? 1.15 : 1.45 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 2.2, ease: "easeOut" }}
                  style={{ left: `${r.left}%`, bottom: "16px" }}
                  className="absolute drop-shadow-lg"
                >
                  {r.imageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={r.imageUrl}
                      alt=""
                      className="h-20 w-20 object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
                    />
                  ) : (
                    <span className="text-3xl">{r.emoji}</span>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* Google Meet Right Column (desktop) / Floating PIP Cams + Chat Sheet (mobile fullscreen!) */}
        {(showSideStrip || chatOpen) && (
          <aside
            className={cn(
              isMobileFs
                ? "pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-2"
                : "flex min-h-0 flex-col gap-2.5"
            )}
          >
            {showSideStrip && (
              <div
                className={cn(
                  isMobileFs
                    ? "pointer-events-auto ml-auto flex items-start gap-1.5"
                    : cn(
                        "grid gap-2",
                        chatOpen
                          ? "grid-cols-2 shrink-0"
                          : "grid-cols-2 lg:flex lg:flex-1 lg:flex-col"
                      )
                )}
              >
                {/* Partner Tile */}
                <div
                  className={cn(
                    "relative flex items-center justify-center overflow-hidden rounded-2xl border border-amber-gold/55 bg-[#1e1714] shadow-xl",
                    isMobileFs
                      ? "h-[74px] w-[108px] rounded-xl"
                      : chatOpen
                      ? "aspect-video"
                      : "aspect-video lg:aspect-[4/3] lg:flex-1"
                  )}
                >
                  <video
                    ref={remoteCamRef}
                    autoPlay
                    playsInline
                    className="h-full w-full object-cover"
                  />
                  {callStatus !== "connected" && (
                    <div className="absolute flex flex-col items-center gap-1">
                      <span
                        className={cn(
                          "flex items-center justify-center rounded-full bg-amber-gold/20 font-serif font-bold text-amber-gold",
                          chatOpen || isMobileFs ? "h-8 w-8 text-sm" : "h-12 w-12 text-lg"
                        )}
                      >
                        {partnerName[0]}
                      </span>
                      {!chatOpen && !isMobileFs && (
                        <span className="text-[11px] font-medium text-[#faf6f0]/75">
                          {inCall ? dict.watchParty.callConnecting : partnerName}
                        </span>
                      )}
                    </div>
                  )}
                  <span className="absolute bottom-1 left-1 rounded-full bg-black/65 px-1.5 py-0.5 text-[9.5px] font-semibold text-white backdrop-blur-sm">
                    {partnerName}
                  </span>
                </div>

                {/* Local Self Tile */}
                <div
                  className={cn(
                    "relative flex items-center justify-center overflow-hidden rounded-2xl border border-white/25 bg-[#241c18] shadow-xl",
                    isMobileFs
                      ? "h-[74px] w-[74px] rounded-xl"
                      : chatOpen
                      ? "aspect-video"
                      : "aspect-video lg:aspect-[4/3] lg:flex-1"
                  )}
                >
                  <video
                    ref={localCamRef}
                    autoPlay
                    muted
                    playsInline
                    className={cn(
                      "h-full w-full object-cover",
                      facing === "user" && "-scale-x-100",
                      (!inCall || !camOn) && "opacity-0"
                    )}
                  />
                  {(!inCall || !camOn) && (
                    <div className="absolute flex flex-col items-center gap-1">
                      <span
                        className={cn(
                          "flex items-center justify-center rounded-full bg-white/12 font-serif font-bold text-[#faf6f0]",
                          chatOpen || isMobileFs ? "h-8 w-8 text-sm" : "h-12 w-12 text-lg"
                        )}
                      >
                        {myName[0]}
                      </span>
                      {!chatOpen && !isMobileFs && (
                        <span className="text-[11px] font-medium text-[#faf6f0]/70">
                          {inCall ? dict.watchParty.camOff : dict.watchParty.youBadge}
                        </span>
                      )}
                    </div>
                  )}
                  <span className="absolute bottom-1 left-1 inline-flex items-center gap-0.5 rounded-full bg-black/65 px-1.5 py-0.5 text-[9.5px] font-semibold text-white backdrop-blur-sm">
                    {dict.watchParty.youBadge}
                    {inCall && !micOn && (
                      <MicOff className="h-2.5 w-2.5 text-rose-400" />
                    )}
                  </span>
                </div>
              </div>
            )}

            {/* Google Meet Live In-Call Chat Drawer (with Custom Sticker & Emoji Picker!) */}
            {chatOpen && (
              <div
                className={cn(
                  "pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#1b1512]/95 text-[#faf6f0] shadow-2xl backdrop-blur-md",
                  isMobileFs
                    ? "mt-auto max-h-[58%] w-full min-h-[190px]"
                    : "min-h-[260px] flex-1"
                )}
              >
                <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-3.5 py-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-gold">
                    <MessageCircle className="h-3.5 w-3.5" />
                    {dict.watchParty.chatTitle}
                  </p>
                  <button
                    type="button"
                    onClick={toggleChat}
                    aria-label="Close chat"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Messages List */}
                <div className="pane-scroll flex-1 space-y-2 overflow-y-auto px-3 py-2">
                  {messages.length === 0 ? (
                    <p className="py-5 text-center text-[11px] leading-relaxed text-white/50">
                      {dict.watchParty.chatEmpty.replace("{name}", partnerName)}
                    </p>
                  ) : (
                    messages.map((msg) => {
                      const isMe = msg.from === currentPerson;
                      const stickerId = decodeStickerMessage(msg.text);
                      const stickerObj = stickerId
                        ? stickers.find((s) => s.id === stickerId)
                        : null;
                      return (
                        <div
                          key={msg.id}
                          className={cn(
                            "flex flex-col gap-0.5",
                            isMe ? "items-end" : "items-start"
                          )}
                        >
                          {stickerObj?.signedUrl ? (
                            <div className="rounded-2xl bg-white/5 p-1">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={stickerObj.signedUrl}
                                alt={stickerObj.label}
                                className="h-24 w-24 object-contain drop-shadow-md"
                              />
                            </div>
                          ) : (
                            <div
                              className={cn(
                                "max-w-[85%] rounded-2xl px-3 py-1.5 text-xs leading-relaxed break-words",
                                isMe
                                  ? "bg-amber-gold text-[#1b1410] rounded-br-sm"
                                  : "bg-white/12 text-[#faf6f0] rounded-bl-sm"
                              )}
                            >
                              {stickerId ? "✨ Sticker" : msg.text}
                            </div>
                          )}
                          <span className="px-1 text-[9.5px] text-white/45">
                            {isMe ? dict.watchParty.youBadge : partnerName} · {msg.time}
                          </span>
                        </div>
                      );
                    })
                  )}
                  {partnerTyping && (
                    <p className="text-[10.5px] italic text-amber-300/80">
                      {dict.watchParty.chatTyping.replace("{name}", partnerName)}
                    </p>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Quick Chips */}
                <div className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto px-2.5 pb-1.5">
                  {dict.watchParty.quickReplies.map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      onClick={() => sendChatMessage(qr)}
                      className="shrink-0 rounded-full border border-white/15 bg-white/8 px-2.5 py-1 text-[10px] text-white/85 hover:bg-amber-gold/25 hover:text-white cursor-pointer"
                    >
                      {qr}
                    </button>
                  ))}
                </div>

                {/* Input Row with Emoji & Custom Sticker Picker! */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendChatMessage();
                  }}
                  className="relative flex shrink-0 items-center gap-1.5 border-t border-white/10 p-2"
                >
                  {chatPickerOpen && (
                    <div className="absolute bottom-full left-1 z-50 mb-2">
                      <EmojiStickerPicker
                        darkSurface
                        onClose={() => setChatPickerOpen(false)}
                        onPickEmoji={(em) => setChatInput((prev) => `${prev}${em}`)}
                        onPickSticker={sendChatSticker}
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setChatPickerOpen((o) => !o)}
                    aria-label="Emojis & Stickers"
                    className={cn(
                      "inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer",
                      chatPickerOpen
                        ? "border-amber-gold bg-amber-gold/20 text-amber-300"
                        : "border-white/15 bg-white/8 text-white/80 hover:text-white"
                    )}
                  >
                    <Smile className="h-4 w-4" />
                  </button>
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => handleChatTyping(e.target.value)}
                    placeholder={dict.watchParty.chatPlaceholder.replace(
                      "{name}",
                      partnerName
                    )}
                    className="min-h-[38px] flex-1 rounded-xl border border-white/15 bg-white/8 px-3 text-base text-white placeholder:text-white/45 focus:border-amber-gold focus:outline-none sm:text-xs"
                  />
                  <button
                    type="submit"
                    aria-label={dict.watchParty.chatSend}
                    className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-amber-gold text-[#1b1410] hover:bg-amber-gold/90 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            )}

            {!chatOpen && showSideStrip && !isMobileFs && (
              <p className="hidden items-start gap-1.5 rounded-xl border border-border/40 bg-[#1c1614]/80 px-3 py-2 text-[10.5px] leading-relaxed text-[#faf6f0]/75 lg:flex">
                <Headphones className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-gold" />
                <span>{dict.watchParty.headphonesTip}</span>
              </p>
            )}
          </aside>
        )}
      </div>

      {/* ── Google Meet Bottom Floating Control Dock (auto-hideable in FS!) ─ */}
      {!(isFullscreen && hudHidden) && (
      <div className="relative flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-white/10 bg-[#1a1412]/95 px-2.5 py-1.5 text-white shadow-lg backdrop-blur-md sm:gap-2 sm:px-3 sm:py-2">
        {/* Floating Reaction Emoji + Custom Sticker Picker Popover */}
        {dockPickerOpen && (
          <div className="absolute bottom-full left-1 z-50 mb-2">
            <EmojiStickerPicker
              darkSurface
              onClose={() => setDockPickerOpen(false)}
              onPickEmoji={(em) => sendReaction(em)}
              onPickSticker={(st) => {
                sendStickerReaction(st);
                setDockPickerOpen(false);
              }}
            />
          </div>
        )}

        {/* Left: Quick Reactions + More Emojis/Stickers Trigger */}
        <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto">
          {REACTION_EMOJIS.slice(0, isMobileFs ? 4 : 8).map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => sendReaction(em)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-base transition-transform hover:scale-110 hover:bg-white/20 active:scale-95 cursor-pointer sm:h-9 sm:w-9"
            >
              {em}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setDockPickerOpen((o) => !o)}
            aria-label="More emojis & stickers"
            title="More emojis & stickers"
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold transition-colors cursor-pointer sm:h-9 sm:px-2.5",
              dockPickerOpen
                ? "bg-amber-gold text-[#1b1410]"
                : "bg-white/12 text-amber-300 hover:bg-white/20"
            )}
          >
            <Smile className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{lang === "id" ? "Stiker" : "More"}</span>
          </button>
        </div>

        {/* Center: Google Meet Call & Screen Share Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {!inCall ? (
            <Button
              type="button"
              onClick={() => void joinCall()}
              className="h-9 rounded-full bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 sm:h-10 sm:px-4"
            >
              <Phone className="h-4 w-4" />
              {dict.watchParty.joinCall}
            </Button>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMic}
                aria-label="Toggle mic"
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer sm:h-10 sm:w-10",
                  micOn
                    ? "bg-white/15 text-white hover:bg-white/25"
                    : "bg-rose-600 text-white hover:bg-rose-700"
                )}
              >
                {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={toggleCam}
                aria-label="Toggle camera"
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer sm:h-10 sm:w-10",
                  camOn
                    ? "bg-white/15 text-white hover:bg-white/25"
                    : "bg-rose-600 text-white hover:bg-rose-700"
                )}
              >
                {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => void flipCamera()}
                aria-label="Flip camera"
                title="Flip camera"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer sm:h-10 sm:w-10 lg:hidden"
              >
                <SwitchCamera className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void reconnectCall()}
                aria-label="Reconnect call"
                title="Reconnect call"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/12 text-amber-300 hover:bg-white/22 cursor-pointer sm:h-10 sm:w-10"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          {/* Share / Stop Screen Share */}
          <button
            type="button"
            onClick={() =>
              isSharingScreen ? stopScreenShare() : void startScreenShare()
            }
            className={cn(
              "inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer",
              isSharingScreen
                ? "bg-amber-gold text-[#1b1410] hover:bg-amber-gold/90"
                : "bg-white/15 text-white hover:bg-white/25"
            )}
          >
            {isSharingScreen ? (
              <MonitorOff className="h-4 w-4" />
            ) : (
              <MonitorUp className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">
              {isSharingScreen
                ? dict.watchParty.stopShareBtn
                : dict.watchParty.shareScreenBtn}
            </span>
          </button>

          {/* Live In-Call Chat Toggle with Unread Badge */}
          <button
            type="button"
            onClick={toggleChat}
            aria-label={dict.watchParty.chatToggle}
            className={cn(
              "relative inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer",
              chatOpen
                ? "bg-amber-gold text-[#1b1410]"
                : "bg-white/15 text-white hover:bg-white/25"
            )}
          >
            <MessageCircle className="h-4 w-4" />
            <span className="hidden sm:inline">{dict.watchParty.chatToggle}</span>
            {unreadCount > 0 && !chatOpen && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9.5px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {/* True Fullscreen Cinema Toggle */}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="Toggle fullscreen"
            className={cn(
              "inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer",
              isFullscreen
                ? "bg-amber-gold/25 text-amber-300 border border-amber-gold/60"
                : "bg-white/15 text-white hover:bg-white/25"
            )}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
            <span className="hidden md:inline">
              {isFullscreen
                ? lang === "id"
                  ? "Keluar"
                  : "Exit"
                : lang === "id"
                ? "Full"
                : "Fullscreen"}
            </span>
          </button>

          {inCall && (
            <button
              type="button"
              onClick={leaveCall}
              aria-label={dict.watchParty.leaveCall}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
            >
              <PhoneOff className="h-4 w-4" />
              <span className="hidden sm:inline">{dict.watchParty.leaveCall}</span>
            </button>
          )}
        </div>

        {/* Right: Sync Time for YT / Local */}
        <div className="flex items-center">
          {(mode === "youtube" || mode === "local") && (
            <button
              type="button"
              onClick={handleSyncNow}
              disabled={mode === "youtube" && !ytReady}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 text-[11px] font-semibold text-white/90 hover:bg-white/20 disabled:opacity-45 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {dict.watchParty.syncNow}
            </button>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
