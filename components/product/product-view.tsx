"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Check, ChevronDown, ChevronRight, Star } from "lucide-react";
import { ProductGallery } from "@/components/product/product-gallery";
import { MakeOfferDialog } from "@/components/negotiation/make-offer-dialog";
import { VerifiedBadge } from "@/components/store/verified-badge";
import { ProductGrid } from "@/components/product/product-grid";
import { ProductInfoGrid } from "@/components/product/product-info-grid";
import { PurchasePanel } from "@/components/product/purchase-panel";
import { PriceAlertToggle } from "@/components/alerts/price-alert-toggle";
import { ReviewsList } from "@/components/product/reviews-list";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";
import { Media } from "@/components/ui/media";
import { Price } from "@/components/ui/price";
import { QueryError } from "@/components/ui/query-error";
import { Rating } from "@/components/ui/rating";
import { SectionHeading } from "@/components/ui/section-heading";
import { relatedFallbackQuery, relatedProducts } from "@/libs/catalog";
import { discountPercent } from "@/libs/format";
import type { Product } from "@/types/catalog";
import { useProduct, useProductReviews, useProducts, useSimilarProducts, useStoreMap } from "@/hooks/use-catalog";
import { useRecordProductView } from "@/hooks/use-feed";
import { useRememberViewedProduct } from "@/hooks/use-recently-viewed";

const LONG_DESCRIPTION_LENGTH = 420;
const MAX_PRODUCT_NAME_LENGTH = 48;

function conciseProductName(name: string) {
  const withoutTrailingDetails = name.replace(/\s*\([^)]*\)\s*$/, "").trim();
  const candidate = withoutTrailingDetails || name;
  if (candidate.length <= MAX_PRODUCT_NAME_LENGTH) return candidate;

  const shortened = candidate
    .slice(0, MAX_PRODUCT_NAME_LENGTH - 1)
    .replace(/\s+\S*$/, "")
    .trimEnd();
  return `${shortened || candidate.slice(0, MAX_PRODUCT_NAME_LENGTH - 1)}…`;
}

function ProductDescription({ description }: { description: string }) {
  const [expanded, setExpanded] = useState(false);
  const descriptionId = useId();
  const isLong = description.trim().length > LONG_DESCRIPTION_LENGTH;

  return (
    <div className="mt-5">
      <p
        id={descriptionId}
        className={`max-w-[65ch] text-[15px] leading-7 whitespace-pre-line text-foreground/80 ${isLong && !expanded ? "line-clamp-6" : ""}`}
      >
        {description}
      </p>
      {isLong && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={descriptionId}
          onClick={() => setExpanded((current) => !current)}
          className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-medium underline underline-offset-4 decoration-line hover:decoration-foreground"
        >
          {expanded ? "Show less" : "Show more"}
          <ChevronDown
            className={`size-4 transition-transform duration-200 motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>
      )}
    </div>
  );
}

export function ProductView({ id }: { id: string }) {
  const product = useProduct(id);
  const reviews = useProductReviews(id);
  // Same key as the server prefetch. A bare useProducts() here would miss that
  // cache and pull the whole catalogue down again on the client -- paying the
  // cost twice to show four related items.
  //
  // Derived from the query rather than from `p`, which is only narrowed below
  // the early returns and cannot be read from a hook. The product is hydrated
  // from the server render, so `product.data` is already set on the first
  // client render and the key matches the prefetch straight away.
  const all = useProducts(relatedFallbackQuery(product.data ?? {}));
  // Feeds the `recently_viewed` home-feed section and the recommendation model. Without this the
  // website consumes a browsing history it never writes to.
  useRecordProductView(id, product.data?.categoryName);
  // And the same view on the device, which is the only record a signed-out
  // shopper gets -- the call above returns early for them, because the API
  // attributes events to a user.
  useRememberViewedProduct(product.data);
  const { map: stores } = useStoreMap();
  // Above the early returns, because hooks must run in the same order every
  // render. Keyed on the route's id rather than the loaded product, so it
  // does not wait for the product query to resolve first.
  const similar = useSimilarProducts(id);

  if (product.isError) return <Container className="py-12"><QueryError error={product.error} onRetry={() => product.refetch()} title="We couldn’t load this product" /></Container>;
  if (!product.data)
    return (
      <Container className="py-8 sm:py-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14" aria-busy="true">
          <div className="aspect-square animate-pulse rounded-2xl bg-surface-muted" />
          <div className="space-y-4">
            <div className="h-5 w-40 animate-pulse rounded bg-surface-muted" />
            <div className="h-9 w-3/4 animate-pulse rounded bg-surface-muted" />
            <div className="h-7 w-32 animate-pulse rounded bg-surface-muted" />
            <div className="h-24 animate-pulse rounded bg-surface-muted" />
          </div>
        </div>
      </Container>
    );

  const p = product.data;
  const store = p.storeId ? stores.get(p.storeId) : undefined;
  const off = discountPercent(p.price, p.compareAtPrice);
  // The API ranks these on real co-purchase and view signals. The local
  // filter below is the fallback, not the plan: it only matches "same store
  // or shares a category" among products this page happens to have loaded.
  const related = similar.data?.products.length
    ? similar.data.products.filter((candidate: Product) => candidate.id !== p.id)
    : relatedProducts(all.data ?? [], p);
  const categorySlug = p.categorySlugs[0];
  const displayName = conciseProductName(p.name);

  return (
    <Container className="py-4 sm:py-12">
      <nav aria-label="Breadcrumb" className="mb-3 flex min-w-0 flex-wrap items-center gap-x-1 text-sm text-muted sm:mb-6">
        <Link href="/products" className="inline-flex min-h-10 items-center hover:text-foreground sm:min-h-0">Products</Link>
        {p.categoryName && (
          <>
            <ChevronRight className="size-3.5" aria-hidden />
            <Link href={categorySlug ? `/categories/${categorySlug}` : "/products"} className="inline-flex min-h-10 items-center hover:text-foreground sm:min-h-0">
              {p.categoryName}
            </Link>
          </>
        )}
        <ChevronRight className="size-3.5" aria-hidden />
        <span aria-current="page" title={p.name} className="min-w-0 max-w-full truncate text-foreground">{displayName}</span>
      </nav>

      <div className="grid grid-cols-1 gap-6 sm:gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
        <ProductGallery product={p} />

        <div className="lg:sticky lg:top-40 lg:self-start">
          {store && (
            <Link
              href={`/stores/${store.slug}`}
              className="group inline-flex min-h-11 max-w-full items-center gap-2.5 text-sm"
            >
              <Media src={store.logoUrl} name={store.name} sizes="32px" className="size-8 shrink-0 rounded-md" />
              <span className="truncate font-medium underline-offset-4 group-hover:underline">{store.name}</span>
              {store.verificationStatus === "verified" && <VerifiedBadge size="sm" />}
              {store.rating > 0 && <Rating value={store.rating} />}
            </Link>
          )}

          <h1 title={p.name} className="mt-2 text-2xl break-words leading-tight font-semibold tracking-[-0.025em] text-balance sm:text-[2rem]">{displayName}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            {p.reviewCount > 0 && <Rating value={p.rating} count={p.reviewCount} />}
            {off > 0 && <Badge tone="accent">Save {off}%</Badge>}
            {p.tags.includes("new") && <Badge tone="success">New</Badge>}
            {p.tags.includes("flash") && <Badge tone="warning">Flash sale</Badge>}
            {p.isNegotiable && <Badge tone="accent">Price negotiable</Badge>}
          </div>

          <Price value={p.price} compareAt={p.compareAtPrice ?? undefined} size="lg" className="mt-5" />

          {/* Negotiation sits beside the price, not in place of the normal buy controls: a
              shopper happy to pay the listed price should never have to think about it. */}
          {p.isNegotiable && (
            <div className="mt-5 rounded-xl border border-line p-4">
              <p className="text-sm font-semibold">This seller accepts offers</p>
              <p className="mt-1 text-sm text-muted">
                Propose your own price. If the seller agrees you can check out at that price —
                and only you can use it.
              </p>
              {p.negotiationNote && (
                <p className="mt-2 text-xs text-muted">Seller says: {p.negotiationNote}</p>
              )}
              <MakeOfferDialog product={p} className="mt-3 w-full sm:w-auto" />
            </div>
          )}

          {p.description && <ProductDescription description={p.description} />}

          {p.specifications.length > 0 && (
            <details className="group mt-6 border-y border-line">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-4 marker:hidden [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 text-left">
                  <span className="text-[15px] font-semibold">Product details</span>
                  <span className="ml-2 text-[13px] text-muted tabular-nums">
                    {p.specifications.length} {p.specifications.length === 1 ? "specification" : "specifications"}
                  </span>
                </span>
                <ChevronDown className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
              </summary>
              <ul className="space-y-2.5 pb-5 text-sm">
                {p.specifications.map((spec) => (
                  <li key={spec} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                    {spec}
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="mt-8">
            <PurchasePanel product={p} />
            <PriceAlertToggle productId={p.id} className="mt-4" />
          </div>
        </div>
      </div>

      {store && (
        <section className="mt-12 sm:mt-16">
          <ProductInfoGrid store={store} />
        </section>
      )}

      <section className="mt-14 sm:mt-20" aria-labelledby="reviews-heading">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 id="reviews-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">Reviews</h2>
          {p.reviewCount > 0 && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Star className="size-4 fill-current text-warning" aria-hidden />
              <span className="font-medium text-foreground tabular-nums">{p.rating.toFixed(1)}</span>
              from {p.reviewCount.toLocaleString("en-GH")} {p.reviewCount === 1 ? "review" : "reviews"}
            </div>
          )}
        </div>
        {reviews.isPending ? (
          <div className="h-32 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
        ) : reviews.data && reviews.data.length > 0 ? (
          <ReviewsList reviews={reviews.data} />
        ) : (
          <p className="border-t border-line pt-5 text-sm text-muted">No reviews yet.</p>
        )}
      </section>

      {related.length > 0 && (
        <section className="mt-14 sm:mt-20" aria-labelledby="related-heading">
          <SectionHeading
            title={similar.data?.products.length ? similar.data.title : "You might also like"}
            href={store ? `/stores/${store.slug}` : undefined}
            hrefLabel={store ? `More from ${store.name}` : undefined}
          />
          <h2 id="related-heading" className="sr-only">Related products</h2>
          <ProductGrid products={related} stores={stores} />
        </section>
      )}
    </Container>
  );
}
