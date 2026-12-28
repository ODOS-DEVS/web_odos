import type { Metadata } from "next";
import { HydrationBoundary } from "@tanstack/react-query";
import { HomeSections } from "@/components/home/home-sections";
import type { Category } from "@/types/catalog";
import { dehydrated, fetchQueryOrFallback, getServerQueryClient, prefetchAll } from "@/libs/query-client.server";
import { organizationJsonLd, webSiteJsonLd } from "@/libs/structured-data";
import { catalogQueries, feedQueries, serviceQueries } from "@/services/queries";
import { HOME_SERVICES_QUERY } from "@/libs/home-rows";
import { HOME_PRODUCT_QUERY } from "@/libs/catalog";
import { heroCategorySlugs } from "@/libs/hero-photos";

/**
 * The catalogue is public, so every section the shopper sees first is fetched on the server and
 * handed to the client cache already warm — `HomeSections` then reads it without a second request.
 */
// The home page is reachable as "/" and, from some links, with tracking or
// campaign params attached. One address is the one worth indexing.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const queryClient = getServerQueryClient();

  /**
   * The taxonomy first, because the next prefetch depends on knowing it.
   *
   * `useStockedCategories` asks, per category, whether anything is in it —
   * and on a backend that does not yet send `product_count`, that is one
   * request each. Left to the client those were nine round trips fired after
   * hydration, on the connections ODOS shoppers actually use. Resolved here
   * they are nine small parallel fetches inside a render that is already
   * making eight, and the browser finds every answer in the hydrated cache.
   *
   * Each probe is one row, and the hook reads the same key, so the cost to the
   * document is a few kilobytes against nine fewer round trips. When the
   * backend ships `product_count` this loop finds nothing to do and stops.
   */
  // Degrades rather than throwing: this is an optimisation (it decides which
  // stock probes to prefetch), and letting it abort the prerender made the
  // whole site undeployable whenever the API blinked.
  const categories = await fetchQueryOrFallback(
    queryClient,
    catalogQueries.categories(),
    [] as Category[],
  );
  const stockProbes = categories
    .filter((category) => category.productCount === null)
    .map((category) => catalogQueries.products({ category: category.slug, limit: 1 }));

  await prefetchAll(
    queryClient,
    // The arrangement itself. Prefetched rather than fetched in the browser
    // so the first paint is already in the administrator's order -- otherwise
    // the page renders its built-in order and reshuffles after hydration,
    // which is worse than not being arrangeable at all.
    catalogQueries.homepageLayout(),
    ...stockProbes,
    catalogQueries.stores(),
    catalogQueries.products(HOME_PRODUCT_QUERY),
    // Everything the deals section shows -- flash events, markdowns and promo
    // codes -- arrives in this one payload, and it is the same one /deals is
    // built from. It replaced three separate prefetches for three sections
    // that were showing each other's products.
    catalogQueries.dealsHub(),
    catalogQueries.markets(),
    catalogQueries.promoBanners(),
    // Without this the campaigns row renders its skeleton on the server and the promos slot
    // looks empty on first paint — including the default card that fills it when nothing is on.
    catalogQueries.campaigns(),
    feedQueries.home(),
    serviceQueries.list(HOME_SERVICES_QUERY),
    serviceQueries.categories(),
  );

  // UX-003: the hero's tiles, photographed on the server so they arrive in the
  // HTML. Needs the stock probes above to know which three categories show.
  const heroSlugs = heroCategorySlugs(categories, (slug) => {
    const probe = queryClient.getQueryData(catalogQueries.products({ category: slug, limit: 1 }).queryKey);
    return probe ? probe.length > 0 : undefined;
  });
  await prefetchAll(queryClient, catalogQueries.heroPhotos(heroSlugs));

  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      {/* Who ODOS is, and that it has a search worth sending a query to. Nothing
          said either before, so a search engine had no brand to show and no
          site-search box to offer. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([organizationJsonLd(), webSiteJsonLd()]).replace(/</g, "\\u003c"),
        }}
      />
      <HomeSections />
    </HydrationBoundary>
  );
}
