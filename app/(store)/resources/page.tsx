import type { Metadata } from "next";
import { HydrationBoundary } from "@tanstack/react-query";
import { ResourcesHub } from "@/components/resources/resources-hub";
import { dehydrated, getServerQueryClient, prefetchAll } from "@/libs/query-client.server";
import { HUB_PAGE_SIZE } from "@/libs/resource-hub";
import { resourceQueries } from "@/services/queries";

export const metadata: Metadata = {
  title: "Resources",
  description:
    "Guides, tips and answers for shopping, selling and offering services on ODOS.",
  alternates: { canonical: "/resources" },
};

/**
 * The hub, warmed on the server as the anonymous visitor sees it. Failures are
 * recorded in query state rather than thrown (`prefetchQuery`), so an API that
 * is down or not yet deployed gives the page's own "on their way" state, never
 * a broken page or a failed build.
 */
export default async function ResourcesPage() {
  const queryClient = getServerQueryClient();
  await Promise.all([
    prefetchAll(queryClient, resourceQueries.home("guest")),
    queryClient.prefetchInfiniteQuery(resourceQueries.browse({}, HUB_PAGE_SIZE)),
  ]);

  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      <ResourcesHub />
    </HydrationBoundary>
  );
}
