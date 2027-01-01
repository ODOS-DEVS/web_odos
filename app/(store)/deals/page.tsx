import type { Metadata } from "next";
import { HydrationBoundary } from "@tanstack/react-query";
import { DealsView } from "@/components/deals/deals-view";
import { dehydrated, getServerQueryClient, prefetchAll } from "@/libs/query-client.server";
import { catalogQueries } from "@/services/queries";
import { pageMetadata } from "@/libs/page-metadata";

export const metadata: Metadata = pageMetadata({
  title: "Deals",
  description: "Flash sales, promo codes and price cuts from stores across Ghana.",
  path: "/deals",
});

export default async function DealsPage() {
  const queryClient = getServerQueryClient();
  await prefetchAll(queryClient, catalogQueries.dealsHub());
  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      <DealsView />
    </HydrationBoundary>
  );
}
