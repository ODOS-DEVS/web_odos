/**
 * The home page's arrangement, as this build understands it.
 *
 * Pure: it takes whatever arrived over the network and returns something safe
 * to render. No fetching lives here -- `services/homepage.service.ts` does
 * that and hands the result straight to `normaliseLayout`.
 */
/** Every section this storefront knows how to render, in its built-in order. */
export const SECTION_KEYS = [
  "hero",
  "categories",
  "deals",
  "promo_banners",
  "stores",
  "campaigns",
  "feed",
  "recently_viewed",
  "new_arrivals",
  "services",
  "markets",
  "how_it_works",
  "faq",
] as const;

export type SectionKey = (typeof SECTION_KEYS)[number];

export type HomeSectionConfig = {
  key: SectionKey;
  enabled: boolean;
  /** Null means "use the wording this component ships with". */
  title: string | null;
  subtitle: string | null;
  limit: number | null;
  featured: string[];
};

export type HomeLayout = {
  sections: HomeSectionConfig[];
  /** True when nothing has been published and these are this app's own defaults. */
  isDefault: boolean;
};

type SectionRead = {
  key?: unknown;
  enabled?: unknown;
  title?: unknown;
  subtitle?: unknown;
  limit?: unknown;
  featured?: unknown;
};

type LayoutRead = { sections?: unknown; is_default?: unknown };

const KNOWN = new Set<string>(SECTION_KEYS);

/** This app's own order, used whenever the API has nothing better to say. */
export function defaultLayout(): HomeLayout {
  return {
    sections: SECTION_KEYS.map((key) => ({
      key,
      enabled: true,
      title: null,
      subtitle: null,
      limit: null,
      featured: [],
    })),
    isDefault: true,
  };
}

const text = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
};

/**
 * Turns whatever arrived into something safe to render.
 *
 * This is the one place the layout is trusted, so it is the one place that has
 * to assume nothing. The payload is admin-authored, travels as JSON, and
 * decides the order of the marketplace's front door — a wrong type here is a
 * blank home page, so every field is checked rather than cast.
 *
 * Unknown keys are dropped: a section this build cannot render would occupy a
 * position and draw nothing. Known keys the payload never mentions are
 * added, enabled, in their designed spot when it still exists and otherwise last — the storefront and the backend deploy separately, and
 * absence means "nobody expressed a preference", not "hide it".
 */
export function normaliseLayout(raw: unknown): HomeLayout {
  if (!raw || typeof raw !== "object") return defaultLayout();

  const payload = raw as LayoutRead;
  const rows = Array.isArray(payload.sections) ? (payload.sections as SectionRead[]) : [];

  const sections: HomeSectionConfig[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const key = typeof row.key === "string" ? row.key : "";
    if (!KNOWN.has(key) || seen.has(key)) continue;
    seen.add(key);

    const limit =
      typeof row.limit === "number" && Number.isFinite(row.limit) && row.limit > 0
        ? Math.floor(row.limit)
        : null;

    sections.push({
      key: key as SectionKey,
      // Anything that is not an explicit `false` is on. A missing flag on a
      // section somebody added by hand should show it, not hide it.
      enabled: row.enabled !== false,
      title: text(row.title),
      subtitle: text(row.subtitle),
      limit,
      featured: Array.isArray(row.featured)
        ? row.featured.filter((item): item is string => typeof item === "string" && item.trim() !== "")
        : [],
    });
  }

  // A section the payload predates goes where it was designed to sit when that
  // spot still exists -- its built-in neighbours stored side by side, as with
  // "services" between new arrivals and markets. A layout rearranged by hand
  // has no such spot, so there it goes last.
  const stored = sections.map((section) => section.key as string);
  SECTION_KEYS.forEach((key, index) => {
    if (seen.has(key)) return;
    const row: HomeSectionConfig = { key, enabled: true, title: null, subtitle: null, limit: null, featured: [] };
    const before = SECTION_KEYS[index - 1];
    const after = SECTION_KEYS[index + 1];
    const at = before ? stored.indexOf(before) : -1;
    const slot =
      at >= 0 && stored[at + 1] === after ? sections.findIndex((section) => section.key === before) + 1 : sections.length;
    sections.splice(slot, 0, row);
    seen.add(key);
  });

  // Every section switched off would be a blank page. The backend refuses to
  // store that; this refuses to render it, because the two deploy apart and
  // only one of them is in front of the shopper.
  if (!sections.some((section) => section.enabled)) return defaultLayout();

  return { sections, isDefault: payload.is_default === true };
}
