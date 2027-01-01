import type { Metadata } from "next";
import { HydrationBoundary } from "@tanstack/react-query";
import type { MarketActiveFilters } from "@/components/market/market-filters";
import { MarketView } from "@/components/market/market-view";
import { dehydrated, getServerQueryClient, prefetchAll } from "@/libs/query-client.server";
import { selectMarketStores } from "@/libs/catalog";
import { first } from "@/libs/url";
import { catalogQueries } from "@/services/queries";
import { pageMetadata } from "@/libs/page-metadata";

function parseFilters(raw: Record<string, string | string[] | undefined>): MarketActiveFilters {
  return {
    category: first(raw.category),
    store: first(raw.store),
    market: first(raw.market),
    free: first(raw.free),
    sale: first(raw.sale),
  };
}

export const metadata: Metadata = pageMetadata({
  title: "Market",
  description: "Browse shops on ODOS by market and category.",
  path: "/market",
});

export default async function MarketPage({ searchParams }: PageProps<"/market">) {
  const filters = parseFilters(await searchParams);

  const queryClient = getServerQueryClient();
  await prefetchAll(queryClient, catalogQueries.stores(), catalogQueries.categories(), catalogQueries.markets());

  // Which store this page shows decides which catalogue to warm, so the stores have to land
  // first. Read back from the cache rather than re-fetching, and tolerate a failed prefetch —
  // the client retries and renders its own error state.
  const { selected } = selectMarketStores(
    queryClient.getQueryData(catalogQueries.stores().queryKey) ?? [],
    queryClient.getQueryData(catalogQueries.categories().queryKey) ?? [],
    filters,
  );

  if (selected) {
    await prefetchAll(queryClient, catalogQueries.products({ store_id: selected.id }));
  }

  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      <MarketView filters={filters} />
    </HydrationBoundary>
  );
}
