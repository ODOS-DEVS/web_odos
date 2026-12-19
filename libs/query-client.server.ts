import "server-only";
import { cache } from "react";
import { dehydrate, type FetchQueryOptions, type QueryClient } from "@tanstack/react-query";
import { makeQueryClient } from "./query-client";

/** One query client per server request, shared by the layout, page and metadata of that request. */
export const getServerQueryClient = cache(makeQueryClient);

/** Serializable cache snapshot for `<HydrationBoundary state={…}>`. */
export const dehydrated = (client: QueryClient) => dehydrate(client);

// Queries differ in data type, so this list is intentionally loosely typed; each factory is typed at its definition.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PrefetchOptions = FetchQueryOptions<any, any, any, any>;

/** Prefetch several queries in parallel. Failures are swallowed: the client will retry and show its own error UI. */
export const prefetchAll = (client: QueryClient, ...options: PrefetchOptions[]) =>
  Promise.all(options.map((option) => client.prefetchQuery(option)));

/**
 * `fetchQuery` for a value the render needs, without letting the API decide
 * whether the site can be built.
 *
 * `prefetchQuery` swallows failures; `fetchQuery` throws. A statically
 * prerendered page that awaits the second has made the backend a build
 * dependency: on 18 Dec the staging API returned 502 for ninety seconds while
 * it redeployed, the home page's taxonomy fetch threw mid-prerender, and the
 * entire web deployment aborted — for a page that renders perfectly well
 * without the data, because the client fetches it again on hydration anyway.
 *
 * So failures degrade to `fallback` and the build continues. A page that
 * genuinely cannot render without a value should keep using `fetchQuery` and
 * say so; this is for the ones that are only prefetching.
 */
export async function fetchQueryOrFallback<T>(
  client: QueryClient,
  option: PrefetchOptions,
  fallback: T,
): Promise<T> {
  try {
    return (await client.fetchQuery(option)) as T;
  } catch {
    return fallback;
  }
}
