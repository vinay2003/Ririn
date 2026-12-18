"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { SignedSong } from "@/lib/types";

const CHORDS = [
  [174.61, 220.0, 261.63, 329.63],
  [146.83, 220.0, 261.63, 349.23],
  [116.54, 174.61, 220.0, 293.66],
  [130.81, 196.0, 261.63, 349.23],
];

export type ActiveTrack = "piano" | SignedSong | null;

interface MusicPlayerContextValue {
  songs: SignedSong[];
  activeTrack: ActiveTrack;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  togglePiano: () => void;
  playSong: (song: SignedSong) => void;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrev: () => void;
  seek: (time: number) => void;
  stop: () => void;
  addSongToState: (song: SignedSong) => void;
  removeSongFromState: (id: string) => void;
}

const MusicPlayerContext = createContext<MusicPlayerContextValue | null>(null);

export function MusicProvider({
  initialSongs,
  children,
}: {
  initialSongs: SignedSong[];
  children: React.ReactNode;
}) {
  const [songs, setSongs] = useState<SignedSong[]>(initialSongs);
  const [activeTrack, setActiveTrack] = useState<ActiveTrack>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Web Audio soft piano refs
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const timerRef = useRef<number | null>(null);
  const chordIndexRef = useRef(0);

  // HTML5 Audio ref for uploaded/direct audio tracks
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPiano = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (masterRef.current && ctxRef.current) {
      try {
        const now = ctxRef.current.currentTime;
        masterRef.current.gain.cancelScheduledValues(now);
        masterRef.current.gain.linearRampToValueAtTime(0.0001, now + 0.35);
      } catch {
        // Ignore teardown
      }
    }
  }, []);

  const playChord = useCallback((ctx: AudioContext, master: GainNode) => {
    const notes = CHORDS[chordIndexRef.current % CHORDS.length];
    chordIndexRef.current += 1;
    const now = ctx.currentTime;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = "sine";
      osc.frequency.value = freq;

      harmonic.type = "triangle";
      harmonic.frequency.value = freq * 2;

      const harmonicGain = ctx.createGain();
      harmonicGain.gain.value = 0.08;

      filter.type = "lowpass";
      filter.frequency.value = 950;

      const start = now + i * 0.22;
      noteGain.gain.setValueAtTime(0.0001, start);
      noteGain.gain.exponentialRampToValueAtTime(0.11, start + 0.14);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, start + 4.4);

      osc.connect(filter);
      harmonic.connect(harmonicGain);
      harmonicGain.connect(filter);
      filter.connect(noteGain);
      noteGain.connect(master);

      osc.start(start);
      harmonic.start(start);
      osc.stop(start + 4.6);
      harmonic.stop(start + 4.6);
    });
  }, []);

  const startPiano = useCallback(async () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!ctxRef.current) {
        ctxRef.current = new AudioCtx();
        masterRef.current = ctxRef.current.createGain();
        masterRef.current.gain.value = 0.0001;
        masterRef.current.connect(ctxRef.current.destination);
      }
      if (ctxRef.current.state === "suspended") {
        await ctxRef.current.resume();
      }
      const now = ctxRef.current.currentTime;
      masterRef.current!.gain.cancelScheduledValues(now);
      masterRef.current!.gain.setValueAtTime(0.0001, now);
      masterRef.current!.gain.linearRampToValueAtTime(0.16, now + 0.7);

      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
      playChord(ctxRef.current, masterRef.current!);
      timerRef.current = window.setInterval(() => {
        if (ctxRef.current && masterRef.current) {
          playChord(ctxRef.current, masterRef.current);
        }
      }, 4800);

      setActiveTrack("piano");
      setIsPlaying(true);
      setCurrentTime(0);
      setDuration(0);
    } catch {
      setIsPlaying(false);
    }
  }, [playChord]);

  const togglePiano = useCallback(() => {
    if (activeTrack === "piano" && isPlaying) {
      stopPiano();
      setIsPlaying(false);
    } else {
      void startPiano();
    }
  }, [activeTrack, isPlaying, startPiano, stopPiano]);

  const playSong = useCallback(
    (song: SignedSong) => {
      stopPiano();
      setCurrentTime(0);
      setDuration(0);

      if (song.source_type === "youtube" || song.source_type === "spotify") {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.src = "";
        }
        setActiveTrack(song);
        setIsPlaying(true);
        return;
      }

      if (!audioRef.current) return;
      const src = song.signedUrl || song.external_url || "";
      if (!src) return;

      if (audioRef.current.src !== src) {
        audioRef.current.src = src;
      }
      setActiveTrack(song);
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    },
    [stopPiano]
  );

  const togglePlayPause = useCallback(() => {
    if (!activeTrack) {
      void startPiano();
      return;
    }
    if (activeTrack === "piano") {
      if (isPlaying) {
        stopPiano();
        setIsPlaying(false);
      } else {
        void startPiano();
      }
      return;
    }
    if (
      activeTrack.source_type === "youtube" ||
      activeTrack.source_type === "spotify"
    ) {
      setIsPlaying((prev) => !prev);
      return;
    }
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [activeTrack, isPlaying, startPiano, stopPiano]);

  const playNext = useCallback(() => {
    if (songs.length === 0) {
      void startPiano();
      return;
    }
    if (!activeTrack || activeTrack === "piano") {
      playSong(songs[0]);
      return;
    }
    const idx = songs.findIndex((s) => s.id === activeTrack.id);
    const nextIdx = (idx + 1) % songs.length;
    playSong(songs[nextIdx]);
  }, [activeTrack, playSong, songs, startPiano]);

  const playPrev = useCallback(() => {
    if (songs.length === 0) {
      void startPiano();
      return;
    }
    if (!activeTrack || activeTrack === "piano") {
      playSong(songs[songs.length - 1]);
      return;
    }
    const idx = songs.findIndex((s) => s.id === activeTrack.id);
    const prevIdx = (idx - 1 + songs.length) % songs.length;
    playSong(songs[prevIdx]);
  }, [activeTrack, playSong, songs, startPiano]);

  const seek = useCallback((time: number) => {
    if (audioRef.current && Number.isFinite(time)) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  }, []);

  const stop = useCallback(() => {
    stopPiano();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setActiveTrack(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [stopPiano]);

  const addSongToState = useCallback((song: SignedSong) => {
    setSongs((prev) => [song, ...prev]);
  }, []);

  const removeSongFromState = useCallback(
    (id: string) => {
      setSongs((prev) => prev.filter((s) => s.id !== id));
      setActiveTrack((current) => {
        if (current && current !== "piano" && current.id === id) {
          if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.src = "";
          }
          setIsPlaying(false);
          return null;
        }
        return current;
      });
    },
    []
  );

  // Sync audio element events
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    const onTime = () => setCurrentTime(audio.currentTime || 0);
    const onLoaded = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onPause = () => setIsPlaying(false);
    const onPlay = () => setIsPlaying(true);

    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onLoaded);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("play", onPlay);

    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onLoaded);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("play", onPlay);
      stopPiano();
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };
  }, [stopPiano]);

  // Auto-advance when an audio track ends
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onEnded = () => {
      if (songs.length > 1) {
        playNext();
      } else {
        setIsPlaying(false);
      }
    };
    audio.addEventListener("ended", onEnded);
    return () => audio.removeEventListener("ended", onEnded);
  }, [playNext, songs.length]);

  return (
    <MusicPlayerContext.Provider
      value={{
        songs,
        activeTrack,
        isPlaying,
        currentTime,
        duration,
        togglePiano,
        playSong,
        togglePlayPause,
        playNext,
        playPrev,
        seek,
        stop,
        addSongToState,
        removeSongFromState,
      }}
    >
      {children}
    </MusicPlayerContext.Provider>
  );
}

export function useMusicPlayer(): MusicPlayerContextValue {
  const ctx = useContext(MusicPlayerContext);
  if (!ctx) {
    throw new Error("useMusicPlayer must be used within a MusicProvider");
  }
  return ctx;
}
