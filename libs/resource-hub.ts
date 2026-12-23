import type { ResourceCategory, ResourceSection, ResourceSummary } from "../types/resources";
import { matchesInterest, type InterestKey } from "./resource-format";

/**
 * How the Resources hub is put together from what the API returns.
 *
 * The hub has four parts -- the topic index, "Start here", "What's new" and the
 * full library -- and each resource appears in at most one of the two curated
 * blocks, so the page never shows the same item twice in a row.
 */

/** The hub loads the library in pages this large (the API's maximum), so it usually arrives in one. */
export const HUB_PAGE_SIZE = 60;

/** Which interest a topic is mainly written for, from its audience hint. */
function topicInterest(category: Pick<ResourceCategory, "audience">): InterestKey | null {
  switch (category.audience) {
    case "shoppers":
      return "shoppers";
    case "product_vendors":
    case "hybrid_vendors":
      return "product_vendors";
    case "service_providers":
      return "service_providers";
    default:
      return null;
  }
}

export type TopicEntry = {
  category: ResourceCategory;
  /** The first few resources in the editors' order. */
  items: ResourceSummary[];
  /** How many there are under this topic for the chosen interest. */
  total: number;
};

/**
 * The topic index: every active topic with its first `perTopic` resources.
 *
 * `items` is the loaded library for the current interest (already narrowed by
 * the server). When the whole library is loaded the counts are exact; when it
 * is not, "Everything" falls back to the topic's published count. Topics
 * written for the chosen interest come first; topics with nothing for it are
 * left out rather than shown empty.
 */
export function buildTopicIndex(
  categories: ResourceCategory[],
  items: ResourceSummary[],
  interest: InterestKey,
  { perTopic = 4, complete = true }: { perTopic?: number; complete?: boolean } = {},
): TopicEntry[] {
  const bySlug = new Map<string, ResourceSummary[]>();
  for (const r of items) {
    const slug = r.category?.slug;
    if (!slug || !matchesInterest(r, interest)) continue;
    const list = bySlug.get(slug) ?? [];
    list.push(r);
    bySlug.set(slug, list);
  }
  const entries = categories
    .map((category, order) => {
      const list = bySlug.get(category.slug) ?? [];
      const total = complete || interest !== "all" ? list.length : Math.max(list.length, category.count);
      return { category, items: list.slice(0, perTopic), total, order };
    })
    .filter((e) => e.items.length > 0);
  if (interest !== "all") {
    const rank = (c: ResourceCategory) => (topicInterest(c) === interest ? 0 : 1);
    entries.sort((a, b) => rank(a.category) - rank(b.category) || a.order - b.order);
  }
  return entries.map(({ category, items: list, total }) => ({ category, items: list, total }));
}

/**
 * "Start here": up to `max` hand-picked resources for the interest. The
 * featured section leads; for a narrower interest, the editors' other rows
 * top it up. Updates are news, not a starting point, so they go to
 * "What's new" instead.
 */
export function pickStartHere(sections: ResourceSection[], interest: InterestKey, max = 3): ResourceSummary[] {
  const ordered = [
    ...sections.filter((s) => s.kind === "featured"),
    ...sections.filter((s) => s.kind === "collection" || s.kind === "for_you" || s.kind === "category"),
  ];
  const out: ResourceSummary[] = [];
  const seen = new Set<string>();
  for (const s of ordered) {
    for (const r of s.resources) {
      if (out.length >= max) return out;
      if (seen.has(r.id) || r.kind === "update" || !matchesInterest(r, interest)) continue;
      // Only the featured row speaks for "Everything"; the rest are topical.
      if (interest === "all" && s.kind !== "featured") continue;
      seen.add(r.id);
      out.push(r);
    }
  }
  return out;
}

/** When a resource last changed, for sorting news. */
function stamp(r: ResourceSummary): number {
  const t = Date.parse(r.publishedAt ?? r.updatedAt ?? "");
  return Number.isNaN(t) ? 0 : t;
}

/**
 * "What's new": announcements first, newest first, then the latest additions,
 * skipping anything already in "Start here".
 */
export function pickWhatsNew(
  library: ResourceSummary[],
  sections: ResourceSection[],
  interest: InterestKey,
  exclude: Iterable<string>,
  max = 5,
): ResourceSummary[] {
  const skip = new Set(exclude);
  const updates = library.filter((r) => r.kind === "update").sort((a, b) => stamp(b) - stamp(a));
  const latest = sections.filter((s) => s.kind === "latest").flatMap((s) => s.resources);
  const out: ResourceSummary[] = [];
  for (const r of [...updates, ...latest]) {
    if (out.length >= max) break;
    if (skip.has(r.id) || !matchesInterest(r, interest)) continue;
    skip.add(r.id);
    out.push(r);
  }
  return out;
}
