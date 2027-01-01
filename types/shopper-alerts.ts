import type { ProductRead } from "@/types/api";

/** Which listing a saved search re-runs. */
export type SavedSearchScope = "products" | "services";

export type SavedSearch = {
  id: string;
  name: string | null;
  query: string;
  scope: SavedSearchScope;
  /** Only the keys the API keeps (see `SAVED_SEARCH_FILTER_KEYS`), as strings. */
  filters: Record<string, string>;
  alertsEnabled: boolean;
  lastNotifiedAt: string | null;
  createdAt: string;
};

export type SavedSearchInput = {
  query?: string;
  scope?: SavedSearchScope;
  filters?: Record<string, string | undefined>;
  name?: string;
  alertsEnabled?: boolean;
};

export type PriceAlert = {
  productId: string;
  active: boolean;
  priceAtSubscription: number;
  currentPrice: number | null;
  lastNotifiedPrice: number | null;
  lastNotifiedAt: string | null;
  createdAt: string;
  product: {
    id: string;
    title: string;
    imageUrl: string | null;
    storeId: string | null;
    /** False while hidden, out of stock or the shop is closed: no notice is sent then. */
    available: boolean;
  } | null;
};

export type PriceAlertStatus = { productId: string; active: boolean; priceAtSubscription: number | null };

/** A Resources article or video as the search panel shows it. */
export type ResourceSuggestion = {
  id: string;
  slug: string;
  kind: string;
  title: string;
  summary: string;
  coverImageUrl: string | null;
  readingMinutes: number | null;
  durationSeconds: number | null;
  membersOnly: boolean;
};

export type SiteSuggestions = {
  query: string;
  resources: ResourceSuggestion[];
  didYouMean: string | null;
};

// ---- Wire shapes ---------------------------------------------------------

export type SavedSearchRead = {
  id: string;
  name: string | null;
  query: string;
  scope: SavedSearchScope;
  filters: Record<string, string>;
  alerts_enabled: boolean;
  last_notified_at: string | null;
  created_at: string;
};

export type PriceAlertRead = {
  product_id: string;
  active: boolean;
  price_at_subscription: number;
  current_price: number | null;
  last_notified_price: number | null;
  last_notified_at: string | null;
  created_at: string;
  product: { id: string; title: string; image_url: string | null; store_id: string | null; available: boolean } | null;
};

export type ResourceSuggestionRead = {
  id: string;
  slug: string;
  kind: string;
  title: string;
  summary: string;
  cover_image_url: string | null;
  reading_minutes: number | null;
  duration_seconds: number | null;
  is_members_only: boolean;
};

export type SearchSuggestRead = {
  query: string;
  products: ProductRead[];
  services: unknown[];
  stores: unknown[];
  categories: unknown[];
  resources: ResourceSuggestionRead[];
  total: number;
  did_you_mean: string | null;
};
