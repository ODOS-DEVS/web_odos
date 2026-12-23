import type { Metadata } from "next";
import { HydrationBoundary } from "@tanstack/react-query";
import { ResourcesHub } from "@/components/resources/resources-hub";
import { dehydrated, getServerQueryClient, prefetchAll } from "@/libs/query-client.server";
import { resourceQueries } from "@/services/queries";

export const metadata: Metadata = {
  title: "Resources",
  description:
    "Videos, quick guides and feature spotlights to help you shop, sell and offer services on ODOS — and get more out of every visit.",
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
    queryClient.prefetchInfiniteQuery(resourceQueries.browse({})),
  ]);

  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      <ResourcesHub />
    </HydrationBoundary>
  );
}
