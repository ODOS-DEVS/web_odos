import type { ResourceVideo } from "../types/resources";

/**
 * How a resource's video plays, decided once and defensively.
 *
 * The server converts YouTube and Vimeo links to embed URLs already, but the
 * site still refuses to frame anything that is not exactly one of those two
 * players: an iframe is the one element on the page that can load another
 * site's code, so it only ever points at a host we chose.
 */

export type VideoPlayback =
  | { type: "iframe"; src: string; provider: "youtube" | "vimeo" }
  | { type: "video"; src: string; poster: string | null };

const IFRAME_HOSTS: Record<string, "youtube" | "vimeo"> = {
  "www.youtube-nocookie.com": "youtube",
  "youtube-nocookie.com": "youtube",
  "player.vimeo.com": "vimeo",
};

function httpsUrl(raw: string | null | undefined): URL | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

/** A trusted embed URL, or null. */
export function safeEmbedUrl(raw: string | null | undefined): { src: string; provider: "youtube" | "vimeo" } | null {
  const url = httpsUrl(raw);
  if (!url) return null;
  const provider = IFRAME_HOSTS[url.hostname.toLowerCase()];
  if (!provider) return null;
  const ok =
    provider === "youtube"
      ? /^\/embed\/[A-Za-z0-9_-]{6,20}$/.test(url.pathname)
      : /^\/video\/\d{3,15}$/.test(url.pathname);
  if (!ok) return null;
  // Keep only harmless player parameters (Vimeo's private-link hash `h`).
  const keep = new URLSearchParams();
  const h = url.searchParams.get("h");
  if (provider === "vimeo" && h && /^[A-Za-z0-9]+$/.test(h)) keep.set("h", h);
  if (provider === "youtube") keep.set("rel", "0");
  const query = keep.toString();
  return { src: `${url.origin}${url.pathname}${query ? `?${query}` : ""}`, provider };
}

export function videoPlayback(video: ResourceVideo | null | undefined, poster?: string | null): VideoPlayback | null {
  if (!video) return null;
  if (video.provider === "youtube" || video.provider === "vimeo") {
    const embed = safeEmbedUrl(video.embedUrl);
    return embed ? { type: "iframe", ...embed } : null;
  }
  const file = httpsUrl(video.videoUrl);
  if (!file) return null;
  const posterUrl = httpsUrl(video.thumbnailUrl ?? poster ?? null);
  return { type: "video", src: file.toString(), poster: posterUrl ? posterUrl.toString() : null };
}

/** Width / height as a CSS aspect-ratio, defaulting to 16:9 and clamped to sane shapes. */
export function videoAspect(video: ResourceVideo | null | undefined): string {
  const w = video?.width ?? 0;
  const h = video?.height ?? 0;
  if (w > 0 && h > 0) {
    const ratio = w / h;
    if (ratio >= 0.5 && ratio <= 2.4) return `${w} / ${h}`;
  }
  return "16 / 9";
}
