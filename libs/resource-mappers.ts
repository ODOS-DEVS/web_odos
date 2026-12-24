import type {
  CtaRequirement,
  ResourceAudience,
  ResourceBlock,
  ResourceCategory,
  ResourceDetail,
  ResourceHome,
  ResourceKind,
  ResourcePage,
  ResourceSection,
  ResourceSectionKind,
  ResourceSummary,
  ResourceVideo,
  VideoProvider,
} from "../types/resources";
import { RESOURCE_AUDIENCES, RESOURCE_KINDS } from "../types/resources";

/**
 * Wire (snake_case) to site (camelCase) for the Resources API.
 *
 * Defensive on purpose: the API is new and the admin who fills it is a person.
 * A field that is missing or the wrong type becomes a sensible empty value
 * rather than a crash halfway down the hub, and a block of a type this site
 * does not know is dropped instead of rendered as something it is not.
 */

type Json = Record<string, unknown>;

const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const strOrNull = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const numOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const KIND_SET = new Set<string>(RESOURCE_KINDS);
const AUDIENCE_SET = new Set<string>(RESOURCE_AUDIENCES);
const PROVIDERS = new Set<VideoProvider>(["cloudinary", "youtube", "vimeo", "file"]);
const REQUIRES = new Set<CtaRequirement>(["none", "signed_in", "vendor", "product_vendor", "service_provider"]);
const SECTION_KINDS = new Set<ResourceSectionKind>([
  "featured",
  "collection",
  "latest",
  "popular",
  "for_you",
  "category",
  "kind",
]);

export function toKind(v: unknown): ResourceKind {
  return typeof v === "string" && KIND_SET.has(v) ? (v as ResourceKind) : "guide";
}

export function toAudiences(v: unknown): ResourceAudience[] {
  return arr(v).filter((a): a is ResourceAudience => typeof a === "string" && AUDIENCE_SET.has(a));
}

function toVideo(v: unknown): ResourceVideo | null {
  if (!isObj(v)) return null;
  const provider = str(v.provider) as VideoProvider;
  if (!PROVIDERS.has(provider)) return null;
  return {
    provider,
    embedUrl: strOrNull(v.embed_url),
    videoUrl: strOrNull(v.video_url),
    thumbnailUrl: strOrNull(v.thumbnail_url),
    width: numOrNull(v.width),
    height: numOrNull(v.height),
    durationSeconds: numOrNull(v.duration_seconds),
  };
}

export function toResourceSummary(raw: unknown): ResourceSummary {
  const r = isObj(raw) ? raw : {};
  const category = isObj(r.category) && str(r.category.slug)
    ? { id: str(r.category.id), slug: str(r.category.slug), title: str(r.category.title) }
    : null;
  const cta =
    isObj(r.cta) && str(r.cta.label) && str(r.cta.href)
      ? {
          label: str(r.cta.label),
          href: str(r.cta.href),
          requires: REQUIRES.has(r.cta.requires as CtaRequirement) ? (r.cta.requires as CtaRequirement) : "none",
        }
      : null;
  const stats = isObj(r.stats) ? r.stats : {};
  const video = toVideo(r.video);
  return {
    id: str(r.id),
    slug: str(r.slug),
    kind: toKind(r.kind),
    title: str(r.title),
    summary: str(r.summary),
    coverImageUrl: strOrNull(r.cover_image_url),
    category,
    tags: arr(r.tags).filter((t): t is string => typeof t === "string" && t.length > 0),
    audiences: toAudiences(r.audiences),
    isFeatured: r.is_featured === true,
    isMembersOnly: r.is_members_only === true,
    publishedAt: strOrNull(r.published_at),
    updatedAt: strOrNull(r.updated_at),
    readingMinutes: numOrNull(r.reading_minutes),
    durationSeconds: numOrNull(r.duration_seconds) ?? video?.durationSeconds ?? null,
    video,
    featureKey: strOrNull(r.feature_key),
    cta,
    stats: { views: num(stats.views), helpful: num(stats.helpful), notHelpful: num(stats.not_helpful) },
  };
}

export function toBlocks(raw: unknown): ResourceBlock[] {
  const out: ResourceBlock[] = [];
  for (const b of arr(raw)) {
    if (!isObj(b)) continue;
    switch (b.type) {
      case "paragraph":
      case "heading":
      case "tip":
        if (str(b.text)) out.push({ type: b.type, text: str(b.text) });
        break;
      case "image":
        if (str(b.url)) out.push({ type: "image", url: str(b.url), caption: strOrNull(b.caption) });
        break;
      case "list": {
        const items = arr(b.items).filter((i): i is string => typeof i === "string" && i.length > 0);
        if (items.length) out.push({ type: "list", items });
        break;
      }
      case "steps": {
        const items = arr(b.items)
          .filter(isObj)
          .map((i) => ({ title: str(i.title), text: str(i.text), imageUrl: strOrNull(i.image_url) }))
          .filter((i) => i.title || i.text);
        if (items.length) out.push({ type: "steps", items });
        break;
      }
      case "qa": {
        const items = arr(b.items)
          .filter(isObj)
          .map((i) => ({ q: str(i.q), a: str(i.a) }))
          .filter((i) => i.q && i.a);
        if (items.length) out.push({ type: "qa", items });
        break;
      }
    }
  }
  return out;
}

export function toResourceDetail(raw: unknown): ResourceDetail {
  const r = isObj(raw) ? raw : {};
  const viewer = isObj(r.viewer) ? r.viewer : {};
  const feedback = viewer.feedback === "helpful" || viewer.feedback === "not_helpful" ? viewer.feedback : null;
  return {
    ...toResourceSummary(r),
    body: toBlocks(r.body),
    related: arr(r.related).map(toResourceSummary).filter((x) => x.slug),
    viewer: { bookmarked: typeof viewer.bookmarked === "boolean" ? viewer.bookmarked : null, feedback },
  };
}

export function toResourceCategory(raw: unknown): ResourceCategory {
  const c = isObj(raw) ? raw : {};
  return {
    id: str(c.id),
    slug: str(c.slug),
    title: str(c.title),
    description: strOrNull(c.description),
    icon: strOrNull(c.icon),
    audience: typeof c.audience === "string" && AUDIENCE_SET.has(c.audience) ? (c.audience as ResourceAudience) : null,
    count: num(c.count),
  };
}

export function toResourceHome(raw: unknown): ResourceHome {
  const h = isObj(raw) ? raw : {};
  const sections: ResourceSection[] = arr(h.sections)
    .filter(isObj)
    .map((s) => ({
      id: str(s.id),
      title: str(s.title),
      subtitle: strOrNull(s.subtitle),
      kind: SECTION_KINDS.has(s.kind as ResourceSectionKind) ? (s.kind as ResourceSectionKind) : "collection",
      resources: arr(s.resources).map(toResourceSummary).filter((x) => x.slug),
    }))
    .filter((s) => s.resources.length > 0);
  return {
    sections,
    categories: arr(h.categories).map(toResourceCategory).filter((c) => c.slug),
    kinds: arr(h.kinds)
      .filter(isObj)
      .filter((k) => typeof k.kind === "string" && KIND_SET.has(k.kind) && num(k.count) > 0)
      .map((k) => ({ kind: k.kind as ResourceKind, count: num(k.count) })),
    audience: toAudiences(h.audience),
  };
}

export function toResourcePage(raw: unknown): ResourcePage {
  const p = isObj(raw) ? raw : {};
  const items = arr(p.items).map(toResourceSummary).filter((x) => x.slug);
  return { items, total: num(p.total), limit: num(p.limit), offset: num(p.offset) };
}

/** `{items:[...]}` (bookmarks, history) or a bare array, either way a list. */
export function toResourceList(raw: unknown): ResourceSummary[] {
  const list = Array.isArray(raw) ? raw : isObj(raw) ? arr(raw.items) : [];
  return list.map(toResourceSummary).filter((x) => x.slug);
}
