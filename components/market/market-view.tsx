"use client";

import Link from "next/link";
import { SearchX, Store as StoreIcon } from "lucide-react";
import { ProductGrid, ProductGridSkeleton } from "@/components/product/product-grid";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { Media } from "@/components/ui/media";
import { filterProducts, selectMarketStores } from "@/libs/catalog";
import { cn } from "@/libs/cn";
import { buildHref } from "@/libs/url";
import { useCategories, useMarkets, useStoreProducts, useStores } from "@/hooks/use-catalog";
import { useProgressiveReveal } from "@/hooks/use-progressive-reveal";
import { FilterSheet } from "@/components/product/filter-sheet";
import { MarketFilters, type MarketActiveFilters } from "./market-filters";
import { MarketStrip } from "./market-strip";

export function MarketView({ filters }: { filters: MarketActiveFilters }) {
  const stores = useStores();
  const categories = useCategories();
  const markets = useMarkets();

  const storeList = stores.data ?? [];
  const storeMap = new Map(storeList.map((s) => [s.id, s]));
  const activeMarket = markets.data?.find((m) => m.slug === filters.market);

  // Shared with the server prefetch so both agree on which store this page is showing.
  const { visible: visibleStores, selected: selectedStore } = selectMarketStores(storeList, categories.data ?? [], filters);

  // Fetched per store. Filtering one global 100-row page in the browser used to drop most of
  // the catalogue: 199 products across 19 stores meant 13 stores rendered as empty.
  const products = useStoreProducts(selectedStore?.id);
  const storeProducts = products.data ?? [];

  // Store scoping is already done by the API, so only the on-page filters are applied here.
  const results = filterProducts(storeProducts, storeList, {
    category: filters.category,
    tag: filters.sale ? "flash" : undefined,
    freeDelivery: Boolean(filters.free),
  });

  const hasFiltersApplied = Boolean(filters.category || filters.sale || filters.free);

  // A store can list hundreds of products; they are revealed a batch at a time as the shopper
  // scrolls, starting again from the first batch for another store or filter.
  const reveal = useProgressiveReveal(
    results.length,
    24,
    [selectedStore?.id, filters.category, filters.sale, filters.free].map((part) => String(part ?? "")).join("|"),
  );

  const storeHref = (slug: string) => buildHref("/market", filters, { store: slug });

  return (
    <Container className="py-6 sm:py-12">
      <header className="mb-6 sm:mb-8">
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Markets</h1>
        <p className="mt-2 text-[15px] leading-7 text-muted">Markets are physical trading hubs. Pick one to see the vendors trading there.</p>
      </header>

      <MarketStrip
        markets={markets.data ?? []}
        stores={storeList}
        activeSlug={filters.market}
        hrefFor={(slug) => buildHref("/market", filters, { market: slug, store: undefined })}
        isPending={markets.isPending}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-12">
        <div className="hidden lg:sticky lg:top-40 lg:block lg:self-start">
          <MarketFilters active={filters} categories={categories.data ?? []} stores={visibleStores} markets={markets.data ?? []} />
        </div>

        <section aria-label="Results" className="min-w-0">
          {/* Below lg the sidebar's filters open in a sheet. */}
          <FilterSheet
            className="mb-5"
            activeCount={[filters.category, filters.store, filters.sale, filters.free].filter(Boolean).length}
          >
            <MarketFilters active={filters} categories={categories.data ?? []} stores={visibleStores} markets={markets.data ?? []} />
          </FilterSheet>
          {visibleStores.length > 0 && (
            <ul className="no-scrollbar -mx-4 mb-8 flex gap-3 overflow-x-auto overscroll-x-contain px-4 sm:mx-0 sm:px-0">
              {visibleStores.map((store) => (
                <li key={store.id}>
                  <Link
                    href={storeHref(store.slug)}
                    scroll={false}
                    aria-current={selectedStore?.id === store.id ? "true" : undefined}
                    aria-label={store.name}
                    title={store.name}
                    className={cn(
                      "press block shrink-0 rounded-full p-0.75 transition-colors duration-200",
                      selectedStore?.id === store.id ? "bg-foreground" : "bg-transparent hover:bg-line",
                    )}
                  >
                    <span className="block size-14 overflow-hidden rounded-full ring-2 ring-background">
                      <Media src={store.bannerUrl} name={store.name} className="size-full" sizes="56px" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {stores.isPending || products.isLoading ? (
            <ProductGridSkeleton className="lg:grid-cols-3" scrollOnMobile={false} />
          ) : selectedStore ? (
            <>
              <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold tracking-tight break-words sm:text-2xl">{selectedStore.name}</h2>
                  <p className="mt-1 text-muted">
                    {results.length} {results.length === 1 ? "product" : "products"}
                  </p>
                </div>
                <ButtonLink href={`/stores/${selectedStore.slug}`} variant="outline" className="w-full shrink-0 sm:w-auto">
                  <StoreIcon className="size-4" aria-hidden />
                  Visit Store
                </ButtonLink>
              </div>

              {results.length > 0 ? (
                <>
                  <ProductGrid
                    products={results.slice(0, reveal.count)}
                    stores={storeMap}
                    columns={3}
                    scrollOnMobile={false}
                    priority
                  />
                  <InfiniteSentinel className="mt-6" {...reveal.sentinel} />
                </>
              ) : storeProducts.length === 0 ? (
                <EmptyState
                  icon={<StoreIcon className="size-10 text-muted" aria-hidden />}
                  title={`${selectedStore.name} has nothing listed yet`}
                  description="This vendor has not published any products. Try another store in this market."
                />
              ) : (
                <EmptyState
                  icon={<SearchX className="size-10 text-muted" aria-hidden />}
                  title="Nothing matches those filters"
                  description={
                    hasFiltersApplied
                      ? `${selectedStore.name} has ${storeProducts.length} ${storeProducts.length === 1 ? "product" : "products"}, but none match. Try another category or clear delivery filters.`
                      : "Try another category or clear delivery filters."
                  }
                />
              )}
            </>
          ) : (
            <EmptyState
              icon={<StoreIcon className="size-10 text-muted" aria-hidden />}
              title={activeMarket ? `No vendors in ${activeMarket.name} yet` : "No stores match these filters"}
              description={
                activeMarket
                  ? "Vendors choose their market on their store profile, so this fills up as they join."
                  : "Try a different category or market."
              }
            />
          )}
        </section>
      </div>
    </Container>
  );
}
