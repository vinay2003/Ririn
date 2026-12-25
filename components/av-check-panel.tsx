"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  FlipHorizontal2,
  Mic,
  Square,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/context";
import { loadAvPrefs, saveAvPrefs } from "@/lib/av-prefs";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MediaDeviceOption {
  deviceId: string;
  label: string;
}

export function AvCheckPanel() {
  const { dict } = useLanguage();
  const initialPrefs = loadAvPrefs();

  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [camId, setCamId] = useState(initialPrefs.camId);
  const [micId, setMicId] = useState(initialPrefs.micId);
  const [mirrorSelf, setMirrorSelf] = useState(initialPrefs.mirrorSelf);
  const [cameras, setCameras] = useState<MediaDeviceOption[]>([]);
  const [mics, setMics] = useState<MediaDeviceOption[]>([]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopTest = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setTesting(false);
    setMicLevel(0);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      setCameras(
        devices
          .filter((d) => d.kind === "videoinput")
          .map((d, idx) => ({
            deviceId: d.deviceId,
            label: d.label || `${dict.settings.avCameraLabel} ${idx + 1}`,
          }))
      );
      setMics(
        devices
          .filter((d) => d.kind === "audioinput")
          .map((d, idx) => ({
            deviceId: d.deviceId,
            label: d.label || `${dict.settings.avMicLabel} ${idx + 1}`,
          }))
      );
    } catch {
      // ignore
    }
  }, [dict.settings.avCameraLabel, dict.settings.avMicLabel]);

  const startTest = useCallback(
    async (overrideCamId?: string, overrideMicId?: string) => {
      setError(null);
      stopTest();

      if (!navigator.mediaDevices?.getUserMedia) {
        setError(dict.settings.avError);
        return;
      }

      const targetCam = overrideCamId ?? camId;
      const targetMic = overrideMicId ?? micId;

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: targetCam
            ? { deviceId: { exact: targetCam }, width: { ideal: 640 }, height: { ideal: 480 } }
            : { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
          audio: targetMic
            ? { deviceId: { exact: targetMic }, echoCancellation: true, noiseSuppression: true }
            : { echoCancellation: true, noiseSuppression: true },
        });
      } catch {
        // Retry with default devices if saved device ID is gone
        if (targetCam || targetMic) {
          setCamId("");
          setMicId("");
          saveAvPrefs({ camId: "", micId: "" });
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
              audio: { echoCancellation: true, noiseSuppression: true },
            });
          } catch {
            setError(dict.settings.avError);
            return;
          }
        } else {
          setError(dict.settings.avError);
          return;
        }
      }

      try {
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
        setTesting(true);
        await refreshDevices();

        // Live microphone level meter
        const AudioCtx =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.frequencyBinCount);

          const tick = () => {
            analyser.getByteFrequencyData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i += 1) sum += buf[i];
            const avg = sum / buf.length;
            const pct = Math.min(100, Math.round((avg / 90) * 100));
            setMicLevel(pct);
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        setError(dict.settings.avError);
      }
    },
    [camId, dict.settings.avError, micId, refreshDevices, stopTest]
  );

  useEffect(() => {
    return () => {
      stopTest();
    };
  }, [stopTest]);

  const playSpeakerChime = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const freqs = [523.25, 659.25, 783.99]; // warm C-E-G chord chime
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + idx * 0.11);
        gain.gain.setValueAtTime(0.001, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.11 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.38);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 0.4);
      });
      toast.success(dict.settings.avSpeakerPlayed);
      window.setTimeout(() => void ctx.close().catch(() => {}), 900);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-3.5">
      <p className="text-xs leading-relaxed text-muted-foreground">
        {dict.settings.avReadyHint}
      </p>

      {/* Camera Preview Box */}
      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-amber-gold/35 bg-[#191310]">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={cn(
            "h-full w-full object-cover",
            mirrorSelf && "-scale-x-100",
            !testing && "opacity-0"
          )}
        />
        {!testing && (
          <div className="absolute flex flex-col items-center gap-2 text-[#faf6f0]/75">
            <Camera className="h-8 w-8 text-amber-gold" />
            <span className="text-xs">{dict.settings.avStartTest}</span>
          </div>
        )}
        {testing && (
          <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-emerald-600/90 px-2.5 py-0.5 text-[10px] font-semibold text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
            {dict.settings.avTesting}
          </span>
        )}
      </div>

      {/* Live Mic Level Meter */}
      <div className="space-y-1.5 rounded-2xl border border-border bg-paper-cream/70 p-3">
        <div className="flex items-center justify-between text-xs font-medium text-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Mic className="h-3.5 w-3.5 text-amber-gold" />
            {dict.settings.avMicLevel}
          </span>
          <span className="tabular-nums text-[11px] text-muted-foreground">
            {micLevel}%
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-gold to-amber-500 transition-[width] duration-75"
            style={{ width: `${micLevel}%` }}
          />
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-2">
        {!testing ? (
          <Button
            type="button"
            onClick={() => void startTest()}
            className="flex-1 rounded-full bg-ink-fixed text-cream-fixed hover:bg-ink-fixed/90"
          >
            <Camera className="h-4 w-4" />
            {dict.settings.avStartTest}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={stopTest}
            className="flex-1 rounded-full bg-rose-600 text-white hover:bg-rose-700"
          >
            <Square className="h-3.5 w-3.5" />
            {dict.settings.avStopTest}
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          onClick={playSpeakerChime}
          className="rounded-full"
        >
          <Volume2 className="h-4 w-4 text-amber-gold" />
          {dict.settings.avTestSpeaker}
        </Button>
      </div>

      {/* Device Pickers (saved automatically) */}
      {(cameras.length > 0 || mics.length > 0) && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-semibold">
            <span>{dict.settings.avCameraLabel}</span>
            <select
              value={camId}
              onChange={(e) => {
                const next = e.target.value;
                setCamId(next);
                saveAvPrefs({ camId: next });
                if (testing) void startTest(next, micId);
              }}
              className="min-h-[38px] w-full rounded-xl border border-border bg-paper-cream px-2.5 text-xs font-normal"
            >
              <option value="">{dict.settings.avDefaultDevice}</option>
              {cameras.map((c) => (
                <option key={c.deviceId} value={c.deviceId}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-semibold">
            <span>{dict.settings.avMicLabel}</span>
            <select
              value={micId}
              onChange={(e) => {
                const next = e.target.value;
                setMicId(next);
                saveAvPrefs({ micId: next });
                if (testing) void startTest(camId, next);
              }}
              className="min-h-[38px] w-full rounded-xl border border-border bg-paper-cream px-2.5 text-xs font-normal"
            >
              <option value="">{dict.settings.avDefaultDevice}</option>
              {mics.map((m) => (
                <option key={m.deviceId} value={m.deviceId}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
        <input
          type="checkbox"
          checked={mirrorSelf}
          onChange={(e) => {
            const next = e.target.checked;
            setMirrorSelf(next);
            saveAvPrefs({ mirrorSelf: next });
          }}
          className="h-4 w-4 accent-amber-gold"
        />
        <FlipHorizontal2 className="h-3.5 w-3.5 text-amber-gold" />
        {dict.settings.avMirrorLabel}
      </label>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs text-destructive"
        >
          {error}
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">{dict.settings.avSavedNote}</p>
    </div>
  );
}
