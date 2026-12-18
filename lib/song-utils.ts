import type { SongSourceType } from "@/lib/types";

export function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = parsed.pathname.slice(1).split("/")[0];
      return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
    }

    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
      const v = parsed.searchParams.get("v");
      if (v && /^[A-Za-z0-9_-]{6,20}$/.test(v)) return v;

      const parts = parsed.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === "embed" || p === "shorts" || p === "live");
      if (embedIdx !== -1 && parts[embedIdx + 1]) {
        const id = parts[embedIdx + 1];
        return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function extractSpotifyEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host !== "open.spotify.com") return null;

    const parts = parsed.pathname.split("/").filter(Boolean);
    // Support optional locale segment like /intl-id/track/...
    const filtered = parts[0]?.startsWith("intl-") ? parts.slice(1) : parts;
    const type = filtered[0];
    const id = filtered[1];
    if (
      (type === "track" || type === "album" || type === "playlist") &&
      id &&
      /^[A-Za-z0-9]+$/.test(id)
    ) {
      return `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`;
    }
  } catch {
    return null;
  }
  return null;
}

export function detectSongSourceFromUrl(url: string): SongSourceType {
  if (extractYouTubeId(url)) return "youtube";
  if (extractSpotifyEmbedUrl(url)) return "spotify";
  return "link";
}
