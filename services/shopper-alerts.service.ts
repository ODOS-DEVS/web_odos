import { apiFetch } from "./http";
import type {
  PriceAlert,
  PriceAlertRead,
  PriceAlertStatus,
  ResourceSuggestionRead,
  SavedSearch,
  SavedSearchInput,
  SavedSearchRead,
  SearchSuggestRead,
  SiteSuggestions,
} from "@/types/shopper-alerts";

/** Endpoints for one-search, saved searches and price alerts. Every `/me/*` call is scoped to the token. */
export const SHOPPER_ALERT_ENDPOINTS = {
  suggest: "/search/suggest",
  didYouMean: "/search/did-you-mean",
  savedSearches: "/me/saved-searches",
  savedSearch: (id: string) => `/me/saved-searches/${encodeURIComponent(id)}`,
  priceAlerts: "/me/price-alerts",
  priceAlert: (productId: string) => `/me/price-alerts/${encodeURIComponent(productId)}`,
} as const;

const toSavedSearch = (row: SavedSearchRead): SavedSearch => ({
  id: row.id,
  name: row.name,
  query: row.query,
  scope: row.scope,
  filters: row.filters ?? {},
  alertsEnabled: row.alerts_enabled,
  lastNotifiedAt: row.last_notified_at,
  createdAt: row.created_at,
});

const toPriceAlert = (row: PriceAlertRead): PriceAlert => ({
  productId: row.product_id,
  active: row.active,
  priceAtSubscription: Number(row.price_at_subscription),
  currentPrice: row.current_price == null ? null : Number(row.current_price),
  lastNotifiedPrice: row.last_notified_price == null ? null : Number(row.last_notified_price),
  lastNotifiedAt: row.last_notified_at,
  createdAt: row.created_at,
  product: row.product
    ? {
        id: row.product.id,
        title: row.product.title,
        imageUrl: row.product.image_url,
        storeId: row.product.store_id,
        available: row.product.available,
      }
    : null,
});

const toResource = (r: ResourceSuggestionRead) => ({
  id: r.id,
  slug: r.slug,
  kind: r.kind,
  title: r.title,
  summary: r.summary,
  coverImageUrl: r.cover_image_url,
  readingMinutes: r.reading_minutes,
  durationSeconds: r.duration_seconds,
  membersOnly: r.is_members_only,
});

export const shopperAlertsService = {
  /**
   * Resources matches plus a "did you mean". Products, services, stores and
   * categories are fetched by the header's existing queries (whose cache the
   * results page shares), so only the groups nothing else provides are asked for.
   * The API still counts the other kinds when deciding whether to offer a correction.
   */
  async suggest(query: string, signal?: AbortSignal): Promise<SiteSuggestions> {
    const row = await apiFetch<SearchSuggestRead>(SHOPPER_ALERT_ENDPOINTS.suggest, {
      query: { q: query, include: "resources", limit: 4 },
      revalidate: 60,
      signal,
    });
    return { query: row.query, resources: (row.resources ?? []).map(toResource), didYouMean: row.did_you_mean };
  },

  async didYouMean(query: string): Promise<string | null> {
    const row = await apiFetch<{ did_you_mean: string | null }>(SHOPPER_ALERT_ENDPOINTS.didYouMean, {
      query: { q: query },
      revalidate: 300,
    });
    return row.did_you_mean ?? null;
  },

  async listSavedSearches(): Promise<SavedSearch[]> {
    const rows = await apiFetch<SavedSearchRead[]>(SHOPPER_ALERT_ENDPOINTS.savedSearches, { revalidate: false });
    return rows.map(toSavedSearch);
  },

  /** Idempotent on the server: the same query and filters return the existing save. */
  async createSavedSearch(input: SavedSearchInput): Promise<SavedSearch> {
    const filters = Object.fromEntries(Object.entries(input.filters ?? {}).filter(([, v]) => v !== undefined && v !== ""));
    return toSavedSearch(
      await apiFetch<SavedSearchRead>(SHOPPER_ALERT_ENDPOINTS.savedSearches, {
        method: "POST",
        body: {
          query: input.query ?? "",
          scope: input.scope ?? "products",
          filters,
          name: input.name,
          alerts_enabled: input.alertsEnabled ?? true,
        },
      }),
    );
  },

  async updateSavedSearch(id: string, patch: { name?: string; alertsEnabled?: boolean }): Promise<SavedSearch> {
    return toSavedSearch(
      await apiFetch<SavedSearchRead>(SHOPPER_ALERT_ENDPOINTS.savedSearch(id), {
        method: "PATCH",
        body: { name: patch.name, alerts_enabled: patch.alertsEnabled },
      }),
    );
  },

  async deleteSavedSearch(id: string): Promise<void> {
    await apiFetch<void>(SHOPPER_ALERT_ENDPOINTS.savedSearch(id), { method: "DELETE" });
  },

  async listPriceAlerts(): Promise<PriceAlert[]> {
    const rows = await apiFetch<PriceAlertRead[]>(SHOPPER_ALERT_ENDPOINTS.priceAlerts, { revalidate: false });
    return rows.map(toPriceAlert);
  },

  async priceAlertStatus(productId: string): Promise<PriceAlertStatus> {
    const row = await apiFetch<{ product_id: string; active: boolean; price_at_subscription: number | null }>(
      SHOPPER_ALERT_ENDPOINTS.priceAlert(productId),
      { revalidate: false },
    );
    return {
      productId: row.product_id,
      active: row.active,
      priceAtSubscription: row.price_at_subscription == null ? null : Number(row.price_at_subscription),
    };
  },

  /** The reference price is read on the server; the client never sends one. */
  async watchPrice(productId: string): Promise<PriceAlert> {
    return toPriceAlert(
      await apiFetch<PriceAlertRead>(SHOPPER_ALERT_ENDPOINTS.priceAlert(productId), { method: "PUT" }),
    );
  },

  async unwatchPrice(productId: string): Promise<void> {
    await apiFetch<void>(SHOPPER_ALERT_ENDPOINTS.priceAlert(productId), { method: "DELETE" });
  },
};
