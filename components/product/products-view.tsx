"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import { useQuery } from "@tanstack/react-query";
import { SearchX } from "lucide-react";
import { FilterSheet } from "@/components/product/filter-sheet";
import { SearchResultsExtras } from "@/components/search/search-results-extras";
import { ProductFilters, type ActiveFilters } from "@/components/product/product-filters";
import { FilterChip } from "@/components/product/filter-chip";
import { ProductGrid, ProductGridSkeleton } from "@/components/product/product-grid";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { QueryError } from "@/components/ui/query-error";
import { filterProducts, type ProductSort } from "@/libs/catalog";
import { buildHref } from "@/libs/url";
import { useScrollToListTop } from "@/hooks/use-scroll-to-list-top";
import { useCategories, useProducts, useProductSearch, useStores } from "@/hooks/use-catalog";
import { catalogQueries } from "@/services/queries";
import type { ProductTag } from "@/types/catalog";

export const SORTS: { value: ProductSort; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "rating", label: "Top rated" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

export const TAGS: ProductTag[] = ["new", "popular", "flash"];
const TAG_TITLE: Record<ProductTag, string> = { new: "New arrivals", popular: "Popular products", flash: "Flash deals" };

/**
 * Products revealed per batch. Three rows of the four-column grid, so a batch
 * always ends on a complete row rather than a ragged one.
 */
const PAGE_SIZE = 24;

export function ProductsView({ filters }: { filters: ActiveFilters }) {
  const products = useProducts(filters.flash_event ? { flash_event: filters.flash_event } : {});
  const deals = useQuery({ ...catalogQueries.dealsHub(), enabled: Boolean(filters.flash_event) });
  const sale = deals.data?.flashEvents.find((event) => event.slug === filters.flash_event);
  const stores = useStores();
  const categories = useCategories();
  // A query goes to the search endpoint rather than filtering the loaded page: the list is capped
  // at 100 products, so substring-matching it would quietly miss anything past that.
  const search = useProductSearch(filters.q);
  const source = filters.q ? search : products;

  const sort = SORTS.some((s) => s.value === filters.sort) ? (filters.sort as ProductSort) : "featured";
  const tag = TAGS.includes(filters.tag as ProductTag) ? (filters.tag as ProductTag) : undefined;

  const storeList = stores.data ?? [];
  // `q` is already applied server-side; the rest still narrow the result set here.
  const results = filterProducts(source.data ?? [], storeList, {
    q: filters.q && source === products ? filters.q : undefined,
    category: filters.category,
    subcategory: filters.subcategory,
    store: filters.store,
    tag,
    freeDelivery: Boolean(filters.free),
    sort,
  });
  const storeMap = new Map(storeList.map((s) => [s.id, s]));

  const title = filters.q
    ? `Results for “${filters.q}”`
    // A chosen subcategory is the most specific thing the shopper picked, so it names the page.
    : (filters.subcategory ??
      categories.data?.find((c) => c.slug === filters.category)?.name ??
      (filters.store ? `Products from ${storeList.find((s) => s.slug === filters.store)?.name ?? "this store"}` : undefined) ??
      (filters.flash_event ? (sale?.title ?? "Flash sale") : tag ? TAG_TITLE[tag] : "All products"));

  /**
   * How many results are on screen.
   *
   * Every match used to render at once. With 190 products that was a 1.86MB
   * document -- 17% of it image candidate URLs, much of it for cards below the
   * fold nobody scrolls to -- and it grew linearly with the catalogue. On the
   * mobile data most ODOS shoppers pay for, that was the most expensive thing
   * the site did.
   *
   * Revealed in batches rather than split across /products?page=2: a filtered
   * result set is a train of thought, and a page boundary loses someone's place
   * in it. The filters already live in the URL, so a shared link still
   * reproduces the same results.
   */
  const [limit, setLimit] = useState(PAGE_SIZE);

  // Back to the first batch when the result set changes underneath, or a
  // narrower filter would inherit the previous one's larger reveal.
  //
  // Adjusted during render against a remembered signature, not in an effect.
  // An effect would paint the new results at the old limit first and then
  // correct itself, which is a visible flash of too many cards and an extra
  // render of every one of them.
  const signature = [filters.category, filters.subcategory, filters.store, filters.q, sort, tag, filters.free, filters.flash_event]
    .map((part) => String(part ?? ""))
    .join("|");
  const [lastSignature, setLastSignature] = useState(signature);
  if (signature !== lastSignature) {
    setLastSignature(signature);
    setLimit(PAGE_SIZE);
  }

  const resultsRef = useRef<HTMLElement>(null);
  useScrollToListTop(resultsRef, signature);

  const shown = useMemo(() => results.slice(0, limit), [results, limit]);
  const showMore = useCallback(() => setLimit((current) => current + PAGE_SIZE), []);

  const activeFilterCount = [
    filters.category,
    filters.subcategory,
    filters.store,
    filters.free,
    tag === "flash" ? tag : undefined,
  ].filter(Boolean).length;

  const sortHref = (value: ProductSort) => buildHref("/products", filters, { sort: value === "featured" ? undefined : value });

  return (
    <Container className="py-6 sm:py-12">
      <header className="mb-5 sm:mb-8">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.03em] break-words sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-muted tabular-nums" aria-live="polite">
          {source.isPending ? "Loading…" : `${results.length} ${results.length === 1 ? "product" : "products"}`}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-12">
        <div className="hidden lg:sticky lg:top-40 lg:block lg:self-start">
          <ProductFilters active={filters} categories={categories.data ?? []} stores={storeList} />
        </div>

        <section ref={resultsRef} aria-label="Results" className="scroll-mt-40">
          <div className="no-scrollbar -mx-4 mb-5 flex items-center gap-2 overflow-x-auto overscroll-x-contain border-b border-line px-4 pb-4 sm:mx-0 sm:mb-6 sm:px-0">
            {/* Below lg the sidebar's filters open in a sheet from here. */}
            <FilterSheet
              className="shrink-0"
              activeCount={activeFilterCount}
              resultLabel={source.isPending ? undefined : `Show ${results.length} ${results.length === 1 ? "product" : "products"}`}
            >
              <ProductFilters active={filters} categories={categories.data ?? []} stores={storeList} />
            </FilterSheet>
            <span aria-hidden className="h-6 w-px shrink-0 bg-line lg:hidden" />
            <span className="shrink-0 text-sm text-muted">Sort by</span>
            {SORTS.map((option) => (
              <FilterChip key={option.value} href={sortHref(option.value)} active={sort === option.value}>
                {option.label}
              </FilterChip>
            ))}
          </div>

          {filters.q && !source.isPending && (
            <SearchResultsExtras query={filters.q} resultCount={results.length} className="mb-6" />
          )}

          {source.isPending ? (
            <ProductGridSkeleton className="lg:grid-cols-3" scrollOnMobile={false} />
          ) : source.isError ? (
            <QueryError
              error={source.error}
              onRetry={() => source.refetch()}
              title={filters.q ? "We couldn’t run that search" : "We couldn’t load products"}
            />
          ) : results.length > 0 ? (
            <>
              <ProductGrid products={shown} stores={storeMap} columns={3} scrollOnMobile={false} priority />
              {/* Loads the next batch on its own as the shopper nears the end of the grid. */}
              <InfiniteSentinel
                className="mt-6"
                hasMore={shown.length < results.length}
                loading={false}
                onLoadMore={showMore}
                endLabel={results.length > PAGE_SIZE ? `All ${results.length} products shown` : undefined}
              />
            </>
          ) : (
            <EmptyState
              icon={<SearchX className="size-10 text-muted" aria-hidden />}
              title="Nothing matches those filters"
              description="Try removing a filter or searching for something else."
              action={<ButtonLink href="/products">Clear all filters</ButtonLink>}
            />
          )}
        </section>
      </div>
    </Container>
  );
}
