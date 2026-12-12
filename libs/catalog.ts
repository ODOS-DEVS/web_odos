/**
 * What the home page asks the catalogue for.
 *
 * It used to ask for everything. All 190 products were fetched, dehydrated into
 * the HTML and shipped on every visit -- 433KB of a 753KB document -- so that
 * the page could render 25 cards and client-side filter the rest.
 *
 * `max_age_days` is not a filter here so much as a sort: the default listing is
 * ordered by `sort_order, title`, so a plain `limit` would have made "New
 * arrivals" the newest of the alphabetically-first few. With an age window the
 * API orders by `created_at desc`, which is the order this page actually wants.
 * 90 is the endpoint's own ceiling.
 *
 * One consequence worth naming: the client-side `popular` and `flash` fallbacks
 * now look within this window rather than the whole catalogue. Both are empty
 * today -- one product in the entire catalogue carries a placement tag -- and
 * the `popular` section is already guarded against rendering empty. If ODOS
 * starts tagging products, those sections should ask the API for
 * `?section=popular` rather than filtering a list client-side.
 */
/**
 * The flash products, asked for by name.
 *
 * The home page used to find these by filtering the whole product list for a
 * tag. That worked only while the list was the whole catalogue: bounding the
 * home query to the newest 48 dropped the one flash-tagged product -- it is
 * well within the age window, just not among the 48 most recent -- and the
 * "Best deals" section vanished.
 *
 * Asking the API for the placement is both cheaper and correct. A section that
 * depends on its subject happening to fall inside an unrelated page's slice is
 * a section that will disappear again the next time that slice changes.
 */
export const HOME_FLASH_QUERY = { placement: "flash-sale", limit: 8 } as const;

export const HOME_PRODUCT_QUERY = { max_age_days: 90, limit: 48 } as const;

/**
 * Pure helpers over catalogue data already fetched through TanStack Query. No data access lives here:
 * services fetch, hooks cache, and these functions filter/sort/lookup in memory.
 */
import type { Category, Product, ProductTag, Store } from "@/types/catalog";

export type ProductSort = "featured" | "price-asc" | "price-desc" | "rating";

export type ProductFilters = {
  q?: string;
  /** Category slug. */
  category?: string;
  /** Subcategory *name* as it appears on the product — not a slug. */
  subcategory?: string;
  /** Store slug. */
  store?: string;
  /** Market slug — stores are each tied to at most one physical market. */
  market?: string;
  tag?: ProductTag;
  freeDelivery?: boolean;
  sort?: ProductSort;
};

/**
 * Which stores the market page offers, and which one it is showing.
 *
 * Both the server prefetch and the client view need this answer, and they have to agree:
 * if the server warms one store's products while the view renders another, the page paints
 * the wrong catalogue and then swaps it after hydration.
 *
 * Store category is matched by *name* because that is what the store record carries, while
 * the filter in the URL is a slug — hence needing the category list to translate.
 */
export function selectMarketStores(
  stores: Store[],
  categories: Category[],
  filters: { category?: string; store?: string; market?: string },
): { visible: Store[]; selected: Store | undefined } {
  const activeCategory = categories.find((category) => category.slug === filters.category);

  const visible = stores.filter((store) => {
    if (activeCategory && store.category !== activeCategory.name) return false;
    if (filters.market && store.marketSlug !== filters.market) return false;
    return true;
  });

  // An explicit ?store= wins; otherwise show the first one rather than an empty page.
  //
  // A store that is not in the chosen market cannot be selected — the page would otherwise
  // silently show a different vendor's catalogue under the name you clicked. Both the avatar
  // strip and the sidebar filter are built from `visible`, so that combination should not
  // arise from the UI; it can still arrive in a hand-edited or stale URL.
  const selected = (filters.store ? visible.find((store) => store.slug === filters.store) : undefined) ?? visible[0];

  return { visible, selected };
}

export const isFreeDeliveryStore = (store: Store | undefined) => Boolean(store?.deliveryBadge && /free/i.test(store.deliveryBadge));

export function filterProducts(products: Product[], stores: Store[], filters: ProductFilters): Product[] {
  const storeById = new Map(stores.map((s) => [s.id, s]));
  const needle = filters.q?.trim().toLowerCase();
  const storeId = filters.store ? stores.find((s) => s.slug === filters.store)?.id : undefined;

  const result = products.filter((p) => {
    if (needle) {
      const haystack = `${p.name} ${p.description} ${p.categoryName} ${p.subcategory ?? ""} ${(p.storeId && storeById.get(p.storeId)?.name) || ""}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    if (filters.category && !p.categorySlugs.includes(filters.category)) return false;
    // Subcategory is a free-text label on the product, not a slug, so it is matched
    // case-insensitively against the names the category record advertises.
    if (filters.subcategory && (p.subcategory ?? "").toLowerCase() !== filters.subcategory.toLowerCase()) return false;
    if (filters.store && p.storeId !== storeId) return false;
    if (filters.market && (p.storeId ? storeById.get(p.storeId)?.marketSlug : undefined) !== filters.market) return false;
    if (filters.tag && !p.tags.includes(filters.tag)) return false;
    if (filters.freeDelivery && !isFreeDeliveryStore(p.storeId ? storeById.get(p.storeId) : undefined)) return false;
    return true;
  });

  switch (filters.sort) {
    case "price-asc":
      return [...result].sort((a, b) => a.price - b.price);
    case "price-desc":
      return [...result].sort((a, b) => b.price - a.price);
    case "rating":
      return [...result].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    default:
      return [...result].sort((a, b) => featuredScore(b) - featuredScore(a));
  }
}

/**
 * What "Featured" means.
 *
 * It used to mean nothing: the case fell through to `return result`, so the
 * list kept the order the API sent, which is `sort_order, title` -- in other
 * words alphabetical. The default sort on a marketplace was running
 * 6-Wheel..., Active..., Advanced..., Almond..., Antique... and no shopper
 * reads that as a recommendation.
 *
 * The weights are deliberately blunt and the reasoning is the point:
 *
 *  - **In stock dominates everything.** Featuring something nobody can buy is
 *    the worst outcome this sort can produce, so it outranks every other term
 *    combined.
 *  - **Having a photo** is the next strongest signal. A product with no image
 *    is one a shopper scrolls past, however good it is.
 *  - **Rating, damped by review count.** Five stars from one review is not
 *    better evidence than four stars from forty, and a plain average says it
 *    is. The damping is `reviews / (reviews + 5)`, so a handful of reviews
 *    counts for little and forty counts for most of it.
 *  - **A genuine discount** earns a small lift, capped so a 99% badge cannot
 *    buy the top of the page -- which is exactly what the audit found.
 *  - **Recency** breaks ties, so a shop that just listed something is not
 *    invisible behind a year of catalogue.
 *
 * Nothing here needs a request. Every term reads off the product the page has
 * already loaded.
 */
export function featuredScore(product: Product): number {
  let score = 0;

  if (product.stock > 0) score += 100;
  if (product.images.length > 0) score += 25;

  const confidence = product.reviewCount / (product.reviewCount + 5);
  score += product.rating * confidence * 8;

  const off =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? (product.compareAtPrice - product.price) / product.compareAtPrice
      : 0;
  score += Math.min(off, 0.5) * 10;

  // Days old, flattened: the difference between today and last week matters,
  // between last year and the year before does not.
  const ageDays = (Date.now() - Date.parse(product.createdAt)) / 86_400_000;
  score += Math.max(0, 10 - Math.log1p(Math.max(ageDays, 0)) * 2);

  return score;
}

/** Newest first, for "New arrivals". */
export const newestFirst = (products: Product[]) =>
  [...products].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

/**
 * The slice the related rail falls back to.
 *
 * `relatedProducts` matches on shared category or same store. Asking for the
 * product's own category covers the first and most of the second -- a shop's
 * items usually sit in the shop's category -- without the page having to carry
 * the whole catalogue to find four items.
 *
 * Returns an empty object for a product with no category, which asks for the
 * default listing rather than a nonsense filter; the rail then behaves as it
 * did before for that product.
 */
export function relatedFallbackQuery(product: { categorySlugs?: string[] | null }) {
  const category = product.categorySlugs?.[0];
  return category ? { category, limit: 24 } : { limit: 24 };
}

export function relatedProducts(all: Product[], product: Product, limit = 4) {
  return all
    .filter((p) => p.id !== product.id && (p.storeId === product.storeId || p.categorySlugs.some((c) => product.categorySlugs.includes(c))))
    .slice(0, limit);
}
