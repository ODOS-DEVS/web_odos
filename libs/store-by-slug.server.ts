import "server-only";
import { getServerQueryClient } from "@/libs/query-client.server";
import { resolveStoreBySlug } from "@/libs/store-lookup";
import { catalogQueries } from "@/services/queries";
import type { Store } from "@/types/catalog";

/**
 * The store behind a `/stores/[slug]/…` URL, for server pages and their
 * `generateMetadata`. Goes through the per-request query client, so metadata
 * and page share one request, and the result is in the dehydrated cache under
 * the same key `useStoreBySlug` reads on the client.
 */
export function loadStoreBySlug(slug: string): Promise<Store | undefined> {
  const queryClient = getServerQueryClient();
  return resolveStoreBySlug(slug, (idOrSlug) => queryClient.fetchQuery(catalogQueries.store(idOrSlug)));
}
