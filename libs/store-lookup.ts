import type { Store } from "@/types/catalog";

/** `ApiError` (services/http) carries the HTTP status; read structurally so this stays dependency-free. */
function httpStatus(error: unknown): number | undefined {
  if (error instanceof Error && "status" in error && typeof error.status === "number") return error.status;
  return undefined;
}

/**
 * Resolve a storefront URL's slug to its store with the single-store endpoint.
 *
 * Storefront pages used to scan `GET /catalog/stores` for the slug. That list is
 * the shopper's "shops on ODOS": it is rotated, cached and drops stores with no
 * sellable products, so every services-only provider (and a product shop with
 * nothing in stock) rendered as not-found. `GET /catalog/stores/{idOrSlug}`
 * answers for any active store.
 *
 * A slug nobody owns is `undefined` (the page 404s). Any other failure — the
 * API being down — is rethrown, so the page shows "couldn't load" rather than
 * telling the shopper the business does not exist.
 */
export async function resolveStoreBySlug(
  slug: string,
  fetchStore: (idOrSlug: string) => Promise<Store>,
): Promise<Store | undefined> {
  const value = slug.trim();
  if (!value) return undefined;
  try {
    // The endpoint also accepts an id (the assistant and negotiation screens link
    // by id); callers redirect those to the slug URL with `isCanonicalStoreSlug`.
    return await fetchStore(value);
  } catch (error) {
    const status = httpStatus(error);
    if (status === 404 || status === 422) return undefined;
    throw error;
  }
}

/** Whether the URL already carries the store's slug (false for an id-addressed link). */
export function isCanonicalStoreSlug(store: Pick<Store, "slug">, slug: string): boolean {
  return store.slug === slug;
}
