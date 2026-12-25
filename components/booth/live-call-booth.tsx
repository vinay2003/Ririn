"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  Camera,
  CameraOff,
  Download,
  Heart,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Upload,
  Video,
  VideoOff,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  PURIKURA_BACKDROPS,
  PURIKURA_FILTERS,
  type PurikuraBackdropId,
  type PurikuraFilterId,
} from "@/lib/purikura-engine";
import {
  dataUrlToBlob,
  downloadBoothImage,
  playBoothSound,
} from "@/lib/booth-utils";
import {
  createPhotoUploadUrlsAction,
  savePhotoRecordsAction,
} from "@/lib/actions/photos";
import { useCoupleProfile, useCurrentPerson } from "@/components/avatar-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type CallStatus = "idle" | "joining" | "waiting" | "connecting" | "live" | "error";

interface SignalPayload {
  from: "vinay" | "ririn";
  type: "offer" | "answer" | "candidate";
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};


function drawVideoCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  radius: number,
  mirror: boolean,
  filterCss: string
) {
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const srcRatio = vw / vh;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  if (srcRatio > dstRatio) {
    sw = vh * dstRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / dstRatio;
    sy = (vh - sh) / 2;
  }

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(dx, dy, dw, dh, radius);
  ctx.clip();
  ctx.filter = filterCss;
  if (mirror) {
    ctx.translate(dx + dw / 2, dy + dh / 2);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  } else {
    ctx.drawImage(video, sx, sy, sw, sh, dx, dy, dw, dh);
  }
  ctx.restore();
}

export function LiveCallBooth({ soundEnabled }: { soundEnabled: boolean }) {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const currentPerson = useCurrentPerson();
  const coupleProfile = useCoupleProfile();
  const liveBoothChannel = `${coupleProfile.channelPrefix}-live-booth-room`;
  const partnerName =
    currentPerson === "ririn" ? coupleProfile.wifeName : coupleProfile.husbandName;

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const iceQueueRef = useRef<RTCIceCandidateInit[]>([]);
  const offerSentRef = useRef(false);
  const captureTimersRef = useRef<number[]>([]);

  const [status, setStatus] = useState<CallStatus>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [showPoseGuide, setShowPoseGuide] = useState(true);

  // Synchronized shared Purikura styling
  const [backdropId, setBackdropId] = useState<PurikuraBackdropId>("sakura_dream");
  const [filterId, setFilterId] = useState<PurikuraFilterId>("purikura_glow");
  const [caption, setCaption] = useState("Live Video Call Date 💛");

  // Capture & export state
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const activeBackdrop = useMemo(
    () =>
      PURIKURA_BACKDROPS.find((b) => b.id === backdropId) ?? PURIKURA_BACKDROPS[0],
    [backdropId]
  );
  const activeFilter = useMemo(
    () => PURIKURA_FILTERS.find((f) => f.id === filterId) ?? PURIKURA_FILTERS[0],
    [filterId]
  );

  const clearCaptureTimers = useCallback(() => {
    captureTimersRef.current.forEach((id) => window.clearTimeout(id));
    captureTimersRef.current = [];
  }, []);

  const cleanupCall = useCallback(() => {
    clearCaptureTimers();
    offerSentRef.current = false;
    iceQueueRef.current = [];

    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // Ignore
      }
      pcRef.current = null;
    }

    if (channelRef.current) {
      try {
        void channelRef.current.send({
          type: "broadcast",
          event: "bye",
          payload: { from: currentPerson },
        });
        void channelRef.current.unsubscribe();
      } catch {
        // Ignore
      }
      channelRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;

    setHasRemoteStream(false);
    setPartnerOnline(false);
    setCountdown(null);
    setStatus("idle");
  }, [clearCaptureTimers, currentPerson]);

  useEffect(() => {
    return () => {
      cleanupCall();
    };
  }, [cleanupCall]);

  // Capture live side-by-side Purikura PNG from both video feeds
  const snapCombinedFrame = useCallback(() => {
    const localVid = localVideoRef.current;
    const remoteVid = remoteVideoRef.current;
    const hasLocal = Boolean(localVid && localVid.videoWidth > 0);
    const hasRemote = Boolean(remoteVid && remoteVid.videoWidth > 0);
    if (!hasLocal && !hasRemote) {
      toast.error("No active video feed to capture yet.");
      return;
    }

    const canvasW = 1200;
    const canvasH = 980;
    const pad = 42;
    const gap = 24;
    const topSpace = 86;
    const footerH = 148;
    const cellW = (canvasW - pad * 2 - gap) / 2;
    const cellH = canvasH - topSpace - footerH;

    const canvas = document.createElement("canvas");
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Shared Japanese Purikura gradient backdrop
    const grad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
    grad.addColorStop(0, activeBackdrop.colors[0]);
    grad.addColorStop(0.5, activeBackdrop.colors[1]);
    grad.addColorStop(1, activeBackdrop.colors[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Subtle white inner border
    ctx.strokeStyle = activeBackdrop.isDark
      ? "rgba(255,224,240,0.28)"
      : "rgba(255,255,255,0.92)";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(14, 14, canvasW - 28, canvasH - 28, 36);
    ctx.stroke();

    // Top route pill
    ctx.fillStyle = activeBackdrop.isDark
      ? "rgba(255,255,255,0.12)"
      : "rgba(255,255,255,0.84)";
    ctx.beginPath();
    ctx.roundRect(canvasW / 2 - 170, 26, 340, 42, 21);
    ctx.fill();
    ctx.fillStyle = activeBackdrop.textDark;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.fillText("INDIA ❤️ INDONESIA · LIVE BOOTH", canvasW / 2, 48);

    // Vinay LEFT, Ririn RIGHT consistently on both phones!
    const leftVid = currentPerson === "vinay" ? localVid : remoteVid;
    const rightVid = currentPerson === "ririn" ? localVid : remoteVid;
    const leftMirror = currentPerson === "vinay" && facing === "user";
    const rightMirror = currentPerson === "ririn" && facing === "user";

    const drawPlaceholder = (x: number, label: string) => {
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.beginPath();
      ctx.roundRect(x, topSpace, cellW, cellH, 28);
      ctx.fill();
      ctx.fillStyle = activeBackdrop.textSub;
      ctx.font = "600 28px system-ui, sans-serif";
      ctx.fillText(label, x + cellW / 2, topSpace + cellH / 2);
      ctx.restore();
    };

    if (leftVid && leftVid.videoWidth > 0) {
      drawVideoCover(
        ctx,
        leftVid,
        pad,
        topSpace,
        cellW,
        cellH,
        28,
        leftMirror,
        activeFilter.css
      );
    } else {
      drawPlaceholder(pad, coupleProfile.husbandName);
    }

    if (rightVid && rightVid.videoWidth > 0) {
      drawVideoCover(
        ctx,
        rightVid,
        pad + cellW + gap,
        topSpace,
        cellW,
        cellH,
        28,
        rightMirror,
        activeFilter.css
      );
    } else {
      drawPlaceholder(pad + cellW + gap, coupleProfile.wifeName);
    }

    // Center glowing heart bridge
    ctx.save();
    ctx.font = "54px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = activeBackdrop.accent;
    ctx.shadowBlur = 18;
    ctx.fillText("💛", canvasW / 2, topSpace + cellH * 0.8);
    ctx.restore();

    // Footer caption + date + Japanese stamp
    ctx.fillStyle = activeBackdrop.textDark;
    ctx.font = "italic 600 44px Georgia, serif";
    ctx.fillText(
      caption.trim() || `${coupleProfile.husbandName} & ${coupleProfile.wifeName}`,
      canvasW / 2,
      canvasH - footerH + 54,
      canvasW - pad * 2
    );

    const dateStr = new Intl.DateTimeFormat("en-US", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());
    ctx.fillStyle = activeBackdrop.textSub;
    ctx.font = "600 21px system-ui, sans-serif";
    ctx.fillText(
      `Miles Apart, Together at Heart · ${dateStr}`,
      canvasW / 2,
      canvasH - footerH + 100
    );

    ctx.fillStyle = activeBackdrop.accent;
    ctx.textAlign = "right";
    ctx.font = "700 20px system-ui, sans-serif";
    ctx.fillText("ずっと一緒 ♡", canvasW - pad, canvasH - 28);

    setCapturedUrl(canvas.toDataURL("image/png"));
    toast.success("Live couple photo captured! 💛📸");
  }, [
    activeBackdrop,
    activeFilter.css,
    caption,
    coupleProfile.husbandName,
    coupleProfile.wifeName,
    currentPerson,
    facing,
  ]);

  const runSynchronizedCountdown = useCallback(
    (captureAtMs: number) => {
      clearCaptureTimers();
      const scheduleStep = (targetMs: number, fn: () => void) => {
        const delay = Math.max(0, targetMs - Date.now());
        captureTimersRef.current.push(window.setTimeout(fn, delay));
      };

      scheduleStep(captureAtMs - 3000, () => {
        setCountdown(3);
        if (soundEnabled) playBoothSound("tick");
      });
      scheduleStep(captureAtMs - 2000, () => {
        setCountdown(2);
        if (soundEnabled) playBoothSound("tick");
      });
      scheduleStep(captureAtMs - 1000, () => {
        setCountdown(1);
        if (soundEnabled) playBoothSound("tick");
      });
      scheduleStep(captureAtMs, () => {
        setCountdown(null);
        setFlash(true);
        if (soundEnabled) playBoothSound("shutter");
        snapCombinedFrame();
        captureTimersRef.current.push(
          window.setTimeout(() => setFlash(false), 260)
        );
      });
    },
    [clearCaptureTimers, snapCombinedFrame, soundEnabled]
  );

  const ensurePeerConnection = useCallback(
    (stream: MediaStream, channel: RealtimeChannel) => {
      if (pcRef.current) return pcRef.current;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (event) => {
        const remoteStream = event.streams[0];
        if (remoteStream && remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
          void remoteVideoRef.current.play().catch(() => {});
          setHasRemoteStream(true);
          setStatus("live");
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void channel.send({
            type: "broadcast",
            event: "signal",
            payload: {
              from: currentPerson,
              type: "candidate",
              candidate: event.candidate.toJSON(),
            } satisfies SignalPayload,
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          setStatus("live");
        } else if (pc.connectionState === "failed") {
          setErrorMsg(
            "Direct video connection was blocked by a strict network. Try Wi-Fi or use the Together tab to snap photos together 💛"
          );
          setStatus("error");
        } else if (pc.connectionState === "disconnected") {
          setHasRemoteStream(false);
          setStatus("waiting");
        }
      };

      return pc;
    },
    [currentPerson]
  );

  const joinLiveBooth = async () => {
    setErrorMsg(null);
    setStatus("joining");

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setErrorMsg("Camera is not available in this browser.");
      setStatus("error");
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facing,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: true,
      });
    } catch {
      try {
        // Fallback: video-only if microphone permission was denied
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing },
          audio: false,
        });
        setMicOn(false);
      } catch {
        setErrorMsg(
          "Please allow Camera permission to enter the Live Video Call Booth 💛"
        );
        setStatus("error");
        return;
      }
    }

    localStreamRef.current = stream;
    requestAnimationFrame(() => {
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        void localVideoRef.current.play().catch(() => {});
      }
    });

    const supabase = createClient();
    const channel = supabase.channel(liveBoothChannel, {
      config: {
        presence: { key: currentPerson },
        broadcast: { self: false },
      },
    });
    channelRef.current = channel;

    const flushIceQueue = async (pc: RTCPeerConnection) => {
      while (iceQueueRef.current.length > 0) {
        const cand = iceQueueRef.current.shift();
        if (cand) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {
            // Ignore late candidates
          }
        }
      }
    };

    const maybeStartOffer = async () => {
      // Deterministic offerer (Vinay) avoids glare collisions when both join together
      if (currentPerson !== "vinay" || offerSentRef.current) return;
      const pc = ensurePeerConnection(stream, channel);
      offerSentRef.current = true;
      setStatus("connecting");
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        void channel.send({
          type: "broadcast",
          event: "signal",
          payload: {
            from: currentPerson,
            type: "offer",
            sdp: offer,
          } satisfies SignalPayload,
        });
      } catch {
        offerSentRef.current = false;
      }
    };

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const otherKey = currentPerson === "vinay" ? "ririn" : "vinay";
        const isOtherHere = Boolean(state[otherKey]?.length);
        setPartnerOnline(isOtherHere);
        if (isOtherHere) {
          void maybeStartOffer();
        } else {
          offerSentRef.current = false;
          setHasRemoteStream(false);
          setStatus("waiting");
        }
      })
      .on("broadcast", { event: "signal" }, async ({ payload }) => {
        const msg = payload as SignalPayload;
        if (!msg || msg.from === currentPerson) return;
        const pc = ensurePeerConnection(stream, channel);

        try {
          if (msg.type === "offer" && msg.sdp) {
            setStatus("connecting");
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            await flushIceQueue(pc);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            void channel.send({
              type: "broadcast",
              event: "signal",
              payload: {
                from: currentPerson,
                type: "answer",
                sdp: answer,
              } satisfies SignalPayload,
            });
          } else if (msg.type === "answer" && msg.sdp) {
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            await flushIceQueue(pc);
          } else if (msg.type === "candidate" && msg.candidate) {
            if (pc.remoteDescription) {
              await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
            } else {
              iceQueueRef.current.push(msg.candidate);
            }
          }
        } catch {
          // Ignore transient negotiation races
        }
      })
      .on("broadcast", { event: "style" }, ({ payload }) => {
        const p = payload as {
          backdropId?: PurikuraBackdropId;
          filterId?: PurikuraFilterId;
        };
        if (p?.backdropId) setBackdropId(p.backdropId);
        if (p?.filterId) setFilterId(p.filterId);
      })
      .on("broadcast", { event: "capture" }, ({ payload }) => {
        const p = payload as { captureAt?: number };
        if (p?.captureAt) runSynchronizedCountdown(p.captureAt);
      })
      .on("broadcast", { event: "bye" }, () => {
        setHasRemoteStream(false);
        setPartnerOnline(false);
        offerSentRef.current = false;
        if (pcRef.current) {
          pcRef.current.close();
          pcRef.current = null;
        }
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
        setStatus("waiting");
      })
      .subscribe(async (subStatus) => {
        if (subStatus === "SUBSCRIBED") {
          setStatus("waiting");
          await channel.track({ online_at: new Date().toISOString() });
        } else if (subStatus === "CHANNEL_ERROR") {
          setErrorMsg("Could not connect to live booth room.");
          setStatus("error");
        }
      });
  };

  const triggerGroupCapture = () => {
    const captureAt = Date.now() + 3300;
    if (channelRef.current) {
      void channelRef.current.send({
        type: "broadcast",
        event: "capture",
        payload: { captureAt },
      });
    }
    runSynchronizedCountdown(captureAt);
  };

  const syncStyle = (patch: {
    backdropId?: PurikuraBackdropId;
    filterId?: PurikuraFilterId;
  }) => {
    if (patch.backdropId) setBackdropId(patch.backdropId);
    if (patch.filterId) setFilterId(patch.filterId);
    if (channelRef.current) {
      void channelRef.current.send({
        type: "broadcast",
        event: "style",
        payload: patch,
      });
    }
  };

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setMicOn(track.enabled);
    }
  };

  const toggleCam = () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setCamOn(track.enabled);
    }
  };

  const flipCamera = async () => {
    const nextFacing = facing === "user" ? "environment" : "user";
    setFacing(nextFacing);
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing },
        audio: false,
      });
      const newVideoTrack = newVideoTrackFromStream(newStream);
      if (!newVideoTrack || !localStreamRef.current) return;

      const oldTrack = localStreamRef.current.getVideoTracks()[0];
      if (oldTrack) {
        localStreamRef.current.removeTrack(oldTrack);
        oldTrack.stop();
      }
      localStreamRef.current.addTrack(newVideoTrack);

      const sender = pcRef.current
        ?.getSenders()
        .find((s) => s.track?.kind === "video");
      if (sender) await sender.replaceTrack(newVideoTrack);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
    } catch {
      toast.error("Could not flip camera on this device.");
    }
  };

  const handleSaveToGallery = async () => {
    if (!capturedUrl || isSaving) return;
    setIsSaving(true);
    try {
      const blob = dataUrlToBlob(capturedUrl);
      const tokenRes = await createPhotoUploadUrlsAction([{ ext: "png" }]);
      if (tokenRes.error || !tokenRes.data?.[0]) {
        toast.error(tokenRes.error ?? "Upload error");
        return;
      }
      const { path, token } = tokenRes.data[0];
      const supabase = createClient();
      const { error: upErr } = await supabase.storage
        .from("memories")
        .uploadToSignedUrl(path, token, blob, {
          contentType: "image/png",
          upsert: false,
        });
      if (upErr) {
        toast.error(upErr.message);
        return;
      }
      const saveRes = await savePhotoRecordsAction([
        {
          storage_path: path,
          caption: caption.trim() || "Live Video Call Photo Booth 💛",
          taken_on: new Date().toISOString().slice(0, 10),
        },
      ]);
      if (saveRes.error) {
        toast.error(saveRes.error);
        return;
      }
      toast.success("Live booth photo saved to Our Gallery! 💛");
      router.refresh();
    } catch {
      toast.error("Could not save photo.");
    } finally {
      setIsSaving(false);
    }
  };

  const inCall = status !== "idle";

  return (
    <div className="space-y-4">
      {/* Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#ebd0dc] bg-gradient-to-r from-[#fdf2f5] via-paper to-[#f3ecfc] px-4 py-2.5 dark:border-[#4b3844] dark:from-[#2c1e24] dark:via-paper dark:to-[#29223a]">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground">
          <Wifi
            className={cn(
              "h-4 w-4",
              status === "live"
                ? "text-emerald-600 animate-pulse"
                : status === "waiting" || status === "connecting"
                ? "text-amber-gold animate-pulse"
                : "text-muted-foreground"
            )}
          />
          <span>
            {status === "idle" &&
              `Join the Live Booth with ${partnerName} to take a photo together on video call!`}
            {status === "joining" && "Opening camera & entering private room..."}
            {status === "waiting" &&
              `Waiting for ${partnerName} to open Live Call Booth...`}
            {status === "connecting" && `Connecting live with ${partnerName}...`}
            {status === "live" && `Live together with ${partnerName} 💛`}
            {status === "error" && (errorMsg ?? "Connection issue")}
          </span>
        </div>
        {partnerOnline && (
          <span className="rounded-full bg-emerald-600/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
            ● {partnerName} online
          </span>
        )}
      </div>

      {/* Live Side-by-Side Purikura Video Frame */}
      <div
        className="relative overflow-hidden rounded-[2rem] border-2 border-[#ebd0dc] p-3 shadow-lg dark:border-[#4b3844] sm:p-4"
        style={{
          background: `linear-gradient(135deg, ${activeBackdrop.colors[0]}, ${activeBackdrop.colors[2]})`,
        }}
      >
        <div className="relative grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
          {/* LEFT: Always Vinay visually (local if Vinay, remote if Ririn) */}
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border-2 border-white/90 bg-ink-fixed/90 shadow-md dark:border-[#4d3841]">
            <video
              ref={currentPerson === "vinay" ? localVideoRef : remoteVideoRef}
              playsInline
              autoPlay
              muted={currentPerson === "vinay"}
              style={{
                filter: activeFilter.css,
                transform:
                  currentPerson === "vinay" && facing === "user"
                    ? "scaleX(-1)"
                    : undefined,
              }}
              className="h-full w-full object-cover"
            />
            {((currentPerson === "vinay" && !inCall) ||
              (currentPerson === "ririn" && !hasRemoteStream)) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-ink-fixed/80 px-4 text-center text-cream-fixed/85">
                <Video className="h-7 w-7 text-amber-gold" />
                <p className="text-xs font-semibold">{`🤍 ${coupleProfile.husbandName}`}</p>
                <p className="text-[10.5px] text-cream-fixed/65">
                  {currentPerson === "vinay"
                    ? "Tap Join Live Booth below"
                    : `Waiting for ${coupleProfile.husbandName} to join`}
                </p>
              </div>
            )}
            <span className="absolute left-2.5 top-2.5 rounded-full bg-ink-fixed/70 px-2.5 py-0.5 text-[10px] font-semibold text-cream-fixed backdrop-blur-xs">
              {`🤍 ${coupleProfile.husbandName}`}
            </span>
          </div>

          {/* RIGHT: Always Ririn visually */}
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border-2 border-white/90 bg-ink-fixed/90 shadow-md dark:border-[#4d3841]">
            <video
              ref={currentPerson === "ririn" ? localVideoRef : remoteVideoRef}
              playsInline
              autoPlay
              muted={currentPerson === "ririn"}
              style={{
                filter: activeFilter.css,
                transform:
                  currentPerson === "ririn" && facing === "user"
                    ? "scaleX(-1)"
                    : undefined,
              }}
              className="h-full w-full object-cover"
            />
            {((currentPerson === "ririn" && !inCall) ||
              (currentPerson === "vinay" && !hasRemoteStream)) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-ink-fixed/80 px-4 text-center text-cream-fixed/85">
                <Video className="h-7 w-7 text-[#eab848]" />
                <p className="text-xs font-semibold">{`💛 ${coupleProfile.wifeName}`}</p>
                <p className="text-[10.5px] text-cream-fixed/65">
                  {currentPerson === "ririn"
                    ? "Tap Join Live Booth below"
                    : `Waiting for ${partnerName} to join`}
                </p>
              </div>
            )}
            <span className="absolute right-2.5 top-2.5 rounded-full bg-[#eab848] px-2.5 py-0.5 text-[10px] font-bold text-espresso shadow-xs">
              {`💛 ${coupleProfile.wifeName}`}
            </span>
          </div>

          {/* Pulsing Center Heart Connecting Both Feeds */}
          <motion.div
            animate={
              prefersReduced ? undefined : { scale: [1, 1.16, 1] }
            }
            transition={{ duration: 1.8, repeat: Infinity }}
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 z-10 hidden -translate-x-1/2 -translate-y-1/2 sm:flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#ec7fa1] to-[#eab848] shadow-lg"
          >
            <Heart className="h-5 w-5 fill-white text-white" />
          </motion.div>

          {/* Optional Half-Heart Pose Guide Across Seam */}
          {showPoseGuide && inCall && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden sm:flex items-center justify-center"
            >
              <svg viewBox="0 0 200 120" className="h-40 w-64 opacity-40">
                <path
                  d="M100 110 C40 76 18 48 18 28 C18 12 34 4 50 4 C72 4 90 18 100 34 C110 18 128 4 150 4 C166 4 182 12 182 28 C182 48 160 76 100 110 Z"
                  fill="none"
                  stroke="#FFF6C4"
                  strokeWidth="3.5"
                  strokeDasharray="7 7"
                />
              </svg>
            </div>
          )}
        </div>

        {/* Synchronized Countdown */}
        {countdown !== null && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-ink-fixed/40 backdrop-blur-[2px]">
            <span className="font-serif text-8xl font-bold text-white drop-shadow-2xl">
              {countdown}
            </span>
          </div>
        )}

        {/* Synchronized Flash */}
        {flash && (
          <div className="pointer-events-none absolute inset-0 z-30 bg-white/95" />
        )}
      </div>

      {/* Call & Synchronized Capture Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {!inCall ? (
          <Button
            type="button"
            onClick={() => void joinLiveBooth()}
            className="min-h-[46px] px-7 bg-gradient-to-r from-[#d86e88] to-[#9b72cf] text-white hover:opacity-95 border-0"
          >
            <Video className="h-4 w-4" />
            Join Live Booth Together
          </Button>
        ) : (
          <>
            <Button
              type="button"
              onClick={triggerGroupCapture}
              disabled={countdown !== null}
              className="min-h-[44px] bg-gradient-to-r from-[#d86e88] to-[#9b72cf] text-white hover:opacity-95 border-0"
            >
              <Camera className="h-4 w-4" />
              Take Photo Together!
            </Button>
            <Button
              type="button"
              variant="soft"
              onClick={toggleMic}
              aria-label={micOn ? "Mute mic" : "Unmute mic"}
              className="min-h-[44px]"
            >
              {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4 text-destructive" />}
            </Button>
            <Button
              type="button"
              variant="soft"
              onClick={toggleCam}
              aria-label={camOn ? "Turn camera off" : "Turn camera on"}
              className="min-h-[44px]"
            >
              {camOn ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4 text-destructive" />}
            </Button>
            <Button
              type="button"
              variant="soft"
              onClick={() => void flipCamera()}
              aria-label="Flip camera"
              className="min-h-[44px]"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="soft"
              onClick={() => setShowPoseGuide((g) => !g)}
              aria-label="Pose guide"
              className={cn(
                "min-h-[44px]",
                showPoseGuide && "border-[#d86e88] bg-[#d86e88]/15"
              )}
            >
              <Heart className="h-4 w-4 text-[#d86e88]" />
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={cleanupCall}
              className="min-h-[44px]"
            >
              <PhoneOff className="h-4 w-4" />
              Leave
            </Button>
          </>
        )}
      </div>

      {/* Shared Live Style Controls */}
      <div className="space-y-3 rounded-2xl border border-border bg-paper-cream/55 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground mr-1">
            Backdrop:
          </span>
          {PURIKURA_BACKDROPS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => syncStyle({ backdropId: b.id })}
              className={cn(
                "inline-flex min-h-[30px] items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium cursor-pointer",
                backdropId === b.id
                  ? "border-[#d86e88] bg-card text-foreground"
                  : "border-border bg-paper text-muted-foreground"
              )}
            >
              <span
                className="h-3 w-3 rounded-full border border-foreground/15"
                style={{ background: b.swatch }}
              />
              {b.label}
            </button>
          ))}
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground mr-1 shrink-0">
            Filter:
          </span>
          {PURIKURA_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => syncStyle({ filterId: f.id })}
              className={cn(
                "min-h-[30px] shrink-0 rounded-full border px-2.5 text-[11px] font-medium cursor-pointer",
                filterId === f.id
                  ? "border-[#9b72cf] bg-[#9b72cf]/15 text-foreground"
                  : "border-border bg-paper text-muted-foreground"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Captured Live Couple Photo Result */}
      {capturedUrl && (
        <div className="mx-auto max-w-md space-y-3 rounded-3xl border border-[#ebd0dc] bg-paper p-4 shadow-xl dark:border-[#4b3844]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={capturedUrl}
            alt="Live Video Call Couple Photo"
            className="h-auto w-full rounded-2xl"
          />
          <Input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={80}
            className="min-h-[42px] text-[16px] sm:text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              onClick={() => void handleSaveToGallery()}
              disabled={isSaving}
              className="min-h-[42px]"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Save to Gallery
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void downloadBoothImage(
                  capturedUrl,
                  `vinay-ririn-live-booth-${Date.now()}`,
                  "png"
                )
                  .then(() => toast.success("Live booth PNG downloaded 💛"))
                  .catch(() => toast.error("Could not download PNG."));
              }}
              className="min-h-[42px]"
            >
              <Download className="h-4 w-4" />
              Download PNG
            </Button>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setCapturedUrl(null)}
            className="w-full"
          >
            <VideoOff className="h-3.5 w-3.5" />
            Dismiss preview
          </Button>
        </div>
      )}
    </div>
  );
}

function newVideoTrackFromStream(stream: MediaStream): MediaStreamTrack | null {
  return stream.getVideoTracks()[0] ?? null;
}
