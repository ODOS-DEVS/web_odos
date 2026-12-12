import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { HydrationBoundary } from "@tanstack/react-query";
import { ProductView } from "@/components/product/product-view";
import { dehydrated, getServerQueryClient, prefetchAll } from "@/libs/query-client.server";
import { ApiError } from "@/services/http";
import { catalogQueries, reviewQueries } from "@/services/queries";
import { relatedFallbackQuery } from "@/libs/catalog";
import { productHref, productIdFromParam } from "@/libs/product-url";
import { productBreadcrumbJsonLd } from "@/libs/structured-data";
import type { Product } from "@/types/catalog";
import CONFIG from "@/utils/config";

/**
 * The query client is cached per request, so `generateMetadata` and the page body share one fetch.
 * A 404 from the API is the product genuinely not existing; anything else is a real failure and is
 * re-thrown so the error boundary — not `notFound()` — handles it.
 */
async function loadProduct(param: string): Promise<Product | null> {
  const id = productIdFromParam(param);
  const queryClient = getServerQueryClient();
  try {
    return await queryClient.fetchQuery(catalogQueries.product(id));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function generateMetadata({ params }: PageProps<"/products/[id]">): Promise<Metadata> {
  const { id } = await params;
  const product = await loadProduct(id);
  if (!product) return {};
  return {
    title: product.name,
    description: product.description.slice(0, 160) || undefined,
    // A product reachable as /products/<id> from a category, a store, a search
    // and a campaign is one page wearing four addresses. Without a canonical a
    // crawler has to pick, and splits the page's standing between whichever it
    // picks. Store pages already declare theirs; products are the pages that
    // matter most on a marketplace and had none.
    alternates: { canonical: productHref(product) },
    openGraph: { images: product.images.slice(0, 1) },
  };
}

export default async function ProductPage({ params }: PageProps<"/products/[id]">) {
  const { id } = await params;
  const product = await loadProduct(id);
  if (!product) notFound();

  // The route param is the readable address -- a slug with the id on the end.
  // Everything downstream wants the id alone: the client component refetches the
  // product by it, and the reviews prefetch keys on it. Passing the whole param
  // sent `6-wheel-...-vendor-product-c66f4a5ceff4` to an endpoint that only
  // knows `vendor-product-c66f4a5ceff4`, which 404s.
  const productId = productIdFromParam(id);

  // One address per product. A bare id still resolves -- every link already
  // shared, indexed or sitting in somebody's email keeps working -- and is sent
  // here permanently so the readable form is what accumulates.
  const canonicalPath = productHref(product);
  if (`/products/${decodeURIComponent(id)}` !== canonicalPath) {
    permanentRedirect(canonicalPath);
  }

  // The reviews and the "related products" rail are part of the first paint, so warm them too.
  const queryClient = getServerQueryClient();
  // `catalogQueries.products()` with no bound used to be here, fetching the
  // whole catalogue so the related rail could filter it client-side -- the same
  // trap the home page fell into. The rail's real source is the similar-items
  // endpoint; the catalogue slice is only its fallback, and a slice of the
  // product's own category covers that without carrying 190 records into the
  // HTML to show four.
  await prefetchAll(
    queryClient,
    catalogQueries.products(relatedFallbackQuery(product)),
    catalogQueries.stores(),
    reviewQueries.forProduct(productId),
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.images,
    ...(product.reviewCount > 0 && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating, reviewCount: product.reviewCount },
    }),
    offers: {
      "@type": "Offer",
      price: product.price,
      priceCurrency: CONFIG.CURRENCY,
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  // Looked up rather than derived, and wrapped so a category fetch that fails
  // costs the breadcrumb and not the page.
  let categories: { name: string; slug: string }[] = [];
  try {
    categories = await queryClient.fetchQuery(catalogQueries.categories());
  } catch {
    categories = [];
  }
  const breadcrumb = productBreadcrumbJsonLd(product, categories);

  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      <script
        type="application/ld+json"
        // Static, server-generated data — safe to inline.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, "\\u003c") }}
      />
      <ProductView id={productId} />
    </HydrationBoundary>
  );
}
