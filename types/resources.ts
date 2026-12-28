/**
 * The Resources hub: ODOS's explore / learn / get-more-out-of-it destination.
 *
 * Everything here is the camelCase shape the site works with. The wire shape
 * (snake_case) and the mapping live in `libs/resource-mappers.ts`.
 */

export const RESOURCE_KINDS = ["video", "guide", "spotlight", "tip", "update", "story", "faq"] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

export const RESOURCE_AUDIENCES = [
  "everyone",
  "shoppers",
  "product_vendors",
  "service_providers",
  "hybrid_vendors",
] as const;
export type ResourceAudience = (typeof RESOURCE_AUDIENCES)[number];

export type CtaRequirement = "none" | "signed_in" | "vendor" | "product_vendor" | "service_provider";

export type ResourceSort = "recommended" | "newest" | "popular" | "relevance";

export type VideoProvider = "cloudinary" | "youtube" | "vimeo" | "file";

export type ResourceVideo = {
  provider: VideoProvider;
  embedUrl: string | null;
  videoUrl: string | null;
  thumbnailUrl: string | null;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
};

export type ResourceCategoryRef = { id: string; slug: string; title: string };

export type ResourceCta = { label: string; href: string; requires: CtaRequirement };

export type ResourceStats = { views: number; helpful: number; notHelpful: number };

export type ResourceSummary = {
  id: string;
  slug: string;
  kind: ResourceKind;
  title: string;
  summary: string;
  coverImageUrl: string | null;
  category: ResourceCategoryRef | null;
  tags: string[];
  audiences: ResourceAudience[];
  isFeatured: boolean;
  isMembersOnly: boolean;
  publishedAt: string | null;
  updatedAt: string | null;
  readingMinutes: number | null;
  durationSeconds: number | null;
  video: ResourceVideo | null;
  featureKey: string | null;
  cta: ResourceCta | null;
  stats: ResourceStats;
};

export type StepItem = { title: string; text: string; imageUrl: string | null };
export type QaItem = { q: string; a: string };

export type ResourceBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; text: string }
  | { type: "steps"; items: StepItem[] }
  | { type: "tip"; text: string }
  | { type: "image"; url: string; caption: string | null }
  | { type: "list"; items: string[] }
  | { type: "qa"; items: QaItem[] };

export type ResourceFeedback = "helpful" | "not_helpful";

export type ResourceDetail = ResourceSummary & {
  body: ResourceBlock[];
  related: ResourceSummary[];
  viewer: { bookmarked: boolean | null; feedback: ResourceFeedback | null };
};

export type ResourceCategory = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  icon: string | null;
  /** Who the topic is mainly written for (a hint for ordering, not a filter). */
  audience: ResourceAudience | null;
  count: number;
};

export type ResourceSectionKind = "featured" | "collection" | "latest" | "popular" | "for_you" | "category" | "kind";

export type ResourceSection = {
  id: string;
  title: string;
  subtitle: string | null;
  kind: ResourceSectionKind;
  resources: ResourceSummary[];
};

export type ResourceHome = {
  sections: ResourceSection[];
  categories: ResourceCategory[];
  kinds: { kind: ResourceKind; count: number }[];
  /** The viewer's audiences, as the server worked them out. */
  audience: ResourceAudience[];
};

export type ResourceListParams = {
  q?: string;
  kind?: ResourceKind;
  category?: string;
  audience?: ResourceAudience;
  tag?: string;
  sort?: ResourceSort;
};

export type ResourcePage = { items: ResourceSummary[]; total: number; limit: number; offset: number };

export type ResourceSuggestionInput = { topic: string; details?: string; audience?: ResourceAudience };
