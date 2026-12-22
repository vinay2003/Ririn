"use client";

import React, { useState } from "react";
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
  const [embedExpanded, setEmbedExpanded] = useState(true);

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
    <div className="fixed bottom-[68px] left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 pb-safe lg:bottom-3">
      <div className="overflow-hidden rounded-3xl border border-amber-gold/40 bg-[#1c1614]/95 text-[#faf6f0] shadow-[0_18px_48px_-12px_rgba(44,36,32,0.55)] backdrop-blur-md">
        {/* Embed frame for YouTube / Spotify */}
        {hasEmbed && embedExpanded && isPlaying && (
          <div className="border-b border-white/10 bg-black">
            {youtubeId && (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`}
                title={title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-44 w-full border-0"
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

        {/* Controls row */}
        <div className="flex items-center gap-3 px-4 py-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-gold/20 text-amber-gold">
            <Music className={`h-4 w-4 ${isPlaying ? "animate-pulse" : ""}`} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ivory">{title}</p>
            <p className="truncate text-[11px] text-ivory/65">{artist}</p>
          </div>

          <div className="flex items-center gap-1">
            {songs.length > 0 && (
              <button
                type="button"
                onClick={playPrev}
                aria-label="Previous song"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ivory/80 hover:bg-ivory/10 hover:text-ivory cursor-pointer"
              >
                <SkipBack className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? dict.songs.pause : dict.songs.play}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-amber-gold text-espresso hover:bg-[#e5ad43] cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 ml-0.5" />
              )}
            </button>

            {songs.length > 0 && (
              <button
                type="button"
                onClick={playNext}
                aria-label="Next song"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ivory/80 hover:bg-ivory/10 hover:text-ivory cursor-pointer"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            )}

            {hasEmbed && (
              <button
                type="button"
                onClick={() => setEmbedExpanded((p) => !p)}
                aria-label="Toggle video"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ivory/75 hover:bg-ivory/10 hover:text-ivory cursor-pointer"
              >
                {embedExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronUp className="h-4 w-4" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={stop}
              aria-label={dict.common.close}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ivory/65 hover:bg-ivory/10 hover:text-ivory cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrubber for uploaded/direct audio */}
        {!isPiano && !hasEmbed && duration > 0 && (
          <div className="flex items-center gap-2 px-4 pb-2.5 pt-0.5">
            <span className="text-[10px] text-ivory/60 tabular-nums w-8">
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
              className="h-1.5 flex-1 accent-[#d49b35] cursor-pointer"
            />
            <span className="text-[10px] text-ivory/60 tabular-nums w-8 text-right">
              {formatTime(duration)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
