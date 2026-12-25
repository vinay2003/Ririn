"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import { useMusicPlayer } from "./music-player-context";
import { useLanguage } from "@/lib/i18n/context";
import {
  extractSpotifyEmbedUrl,
  extractYouTubeId,
} from "@/lib/song-utils";

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function MiniMusicBar() {
  const { dict } = useLanguage();
  const {
    activeTrack,
    isPlaying,
    currentTime,
    duration,
    songs,
    togglePlayPause,
    playNext,
    playPrev,
    seek,
    stop,
  } = useMusicPlayer();
  // Collapse video/embed by default on mobile so MiniMusicBar stays compact
  const [embedExpanded, setEmbedExpanded] = useState(false);

  const isVisible = Boolean(activeTrack);

  useEffect(() => {
    const root = document.documentElement;
    if (!isVisible) {
      root.style.setProperty("--mini-player-offset", "0px");
      return;
    }
    root.style.setProperty("--mini-player-offset", "68px");
    return () => {
      root.style.setProperty("--mini-player-offset", "0px");
    };
  }, [isVisible]);

  if (!activeTrack) return null;

  const isPiano = activeTrack === "piano";
  const title = isPiano ? dict.songs.pianoTitle : activeTrack.title;
  const artist = isPiano
    ? dict.songs.pianoArtist
    : activeTrack.artist || dict.songs.nowPlaying;

  const youtubeId =
    !isPiano && activeTrack.source_type === "youtube" && activeTrack.external_url
      ? extractYouTubeId(activeTrack.external_url)
      : null;

  const spotifyUrl =
    !isPiano && activeTrack.source_type === "spotify" && activeTrack.external_url
      ? extractSpotifyEmbedUrl(activeTrack.external_url)
      : null;

  const hasEmbed = Boolean(youtubeId || spotifyUrl);

  return (
    <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom))] left-1/2 z-40 w-[calc(100%-1rem)] max-w-md -translate-x-1/2 lg:bottom-3">
      <div className="overflow-hidden rounded-2xl border border-primary/40 bg-ink-fixed/95 text-cream-fixed shadow-[0_14px_38px_-12px_rgba(0,0,0,0.55)] backdrop-blur-md">
        {/* Embed frame for YouTube / Spotify (collapsed by default on mobile) */}
        {hasEmbed && embedExpanded && isPlaying && (
          <div className="border-b border-white/10 bg-black">
            {youtubeId && (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`}
                title={title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-40 w-full border-0 sm:h-44"
              />
            )}
            {spotifyUrl && (
              <iframe
                src={spotifyUrl}
                title={title}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                className="h-[152px] w-full border-0"
              />
            )}
          </div>
        )}

        {/* Compact single-row controls */}
        <div className="flex items-center gap-2.5 px-3 py-1.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-primary">
            <Music className={`h-3.5 w-3.5 ${isPlaying ? "animate-pulse" : ""}`} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold leading-tight text-cream-fixed">
              {title}
            </p>
            <p className="truncate text-[10px] leading-tight text-cream-fixed/65">
              {artist}
            </p>
          </div>

          <div className="flex items-center gap-0.5">
            {songs.length > 0 && (
              <button
                type="button"
                onClick={playPrev}
                aria-label="Previous song"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-cream-fixed/80 hover:bg-cream-fixed/10 hover:text-cream-fixed cursor-pointer"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? dict.songs.pause : dict.songs.play}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary-hover cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 ml-0.5" />
              )}
            </button>

            {songs.length > 0 && (
              <button
                type="button"
                onClick={playNext}
                aria-label="Next song"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-cream-fixed/80 hover:bg-cream-fixed/10 hover:text-cream-fixed cursor-pointer"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            )}

            {hasEmbed && (
              <button
                type="button"
                onClick={() => setEmbedExpanded((p) => !p)}
                aria-label="Toggle video"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-cream-fixed/75 hover:bg-cream-fixed/10 hover:text-cream-fixed cursor-pointer"
              >
                {embedExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronUp className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={stop}
              aria-label={dict.common.close}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-cream-fixed/65 hover:bg-cream-fixed/10 hover:text-cream-fixed cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Slim scrubber for uploaded/direct audio */}
        {!isPiano && !hasEmbed && duration > 0 && (
          <div className="flex items-center gap-2 px-3 pb-1.5">
            <span className="w-7 text-[9.5px] tabular-nums text-cream-fixed/60">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration}
              step={0.5}
              value={Math.min(currentTime, duration)}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Seek"
              className="h-1 flex-1 accent-[var(--primary)] cursor-pointer"
            />
            <span className="w-7 text-right text-[9.5px] tabular-nums text-cream-fixed/60">
              {formatTime(duration)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
