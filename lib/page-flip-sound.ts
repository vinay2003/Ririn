/**
 * Subtle, warm synthesized paper page-turn sound using Web Audio API.
 * Zero external audio files (never breaks or 404s).
 * Respects user mute preference (localStorage) and prefers-reduced-motion.
 */
export const PAGE_SOUND_PREF_KEY = "ririn_page_sound_muted";

let audioCtx: AudioContext | null = null;

export function isPageFlipMuted(): boolean {
  if (typeof window === "undefined") return true;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return true;
  }
  try {
    return localStorage.getItem(PAGE_SOUND_PREF_KEY) === "1";
  } catch {
    return false;
  }
}

export function playPageFlipSound() {
  if (isPageFlipMuted()) return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === "suspended") {
      void audioCtx.resume();
    }

    const duration = 0.24;
    const sampleRate = audioCtx.sampleRate;
    const buffer = audioCtx.createBuffer(
      1,
      Math.floor(sampleRate * duration),
      sampleRate
    );
    const data = buffer.getChannelData(0);

    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      const envelope = Math.sin(t * Math.PI) * Math.pow(1 - t, 0.55);
      data[i] = (Math.random() * 2 - 1) * envelope * 0.42;
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1400, audioCtx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(
      2800,
      audioCtx.currentTime + 0.11
    );
    filter.frequency.exponentialRampToValueAtTime(
      950,
      audioCtx.currentTime + duration
    );
    filter.Q.value = 1.6;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
    // Gentle lower default volume so it stays soft at night
    gain.gain.linearRampToValueAtTime(0.055, audioCtx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    noise.start();
    noise.stop(audioCtx.currentTime + duration + 0.02);
  } catch {
    // Gracefully ignore audio errors on restricted devices
  }
}
