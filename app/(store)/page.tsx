import type { Metadata } from "next";
import { HydrationBoundary } from "@tanstack/react-query";
import { HomeSections } from "@/components/home/home-sections";
import { dehydrated, getServerQueryClient, prefetchAll } from "@/libs/query-client.server";
import { organizationJsonLd, webSiteJsonLd } from "@/libs/structured-data";
import { catalogQueries, feedQueries } from "@/services/queries";
import { HOME_PRODUCT_QUERY } from "@/libs/catalog";

/**
 * The catalogue is public, so every section the shopper sees first is fetched on the server and
 * handed to the client cache already warm — `HomeSections` then reads it without a second request.
 */
// The home page is reachable as "/" and, from some links, with tracking or
// campaign params attached. One address is the one worth indexing.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const queryClient = getServerQueryClient();
  await prefetchAll(
    queryClient,
    catalogQueries.categories(),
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
  );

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
