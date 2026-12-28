import type { Metadata } from "next";
import { HydrationBoundary } from "@tanstack/react-query";
import { ResourceSearchView } from "@/components/resources/resource-search-view";
import { dehydrated, getServerQueryClient, prefetchAll } from "@/libs/query-client.server";
import { defaultSort, readSearchParams } from "@/libs/resource-format";
import { resourceQueries } from "@/services/queries";

export const metadata: Metadata = {
  title: "Search Resources",
  description: "Find videos, guides and answers about shopping, selling and offering services on ODOS.",
  alternates: { canonical: "/resources/search" },
  // Result pages are endless permutations of the same content.
  robots: { index: false, follow: true },
};

export default async function ResourceSearchPage({ searchParams }: PageProps<"/resources/search">) {
  const params = readSearchParams(await searchParams);
  const queryClient = getServerQueryClient();
  await Promise.all([
    prefetchAll(queryClient, resourceQueries.categories(), resourceQueries.home("guest")),
    // Same key the view asks for first, so results are in the markup.
    queryClient.prefetchInfiniteQuery(resourceQueries.browse({ ...params, sort: params.sort ?? defaultSort(params) })),
  ]);

  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      <ResourceSearchView initial={params} />
    </HydrationBoundary>
  );
}
