import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { HydrationBoundary } from "@tanstack/react-query";
import { StoreServicesView } from "@/components/store/store-services-view";
import { dehydrated, getServerQueryClient, prefetchAll } from "@/libs/query-client.server";
import { loadStoreBySlug as loadStore } from "@/libs/store-by-slug.server";
import { isCanonicalStoreSlug } from "@/libs/store-lookup";
import { serviceQueries } from "@/services/queries";

// The provider, fetched by slug with the single-store endpoint (see
// `resolveStoreBySlug`): the shop list drops stores with nothing to sell, so a
// services-only provider was never in it.

/**
 * Metadata written for the share, not for the crawler alone.
 *
 * This page exists because people here sell in WhatsApp: a painter pastes one
 * link into a group chat and it has to arrive as a card about painting. So the
 * title leads with the trade rather than the shop name, and the description is
 * the provider's own headline where they wrote one.
 */
export async function generateMetadata({
  params,
}: PageProps<"/stores/[slug]/services">): Promise<Metadata> {
  const { slug } = await params;
  const store = await loadStore(slug);
  if (!store) return {};

  const title = `${store.name} — services`;
  const description =
    store.providerHeadline ||
    store.description ||
    `Book ${store.name} on ODOS. Your payment is held until the work is done.`;
  const image = store.bannerUrl ?? store.logoUrl;

  return {
    title,
    description,
    alternates: { canonical: `/stores/${slug}/services` },
    openGraph: {
      title,
      description,
      type: "website",
      url: `/stores/${slug}/services`,
      siteName: "ODOS",
      images: image ? [image] : [],
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description },
  };
}

export default async function StoreServicesPage({ params }: PageProps<"/stores/[slug]/services">) {
  const { slug } = await params;
  const store = await loadStore(slug);
  if (!store) notFound();
  if (!isCanonicalStoreSlug(store, slug)) redirect(`/stores/${store.slug}/services`);
  // A shop with no services has no services face. 404 rather than an empty
  // page, so this never becomes a second, emptier address for the same shop.
  if (!store.offerings.includes("services")) notFound();

  const queryClient = getServerQueryClient();
  await prefetchAll(queryClient, serviceQueries.list({ store_id: store.id }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: store.name,
    description: store.providerHeadline ?? store.description ?? undefined,
    image: store.bannerUrl ?? store.logoUrl ?? undefined,
    address: store.address ?? undefined,
    telephone: store.phone ?? undefined,
    areaServed: store.providerServiceAreas?.length ? store.providerServiceAreas : undefined,
  };

  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <StoreServicesView slug={slug} />
    </HydrationBoundary>
  );
}
