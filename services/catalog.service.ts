import { CATALOG_ENDPOINTS, FEED_ENDPOINTS } from "@/libs/api-endpoint";
import type { CategoryRead, MarketRead, MerchandisingCampaignRead, ProductRead, PromoBannerRead, StoreRead, StoreSectionDetailRead, StoreSectionRead, DealsHubRead } from "@/types/api";
import type { Campaign, CampaignDetail, Category, Market, Product, PromoBanner, Store, StoreSection, StoreSectionDetail, DealsHub, FlashEvent } from "@/types/catalog";
import { STOREFRONTS_TAG, storefrontTag } from "@/libs/storefront-tags";
import { apiFetch } from "./http";
import { toCampaign, toCategory, toMarket, toProduct, toPromoBanner, toStore, toStoreSection, toVoucher } from "./mappers";

/** The endpoint's maximum. Asking for more is a 422, not a clamp. */
const PRODUCT_PAGE_SIZE = 100;

/**
 * How many pages `products()` will follow before giving up: 2,000 products.
 *
 * Not a performance tuning knob — it is the point at which loading the whole catalogue into
 * the browser to filter it stops being reasonable, and the list views need real pagination.
 * The catalogue was 199 when this was written.
 */
const PRODUCT_PAGE_BUDGET = 20;

/** Campaign products per scroll-loaded page: whole rows of both the 3- and 4-column grids. */
export const CAMPAIGN_PAGE_SIZE = 48;

/** Query params accepted by GET /catalog/products (the API caps `limit` at 100). */
export type ProductListParams = {
  audience?: string;
  section?: string;
  placement?: string;
  flash_event?: string;
  category?: string;
  subcategory?: string;
  store_id?: string;
  max_age_days?: number;
  limit?: number;
  offset?: number;
};

export type StoreListParams = { market_slug?: string; category?: string; audience?: string };

export type { StoreSection } from "@/types/catalog";

/** What the recommendation endpoints return: a titled rail plus its products. */
export type RecommendationFeed = {
  title: string;
  subtitle: string | null;
  /** False when the API fell back to popular picks — the UI should not claim otherwise. */
  personalized: boolean;
  products: Product[];
};

type RecommendationFeedRead = {
  title: string;
  subtitle?: string | null;
  personalized?: boolean;
  products: ProductRead[];
};

const toRecommendationFeed = (feed: RecommendationFeedRead): RecommendationFeed => ({
  title: feed.title,
  subtitle: feed.subtitle ?? null,
  personalized: Boolean(feed.personalized),
  products: (feed.products ?? []).map(toProduct),
});

export const catalogService = {
  /**
   * The personalised rail. Works signed out — the API falls back to popular
   * picks and says so through `personalized`, which is why the heading comes
   * from the response rather than being hardcoded here.
   */
  async recommendedForYou(limit = 12): Promise<RecommendationFeed> {
    return toRecommendationFeed(
      await apiFetch<RecommendationFeedRead>(`${FEED_ENDPOINTS.recommendationsForYou}?limit=${limit}`, {
        revalidate: false,
      }),
    );
  },

  /** Products related to one product, ranked by the API rather than guessed from the loaded page. */
  async similarProducts(productId: string, limit = 8): Promise<RecommendationFeed> {
    return toRecommendationFeed(
      await apiFetch<RecommendationFeedRead>(
        `${FEED_ENDPOINTS.recommendationsSimilar(productId)}?limit=${limit}`,
        { revalidate: false },
      ),
    );
  },

  async categories(): Promise<Category[]> {
    const rows = await apiFetch<CategoryRead[]>(CATALOG_ENDPOINTS.categories);
    return rows.map(toCategory).sort((a, b) => a.name.localeCompare(b.name));
  },

  async markets(): Promise<Market[]> {
    const rows = await apiFetch<MarketRead[]>(CATALOG_ENDPOINTS.markets);
    return rows.map(toMarket).sort((a, b) => a.sortOrder - b.sortOrder);
  },

  async stores(params: StoreListParams = {}): Promise<Store[]> {
    const rows = await apiFetch<StoreRead[]>(CATALOG_ENDPOINTS.stores, { query: params, tags: [STOREFRONTS_TAG] });
    return rows.map(toStore);
  },

  async store(id: string): Promise<Store> {
    return toStore(await apiFetch<StoreRead>(CATALOG_ENDPOINTS.store(id), { tags: [storefrontTag(id)] }));
  },

  async storeSections(storeId: string): Promise<StoreSection[]> {
    const rows = await apiFetch<StoreSectionRead[]>(CATALOG_ENDPOINTS.storeSections(storeId));
    return rows.map(toStoreSection);
  },

  /** One shelf and its store. Separate from the list so a section page fetches only its own products. */
  async storeSection(storeId: string, sectionSlug: string): Promise<StoreSectionDetail> {
    const row = await apiFetch<StoreSectionDetailRead>(CATALOG_ENDPOINTS.storeSection(storeId, sectionSlug));
    return { ...toStoreSection(row), store: toStore(row.store) };
  },

  /**
   * Every product matching `params`, not just the first page.
   *
   * The endpoint caps `limit` at 100 and rejects anything larger with a 422, so a single
   * request silently returned a slice of a catalogue that has outgrown it. Views then
   * narrowed that slice in the browser, which is how a store with 79 products could render
   * a handful and thirteen stores could render none at all.
   *
   * Callers that genuinely want one page still pass an explicit `limit`, and get exactly that.
   */
  async products(params: ProductListParams = {}): Promise<Product[]> {
    if (params.limit !== undefined || params.offset !== undefined) {
      const rows = await apiFetch<ProductRead[]>(CATALOG_ENDPOINTS.products, { query: { ...params } });
      return rows.map(toProduct);
    }

    const collected: ProductRead[] = [];

    for (let page = 0; page < PRODUCT_PAGE_BUDGET; page += 1) {
      const rows = await apiFetch<ProductRead[]>(CATALOG_ENDPOINTS.products, {
        query: { ...params, limit: PRODUCT_PAGE_SIZE, offset: page * PRODUCT_PAGE_SIZE },
      });
      collected.push(...rows);

      // A short page is the last page — the endpoint reports no total to compare against.
      if (rows.length < PRODUCT_PAGE_SIZE) return collected.map(toProduct);
    }

    // Reaching the budget means the catalogue outgrew "fetch it all and filter in the browser".
    // Loud rather than silent: quiet truncation is the bug this function exists to fix.
    console.warn(
      `[catalog] Stopped after ${PRODUCT_PAGE_BUDGET * PRODUCT_PAGE_SIZE} products; results are incomplete. ` +
        "Move this view onto paged loading.",
    );
    return collected.map(toProduct);
  },

  /**
   * Full-text search across the catalogue. Public, and not capped at the 100-product page the
   * list endpoint returns — which is why searching cannot just filter the loaded list.
   */
  async search(query: string, limit = 50): Promise<Product[]> {
    const result = await apiFetch<{ results?: { product: ProductRead }[] }>(CATALOG_ENDPOINTS.search, {
      query: { q: query, limit },
    });
    return (result.results ?? []).map((row) => toProduct(row.product));
  },

  async product(id: string): Promise<Product> {
    return toProduct(await apiFetch<ProductRead>(CATALOG_ENDPOINTS.product(id)));
  },

  async dealProducts(params: { min_discount_percent?: number; campaign_tag?: string; limit?: number; offset?: number } = {}) {
    const rows = await apiFetch<ProductRead[]>(CATALOG_ENDPOINTS.dealProducts, { query: params });
    return rows.map(toProduct);
  },

  /** Featured first, then by the priority marketing set. Empty until a campaign is published. */
  /** The deals destination in one call. Anonymous-friendly; `claimed` flags light up when logged in. */
  async dealsHub(): Promise<DealsHub> {
    const hub = await apiFetch<DealsHubRead>(CATALOG_ENDPOINTS.dealsHub);
    return {
      sections: (hub.sections ?? []).map((s) => ({
        key: s.key,
        title: s.title,
        subtitle: s.subtitle ?? null,
        kind: s.kind,
        count: s.count ?? null,
      })),
      flashEvents: (hub.flash_events ?? []).map((e) => ({
        id: e.id,
        slug: e.slug,
        title: e.title,
        subtitle: e.subtitle ?? null,
        imageUrl: e.image_url ?? null,
        endsAt: e.ends_at,
        startsAt: e.starts_at ?? null,
        productCount: e.product_count ?? 0,
      })),
      promotions: (hub.promotions ?? []).map(toVoucher),
      dealProducts: (hub.deal_products ?? []).map(toProduct),
      campaigns: (hub.campaigns ?? []).map(toCampaign),
    };
  },

  /** Scheduled-but-unstarted flash sales, soonest first. */
  async upcomingFlashEvents(): Promise<FlashEvent[]> {
    const rows = await apiFetch<NonNullable<DealsHubRead["flash_events"]>>(CATALOG_ENDPOINTS.upcomingFlashEvents);
    return (rows ?? []).map((e) => ({
      id: e.id,
      slug: e.slug,
      title: e.title,
      subtitle: e.subtitle ?? null,
      imageUrl: e.image_url ?? null,
      endsAt: e.ends_at,
      startsAt: e.starts_at ?? null,
      productCount: e.product_count ?? 0,
    }));
  },

  /** Event ids the signed-in shopper asked to be reminded about. */
  myFlashReminders(): Promise<string[]> {
    return apiFetch<string[]>(CATALOG_ENDPOINTS.myFlashReminders, { revalidate: false });
  },

  setFlashReminder(eventId: string) {
    return apiFetch<unknown>(CATALOG_ENDPOINTS.flashReminder(eventId), { method: "POST", revalidate: false });
  },

  unsetFlashReminder(eventId: string) {
    return apiFetch<unknown>(CATALOG_ENDPOINTS.flashReminder(eventId), { method: "DELETE", revalidate: false });
  },

  async campaigns(): Promise<Campaign[]> {
    const rows = await apiFetch<MerchandisingCampaignRead[]>(CATALOG_ENDPOINTS.campaigns);
    return rows
      .map(toCampaign)
      .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || b.displayPriority - a.displayPriority);
  },

  /** One campaign and its products. Throws `ApiError` 404 when the slug is unknown. */
  /**
   * A campaign and as much of it as was asked for.
   *
   * `pages` rather than a single `limit` because the endpoint caps `limit` at
   * 100 and campaigns are bigger than that -- "New Arrivals" sweeps the whole
   * marketplace, so the card advertised 193 products while the page showed the
   * first 30 and offered no way to the rest.
   *
   * `product_count` is the true total either way; it is the products that were
   * missing, not the count that was wrong.
   */
  async campaign(slug: string, pages = 1): Promise<CampaignDetail> {
    const PAGE = 100;
    type Row = MerchandisingCampaignRead & { products?: ProductRead[]; has_more?: boolean };

    let row: Row | null = null;
    const products: ProductRead[] = [];
    let hasMore = false;

    for (let page = 0; page < pages; page += 1) {
      const chunk = await apiFetch<Row>(CATALOG_ENDPOINTS.campaign(slug), {
        query: { limit: PAGE, offset: page * PAGE },
      });
      row ??= chunk;
      products.push(...(chunk.products ?? []));
      hasMore = Boolean(chunk.has_more);
      // A short page is the end, whatever `has_more` says.
      if (!hasMore || (chunk.products ?? []).length < PAGE) break;
    }

    return {
      ...toCampaign(row as Row),
      products: products.map(toProduct),
      hasMore,
    };
  },

  /**
   * One page of a campaign's products, for infinite scroll. Every page carries
   * the campaign record too, so the first page alone is enough to render the
   * hero, and later pages only append products.
   */
  async campaignPage(slug: string, offset = 0, limit = CAMPAIGN_PAGE_SIZE): Promise<CampaignDetail> {
    type Row = MerchandisingCampaignRead & { products?: ProductRead[]; has_more?: boolean };
    const row = await apiFetch<Row>(CATALOG_ENDPOINTS.campaign(slug), { query: { limit, offset } });
    const products = row.products ?? [];
    return {
      ...toCampaign(row),
      products: products.map(toProduct),
      // A short page is the end, whatever `has_more` says.
      hasMore: Boolean(row.has_more) && products.length >= limit,
    };
  },

  async promoBanners(): Promise<PromoBanner[]> {
    const rows = await apiFetch<PromoBannerRead[]>(CATALOG_ENDPOINTS.promoBanners);
    return rows.map(toPromoBanner).sort((a, b) => a.sortOrder - b.sortOrder);
  },

  async flashSaleProducts(slug: string) {
    const rows = await apiFetch<ProductRead[]>(CATALOG_ENDPOINTS.flashSaleProducts(slug));
    return rows.map(toProduct);
  },
};
