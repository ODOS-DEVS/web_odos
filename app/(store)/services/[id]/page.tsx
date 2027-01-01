import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HydrationBoundary } from "@tanstack/react-query";
import { ServiceDetailView } from "@/components/services/service-detail-view";
import { pageMetadata } from "@/libs/page-metadata";
import { dehydrated, getServerQueryClient, prefetchAll } from "@/libs/query-client.server";
import { serviceQueries, catalogQueries } from "@/services/queries";

export async function generateMetadata({ params }: PageProps<"/services/[id]">): Promise<Metadata> {
  const { id } = await params;
  // Shares the per-request client with the page body, so the title costs no extra request.
  try {
    const service = await getServerQueryClient().fetchQuery(serviceQueries.detail(id));
    return pageMetadata({
      title: service.title,
      description: service.summary || `Book ${service.title} on ODOS. Payment is held until the work is confirmed.`,
      path: `/services/${id}`,
      image: service.images[0],
    });
  } catch {
    // Not deployed, unpublished, or gone — the page itself says so.
    return { title: "Service" };
  }
}

export default async function ServicePage({ params }: PageProps<"/services/[id]">) {
  const { id } = await params;
  const queryClient = getServerQueryClient();
  // UX-009: an unknown or unpublished service was a 200 with an in-page
  // "not available" card (a soft 404). It is a real 404 now, as unknown
  // products and stores are. Any other failure still renders the page, which
  // shows its own "couldn't load" state.
  try {
    await queryClient.fetchQuery(serviceQueries.detail(id));
  } catch (error) {
    const status = error instanceof Error && "status" in error ? (error as { status: unknown }).status : undefined;
    if (status === 404 || status === 422) notFound();
  }
  await prefetchAll(queryClient, catalogQueries.stores());

  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      <ServiceDetailView id={id} />
    </HydrationBoundary>
  );
}
