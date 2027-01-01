import type {
  ResourceAudience,
  ResourceKind,
  ResourceListParams,
  ResourceSort,
  ResourceSummary,
} from "../types/resources";
import { RESOURCE_AUDIENCES, RESOURCE_KINDS } from "../types/resources";

/** How each kind is named: `label` on a card, `plural` where formats are browsed. */
export const KIND_COPY: Record<ResourceKind, { label: string; plural: string; blurb: string }> = {
  video: { label: "Video", plural: "Watch", blurb: "Short walkthroughs you can follow along with" },
  guide: { label: "Quick guide", plural: "Quick guides", blurb: "Step-by-step, in a few minutes" },
  spotlight: { label: "Feature spotlight", plural: "Feature spotlights", blurb: "Things ODOS does that you might have missed" },
  tip: { label: "Tip", plural: "Tips & ideas", blurb: "Small things that make a difference" },
  update: { label: "Update", plural: "What's new", blurb: "Recent changes to ODOS" },
  story: { label: "Story", plural: "Stories", blurb: "How people use ODOS" },
  faq: { label: "Questions answered", plural: "Questions answered", blurb: "Straight answers to common questions" },
};

/**
 * The interests a visitor can explore by. `hybrid_vendors` is not a choice of
 * its own: someone who sells and offers services picks either and still sees
 * the things written for both.
 */
export type InterestKey = "all" | "shoppers" | "product_vendors" | "service_providers";

export const INTERESTS: { key: InterestKey; label: string }[] = [
  { key: "all", label: "Everything" },
  { key: "shoppers", label: "For shoppers" },
  { key: "product_vendors", label: "For sellers" },
  { key: "service_providers", label: "For service providers" },
];

export const AUDIENCE_LABEL: Record<ResourceAudience, string> = {
  everyone: "Everyone",
  shoppers: "Shoppers",
  product_vendors: "Product sellers",
  service_providers: "Service providers",
  hybrid_vendors: "Products and services",
};

/** Whether a resource belongs under an interest. `everyone` belongs everywhere. */
export function matchesInterest(resource: Pick<ResourceSummary, "audiences">, interest: InterestKey): boolean {
  if (interest === "all") return true;
  const a = resource.audiences;
  if (a.length === 0 || a.includes("everyone") || a.includes(interest)) return true;
  return interest !== "shoppers" && a.includes("hybrid_vendors");
}

/** The audience chips worth showing: none when a resource is for everyone. */
export function audienceChips(audiences: ResourceAudience[]): string[] {
  if (audiences.length === 0 || audiences.includes("everyone")) return [];
  return audiences.map((a) => AUDIENCE_LABEL[a]);
}

/** "4 min watch", "3 min read", or null when nobody told us. */
export function timeLabel(resource: Pick<ResourceSummary, "kind" | "durationSeconds" | "readingMinutes">): string | null {
  if (resource.kind === "video") {
    const s = resource.durationSeconds;
    if (!s || s <= 0) return null;
    if (s < 60) return `${Math.round(s)} sec watch`;
    return `${Math.round(s / 60)} min watch`;
  }
  const m = resource.readingMinutes;
  if (!m || m <= 0) return null;
  return `${Math.max(1, Math.round(m))} min read`;
}

/** 3:25 style, for the badge on a video thumbnail. */
export function clockDuration(seconds: number | null | undefined): string | null {
  if (!seconds || seconds <= 0) return null;
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** View counts are shown only once they say something. */
export const MEANINGFUL_VIEWS = 10;

export function viewsLabel(views: number): string | null {
  if (!Number.isFinite(views) || views < MEANINGFUL_VIEWS) return null;
  const n = views >= 1000 ? `${(views / 1000).toFixed(views >= 10_000 ? 0 : 1).replace(/\.0$/, "")}k` : String(views);
  return `${n} views`;
}

/** "12 Dec 2026", in Ghana's reading order. */
export function publishedLabel(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

/* ---------- Search params ---------- */

const SORTS: ResourceSort[] = ["recommended", "newest", "popular", "relevance"];

export const SORT_LABEL: Record<ResourceSort, string> = {
  recommended: "Recommended",
  relevance: "Best match",
  newest: "Newest",
  popular: "Most viewed",
};

/** Reads `/resources/search?…` into list params, ignoring anything unknown. */
export function readSearchParams(params: URLSearchParams | Record<string, string | string[] | undefined>): ResourceListParams {
  const get = (k: string) => {
    if (params instanceof URLSearchParams) return params.get(k) ?? undefined;
    const v = params[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const out: ResourceListParams = {};
  const q = get("q")?.trim().slice(0, 120);
  if (q) out.q = q;
  const kind = get("kind");
  if (kind && (RESOURCE_KINDS as readonly string[]).includes(kind)) out.kind = kind as ResourceKind;
  const audience = get("audience");
  if (audience && (RESOURCE_AUDIENCES as readonly string[]).includes(audience)) out.audience = audience as ResourceAudience;
  const category = get("category")?.trim();
  if (category && /^[a-z0-9-]{1,80}$/.test(category)) out.category = category;
  const tag = get("tag")?.trim().toLowerCase();
  if (tag && tag.length <= 40) out.tag = tag;
  const sort = get("sort");
  if (sort && (SORTS as string[]).includes(sort)) out.sort = sort as ResourceSort;
  return out;
}

/** The query string for a set of params, in a stable order, without defaults. */
export function writeSearchParams(params: ResourceListParams): string {
  const out = new URLSearchParams();
  if (params.q?.trim()) out.set("q", params.q.trim());
  if (params.kind) out.set("kind", params.kind);
  if (params.audience) out.set("audience", params.audience);
  if (params.category) out.set("category", params.category);
  if (params.tag) out.set("tag", params.tag);
  if (params.sort && params.sort !== defaultSort(params)) out.set("sort", params.sort);
  return out.toString();
}

/** Best match when searching, the editors' order otherwise. */
export function defaultSort(params: Pick<ResourceListParams, "q">): ResourceSort {
  return params.q?.trim() ? "relevance" : "recommended";
}

export function resourceHref(slug: string) {
  return `/resources/${encodeURIComponent(slug)}`;
}

export function searchHref(params: ResourceListParams) {
  const qs = writeSearchParams(params);
  return qs ? `/resources/search?${qs}` : "/resources/search";
}
