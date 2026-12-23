"use client";

import type { ReactNode } from "react";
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
import { useHomepageLayout, useProducts, useStores } from "@/hooks/use-catalog";
import { useHomeFeed } from "@/hooks/use-feed";
import { useStockedCategories } from "@/hooks/use-stocked-categories";
import { HOME_PRODUCT_QUERY, newestFirst } from "@/libs/catalog";
import { defaultLayout, type HomeSectionConfig } from "@/libs/homepage-layout";
import { shelf } from "@/libs/home-rows";
import { HomeServices } from "@/components/home/home-services";

/**
 * Home page content, in the order an administrator has arranged it.
 *
 * Which sections appear, their order, their headings and how many items they
 * show come from `/catalog/homepage-layout`. Everything about reading it is
 * built to fail towards a working page rather than an empty one: the service
 * swallows its own errors, the normaliser discards anything this build cannot
 * render and re-adds anything the payload never mentioned, and this falls back
 * to the built-in order while the query is still in flight. A home page that
 * ignores its layout for a moment is a bad day; a blank one is a broken
 * marketplace.
 *
 * Each section still owns its own emptiness. Switched on means an
 * administrator wants it *if there is something to show* — the deals section
 * still hides itself when nothing is genuinely reduced, and the markets strip
 * still drops markets with no shops in them.
 */
export function HomeSections() {
  const layout = useHomepageLayout();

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

  const sections = (layout.data ?? defaultLayout()).sections;

  /** One configured section, or nothing when an administrator has switched it off. */
  const render = (config: HomeSectionConfig): ReactNode => {
    if (!config.enabled) return null;

    switch (config.key) {
      case "hero":
        return <Hero key="hero" />;

      case "categories":
        return (
          (categoriesPending || categories.length > 0) && (
            <Container key="categories" className="mt-16 sm:mt-20">
              <SectionHeading
                title={config.title ?? "Shop by category"}
                description={config.subtitle ?? "Every kind of thing ODOS vendors sell, in one place."}
                href="/categories"
                hrefLabel="All categories"
              />
              {categoriesPending ? (
                <CategoryStripSkeleton />
              ) : (
                <CategoryStrip categories={categories.slice(0, config.limit ?? categories.length)} />
              )}
            </Container>
          )
        );

      case "deals":
        return <DealsSection key="deals" title={config.title} subtitle={config.subtitle} limit={config.limit} />;

      case "promo_banners":
        return (
          <Container key="promo_banners" className="mt-16 sm:mt-20">
            <PromoBanners />
          </Container>
        );

      case "stores":
        return (
          <StoresSection
            key="stores"
            title={config.title}
            subtitle={config.subtitle}
            limit={config.limit}
            featured={config.featured}
          />
        );

      case "campaigns":
        return (
          <div key="campaigns" className="mt-16 sm:mt-20">
            <FeaturedCampaigns title={config.title} subtitle={config.subtitle} />
          </div>
        );

      case "feed":
        return (
          <div key="feed" className="mt-16 sm:mt-20">
            <FeedSections limit={config.limit} />
          </div>
        );

      case "recently_viewed":
        return <RecentlyViewed key="recently_viewed" hidden={serverHasHistory} limit={config.limit} />;

      case "new_arrivals":
        return (
          <Container key="new_arrivals" className="mt-16 sm:mt-20">
            <SectionHeading
              title={config.title ?? "New arrivals"}
              description={config.subtitle ?? undefined}
              href="/products"
              hrefLabel="All products"
            />
            {products.isPending ? (
              <ProductGridSkeleton count={4} />
            ) : products.isError ? (
              <QueryError error={products.error} onRetry={() => products.refetch()} title="We couldn’t load products" />
            ) : (
              <ProductGrid
                products={shelf(newestFirst(all), config.limit)}
                stores={storeMap}
              />
            )}
          </Container>
        );

      case "services":
        return <HomeServices key="services" title={config.title} subtitle={config.subtitle} limit={config.limit} />;

      case "markets":
        return (
          <Container key="markets" className="mt-16 sm:mt-20">
            <MarketNearYou title={config.title} subtitle={config.subtitle} limit={config.limit} />
          </Container>
        );

      case "how_it_works":
        return <HowItWorks key="how_it_works" />;

      case "faq":
        return <Faq key="faq" />;

      default:
        // Unreachable today: `normaliseLayout` drops keys this build cannot
        // render. Kept so that adding a section to the backend before the
        // storefront degrades to nothing rather than to a crash.
        return null;
    }
  };

  return <>{sections.map(render)}</>;
}
