"use client";

import { CategoryStrip, CategoryStripSkeleton } from "@/components/home/category-strip";
import { DealsSection } from "@/components/home/deals-section";
import { Faq } from "@/components/home/faq";
import { FeaturedCampaigns } from "@/components/home/featured-campaigns";
import { FeedSections } from "@/components/home/feed-sections";
import { Hero } from "@/components/home/hero";
import { HowItWorks } from "@/components/home/how-it-works";
import { MarketNearYou } from "@/components/home/market-near-you";
import { PromoBanners } from "@/components/home/promo-banners";
import { RecentlyViewed } from "@/components/home/recently-viewed";
import { StoresSection } from "@/components/home/stores-section";
import { ProductGrid, ProductGridSkeleton } from "@/components/product/product-grid";
import { Container } from "@/components/ui/container";
import { QueryError } from "@/components/ui/query-error";
import { SectionHeading } from "@/components/ui/section-heading";
import { useProducts, useStores } from "@/hooks/use-catalog";
import { useHomeFeed } from "@/hooks/use-feed";
import { useStockedCategories } from "@/hooks/use-stocked-categories";
import { HOME_PRODUCT_QUERY, newestFirst } from "@/libs/catalog";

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
  /**
   * Whether the server already remembers this shopper's browsing.
   *
   * It does for anyone signed in, and that history is the better one because
   * it crosses devices. The device-local list below is the fallback for
   * everyone else, and showing both would be the same row twice.
   */
  const feed = useHomeFeed();
  const serverHasHistory = Boolean(feed.data?.sections.some((section) => section.key === "recently_viewed"));

  const storeMap = new Map((stores.data ?? []).map((s) => [s.id, s]));
  const all = products.data ?? [];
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

      {/* One deals section, built from the same payload /deals is built from.
          It replaced "Flash deals" and "Best deals", which rendered the
          identical array under two headings, and the collage below them,
          which queried the same markdowns a third time and padded itself with
          full-price products. */}
      <DealsSection />

      <Container className="mt-20">
        <PromoBanners />
      </Container>

      <StoresSection />

      <div className="mt-20">
        <FeaturedCampaigns />
      </div>

      {/* Personalised rows from /home-feed/: recommendations, trending, recently viewed, saved.
          Renders nothing for a shopper the API has no sections for. */}
      <div className="mt-14">
        <FeedSections />
      </div>

      <RecentlyViewed hidden={serverHasHistory} />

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
