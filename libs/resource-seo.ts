import type { ResourceDetail } from "../types/resources";
import { plainText } from "./resource-body";
import { videoPlayback } from "./resource-embed";

/**
 * JSON-LD for a resource page.
 *
 * A `VideoObject` only when there is a real, playable asset and a thumbnail --
 * Google requires both, and claiming a video that is not there is the sort of
 * structured data that gets a site's rich results withdrawn. Everything else
 * is an `Article`.
 */
export function resourceJsonLd(resource: ResourceDetail, site: string) {
  const base = site.replace(/\/$/, "");
  const url = `${base}/resources/${encodeURIComponent(resource.slug)}`;
  const description = plainText(resource.summary) || resource.title;
  const publisher = { "@type": "Organization", name: "ODOS", url: base };
  const image = resource.coverImageUrl ?? resource.video?.thumbnailUrl ?? null;

  const playback = resource.kind === "video" ? videoPlayback(resource.video) : null;
  if (playback && image) {
    const seconds = resource.durationSeconds;
    return {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: resource.title,
      description,
      thumbnailUrl: [image],
      uploadDate: resource.publishedAt ?? undefined,
      ...(seconds && seconds > 0 ? { duration: isoDuration(seconds) } : {}),
      ...(playback.type === "iframe" ? { embedUrl: playback.src } : { contentUrl: playback.src }),
      url,
      publisher,
    };
  }

  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: resource.title.slice(0, 110),
    description,
    ...(image ? { image: [image] } : {}),
    datePublished: resource.publishedAt ?? undefined,
    dateModified: resource.updatedAt ?? resource.publishedAt ?? undefined,
    mainEntityOfPage: url,
    author: publisher,
    publisher,
  };
}

/** PT#M#S */
export function isoDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `PT${h ? `${h}H` : ""}${m ? `${m}M` : ""}${s || (!h && !m) ? `${s}S` : ""}`;
}
