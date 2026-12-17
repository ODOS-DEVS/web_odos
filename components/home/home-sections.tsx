"use client";

import { Zap } from "lucide-react";
import { CategoryStrip, CategoryStripSkeleton } from "@/components/home/category-strip";
import { Faq } from "@/components/home/faq";
import { FeaturedCampaigns } from "@/components/home/featured-campaigns";
import { FeedSections } from "@/components/home/feed-sections";
import { Hero } from "@/components/home/hero";
import { HowItWorks } from "@/components/home/how-it-works";
import { MarketNearYou } from "@/components/home/market-near-you";
import { PromoBanners } from "@/components/home/promo-banners";
import { PromoCollage } from "@/components/home/promo-collage";
import { ProductGrid, ProductGridSkeleton } from "@/components/product/product-grid";
import { StoreCard, StoreCardSkeleton } from "@/components/store/store-card";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";
import { QueryError } from "@/components/ui/query-error";
import { SectionHeading } from "@/components/ui/section-heading";
import { useDealProducts, useProducts, useStores } from "@/hooks/use-catalog";
import { useStockedCategories } from "@/hooks/use-stocked-categories";
import { HOME_FLASH_QUERY, HOME_PRODUCT_QUERY, newestFirst } from "@/libs/catalog";

/** Home page content. Every section reads from the query cache the server prefetched, and hides itself when empty. */
export function HomeSections() {
  // Stocked only: an empty category on the home page is a tile that promises
  // a shop and delivers a blank page. Production has one such category live
  // and staging has three.
  const { categories, isPending: categoriesPending } = useStockedCategories();
  const stores = useStores();
  // Must match the server prefetch exactly; a different key is a cache miss
  // and the whole catalogue gets fetched again on the client.
  const products = useProducts(HOME_PRODUCT_QUERY);
  const flashProducts = useProducts(HOME_FLASH_QUERY);
  const deals = useDealProducts();

  const storeMap = new Map((stores.data ?? []).map((s) => [s.id, s]));
  const all = products.data ?? [];
  // Deals first, then the flash placement asked for directly. Neither depends
  // on what happens to be inside `all`, which is a bounded slice for the rows
  // that want recent products.
  const flash = deals.data?.length ? deals.data : (flashProducts.data ?? []);
  const hasEndDate = flash.some((p) => p.flashSale?.endsAt);
  const popular = all.filter((p) => p.tags.includes("popular"));
  const newest = newestFirst(all).slice(0, 4);

  return (
    <>
      <Hero />

      {(categoriesPending || categories.length > 0) && (
        <Container className="mt-14">
          <SectionHeading
            title="Shop by category"
            description="Every kind of thing ODOS vendors sell, in one place."
            href="/categories"
            hrefLabel="All categories"
          />
          {categoriesPending ? (
            <CategoryStripSkeleton />
          ) : (
            <CategoryStrip categories={categories} />
          )}
        </Container>
      )}

      {flash.length > 0 && (
        <Container className="mt-20">
          <SectionHeading
            title="Flash deals"
            description="Limited-time prices from vendors near you."
            href="/products?tag=flash"
            eyebrow={
              // Only claim urgency when a deal actually has an end date.
              hasEndDate ? (
                <Badge tone="accent">
                  <Zap className="size-3" aria-hidden /> Limited time
                </Badge>
              ) : undefined
            }
          />
          <ProductGrid products={flash.slice(0, 4)} stores={storeMap} />
        </Container>
      )}

      <Container className="mt-20">
        <PromoBanners />
      </Container>

      {flash.length > 0 && (
        <Container className="mt-20">
          <SectionHeading title="Best deals" href="/products?tag=flash" />
          <ProductGrid products={flash.slice(0, 4)} stores={storeMap} />
        </Container>
      )}

      <Container className="mt-20">
        <SectionHeading
          title="Stores near you"
          description="Independent vendors, each with their own riders and delivery rates."
          href="/stores"
          hrefLabel="All stores"
        />
        {stores.isPending ? (
          <ul
            className="no-scrollbar -mx-4 flex gap-4 overflow-hidden px-5 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-5 sm:gap-y-9 sm:px-0 lg:grid-cols-3"
            aria-busy="true"
          >
            {Array.from({ length: 3 }, (_, i) => (
              <li key={i} className="w-[84%] shrink-0 sm:w-auto sm:shrink">
                <StoreCardSkeleton />
              </li>
            ))}
          </ul>
        ) : stores.isError ? (
          <QueryError error={stores.error} onRetry={() => stores.refetch()} title="We couldn’t load stores" />
        ) : (
          <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto overscroll-x-contain px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-5 sm:gap-y-9 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
            {(stores.data ?? []).slice(0, 6).map((store, index) => (
              <li key={store.id} className="w-[84%] shrink-0 snap-start sm:w-auto sm:shrink">
                <StoreCard store={store} priority={index < 3} />
              </li>
            ))}
          </ul>
        )}
      </Container>

      <Container className="mt-20">
        <PromoCollage />
      </Container>

      <div className="mt-20">
        <FeaturedCampaigns />
      </div>

      {/* Personalised rows from /home-feed/: recommendations, trending, recently viewed, saved.
          Renders nothing for a shopper the API has no sections for. */}
      <div className="mt-14">
        <FeedSections />
      </div>

      {popular.length > 0 && (
        <Container className="mt-20">
          <SectionHeading title="Popular right now" href="/products?tag=popular" />
          <ProductGrid products={popular.slice(0, 4)} stores={storeMap} />
        </Container>
      )}

      <Container className="mt-20">
        <SectionHeading title="New arrivals" href="/products" hrefLabel="All products" />
        {products.isPending ? (
          <ProductGridSkeleton count={4} />
        ) : products.isError ? (
          <QueryError error={products.error} onRetry={() => products.refetch()} title="We couldn’t load products" />
        ) : (
          <ProductGrid products={newest} stores={storeMap} />
        )}
      </Container>

      <Container className="mt-20">
        <MarketNearYou />
      </Container>

      <HowItWorks />

      <Faq />
    </>
  );
}
