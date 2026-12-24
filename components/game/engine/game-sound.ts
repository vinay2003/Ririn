"use client";

export type GameSoundKind = "flip" | "tick" | "done" | "win" | "error" | "pop";

const SOUND_KEY = "ririn_game_sound";

export function readSoundPref(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(SOUND_KEY) !== "0";
  } catch {
    return true;
  }
}

export function writeSoundPref(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SOUND_KEY, enabled ? "1" : "0");
  } catch {
    // ignore storage errors
  }
}

export function playGameSound(kind: GameSoundKind, enabled = true): void {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const seq: number[] =
      kind === "win"
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === "done"
        ? [523.25, 659.25, 783.99]
        : kind === "error"
        ? [240, 190]
        : kind === "tick"
        ? [660]
        : kind === "pop"
        ? [520, 680]
        : [392];

    seq.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === "error" ? "triangle" : "sine";
      osc.frequency.value = freq;
      const start = now + i * 0.07;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.075, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });

    window.setTimeout(() => void ctx.close().catch(() => {}), 900);
  } catch {
    // ignore audio restrictions
  }
}
