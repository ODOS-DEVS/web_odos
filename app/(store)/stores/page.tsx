import type { Metadata } from "next";
import { HydrationBoundary } from "@tanstack/react-query";
import { StoresView } from "@/components/store/stores-view";
import { dehydrated, getServerQueryClient, prefetchAll } from "@/libs/query-client.server";
import { catalogQueries } from "@/services/queries";

export const metadata: Metadata = {
  title: "Stores",
  description: "Independent vendors near you, delivered by the shop’s own rider or an ODOS rider.",
  alternates: { canonical: "/stores" },
};

export default async function StoresPage() {
  const queryClient = getServerQueryClient();
  await prefetchAll(queryClient, catalogQueries.stores());

  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      <StoresView />
    </HydrationBoundary>
  );
}
