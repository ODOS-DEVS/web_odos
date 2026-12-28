"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { MapPin, Search, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Carousel } from "@/components/ui/carousel";
import { Container } from "@/components/ui/container";
import { Sheet } from "@/components/ui/sheet";
import { SaveSearchButton } from "@/components/search/save-search-button";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { getCitiesForRegion } from "@/libs/ghana-locations";
import { cn } from "@/libs/cn";
import { useServiceBrowse, useServiceCategories, useServices } from "@/hooks/use-services";
// Both live in `service-card` now. Imported for use here and re-exported so
// the modules that already import them from this path keep working.
import { ServiceCard, ServiceCardSkeleton, formatServicePrice } from "./service-card";
import {
  ActiveFilterChips,
  EMPTY_FILTERS,
  ServiceFilterBar,
  ServiceFilterPanel,
  SORT_OPTIONS,
  countActiveFilters,
  type ServiceFilters,
  type SortValue,
} from "./service-filters";
import { TradeDirectory, TradeNav, countByCategory } from "./trade-nav";
import { BookingExplainer } from "./booking-explainer";
import { useHeaderOffset } from "./use-header-offset";

export { ServiceCard, formatServicePrice };

/**
 * Towns offered as suggestions under "Where".
 *
 * Greater Accra first and in full, because that is where the catalogue is,
 * followed by the other regional capitals. The field stays free text: a
 * provider writes their own coverage, so somewhere we do not list must still
 * be typeable rather than refused.
 */
const TOWN_SUGGESTIONS: string[] = [
  ...getCitiesForRegion("Greater Accra"),
  "Kumasi",
  "Takoradi",
  "Cape Coast",
  "Koforidua",
  "Ho",
  "Sunyani",
  "Tamale",
];

/** Below this many results the page adds the directory and the explainer, so it is never a lone card. */
const FEW_RESULTS = 6;
/** Curated rails only earn their place when there is enough to curate. */
const RAILS_FROM = 12;

const GRID = "grid grid-cols-1 gap-x-5 gap-y-9 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
const GRID_SIZES = "(min-width:1280px) 22vw, (min-width:1024px) 30vw, (min-width:480px) 45vw, 90vw";

/** A short, direct block for when there is nothing to show. */
function Notice({
  title,
  body,
  action,
  as: Heading = "h3",
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
  as?: "h2" | "h3";
}) {
  return (
    <div className="rounded-xl bg-surface-muted/60 px-6 py-12 sm:px-10">
      <Heading className="text-lg font-semibold">{title}</Heading>
      <p className="mt-1.5 max-w-[56ch] text-sm leading-6 text-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/**
 * Shopper-facing service discovery.
 *
 * One page, one shape, whatever is selected: a search, the trades as a tab
 * row, a sticky bar of filters and sort, then results. When the results are
 * few, the page fills out with how booking works and the full trade
 * directory instead of leaving a lone card on a white field.
 *
 * The marketplace is not deployed everywhere yet, so a failed load is
 * reported as "not open yet" rather than as a broken page.
 */
export function ServicesView() {
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  // What the API is asked for. Trails the inputs by a beat so typing
  // "plumber" is one request, not seven.
  const [q, setQ] = useState("");
  const [place, setPlace] = useState("");
  const [filters, setFilters] = useState<ServiceFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortValue>("relevance");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);
  const headerOffset = useHeaderOffset();

  // Arriving from a trade link elsewhere (the home page's chips) opens that
  // trade. Read once after mount so the server render and hydration agree.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const timer = window.setTimeout(() => {
      const linked = params.get("category");
      const words = params.get("q") ?? "";
      const town = params.get("city") ?? "";
      if (linked) setCategory(linked);
      if (words) {
        setQuery(words);
        setQ(words.trim());
      }
      if (town) {
        setCity(town);
        setPlace(town.trim());
      }
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(query.trim());
      setPlace(city.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, city]);

  // The selection lives in the address too, so a filtered page can be shared
  // or come back to. Replaced, not pushed: each keystroke is not a page.
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    const set = (key: string, value: string | null) =>
      value ? url.searchParams.set(key, value) : url.searchParams.delete(key);
    set("category", category);
    set("q", q || null);
    set("city", place || null);
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [ready, category, q, place]);

  const categories = useServiceCategories();
  const activeFilterCount = countActiveFilters(filters);
  const browsing = Boolean(q || category || place || activeFilterCount > 0);

  // The paginated endpoint, so the count is the size of the match rather than
  // the size of the page. With nothing chosen this is exactly the key the
  // server prefetched, so the first page arrives in the markup.
  const results = useServiceBrowse({
    ...(category ? { category_id: category } : {}),
    ...(q ? { q } : {}),
    ...(place ? { city: place } : {}),
    ...(filters.minPrice !== null ? { min_price: filters.minPrice } : {}),
    ...(filters.maxPrice !== null ? { max_price: filters.maxPrice } : {}),
    ...(filters.minRating !== null ? { min_rating: filters.minRating } : {}),
    ...(filters.locationMode ? { location_mode: filters.locationMode } : {}),
    ...(filters.bookingType ? { booking_type: filters.bookingType } : {}),
    sort,
  });

  // Every listing, unfiltered, so the directory can say how many are behind
  // each trade.
  const allServices = useServices({});

  const all = useMemo(
    () => [...(categories.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [categories.data],
  );
  const groups = all.filter((c) => !c.parentId);
  const trades = all.filter((c) => c.parentId);
  const counts = useMemo(
    () => countByCategory(categories.data ?? [], allServices.data ?? []),
    [categories.data, allServices.data],
  );

  const clearAll = () => {
    setQuery("");
    setCity("");
    setQ("");
    setPlace("");
    setCategory(null);
    setFilters(EMPTY_FILTERS);
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setQ(query.trim());
    setPlace(city.trim());
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (categories.isError && results.isError) {
    return (
      <Container className="py-10 sm:py-14">
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Services</h1>
        <div className="mt-8">
          <Notice
            as="h2"
            title="Services aren’t open yet"
            body="The ODOS services marketplace isn’t available right now. In the meantime you can shop products from local vendors."
            action={<ButtonLink href="/products">Browse products</ButtonLink>}
          />
        </div>
      </Container>
    );
  }

  const rows = results.items;
  const total = results.total;
  const activeCategory = category ? (all.find((c) => c.id === category) ?? null) : null;
  const heading = activeCategory
    ? activeCategory.title
    : q
      ? `Results for “${q}”`
      : browsing
        ? "Matching services"
        : "All services";

  const topRated = rows
    .filter((s) => s.rating !== null && s.reviewCount > 0)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, 10);
  const bookable = rows.filter((s) => s.bookingType === "instant").slice(0, 10);
  const showRails = !browsing && total >= RAILS_FROM;
  const fewResults = !results.isPending && total < FEW_RESULTS;

  // The search words and the place narrow results as much as any filter, so
  // they can be undone from the same row.
  const extraChips = [
    ...(q
      ? [{ key: "q", label: `“${q}”`, onRemove: () => { setQuery(""); setQ(""); } }]
      : []),
    ...(place
      ? [{ key: "city", label: `In ${place}`, onRemove: () => { setCity(""); setPlace(""); } }]
      : []),
  ];

  const moreResults = results.isLoadMoreError ? (
    <div className="mt-8 flex flex-wrap items-center gap-3 text-sm text-muted" role="alert">
      <span>More services couldn’t be loaded.</span>
      <Button variant="outline" size="sm" onClick={results.loadMore}>
        Try again
      </Button>
    </div>
  ) : (
    <InfiniteSentinel
      className="mt-6"
      hasMore={results.hasMore}
      loading={results.isLoadingMore}
      onLoadMore={results.loadMore}
      endLabel={rows.length > 24 ? `All ${total} services shown` : undefined}
    />
  );

  return (
    <Container className="pt-6 pb-16 sm:pt-12 sm:pb-24">
      <header className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Hire local professionals</h1>
        <p className="mt-3 max-w-[60ch] text-[15px] leading-7 text-muted">
          Repairs, cleaning, events, beauty, lessons and more, from providers who list their work,
          prices and reviews on ODOS.
        </p>

        {/* One search control, two questions: what, and where. Results update
            as you type; the button is there for people who expect to press it. */}
        <form
          role="search"
          onSubmit={submitSearch}
          className="mt-6 flex flex-col rounded-xl border border-line bg-surface transition-colors focus-within:border-foreground/40 sm:flex-row sm:items-center"
        >
          <label className="flex h-13 min-w-0 items-center gap-3 px-4 sm:flex-[1.4]">
            <Search className="size-4 shrink-0 text-muted" aria-hidden />
            <span className="sr-only">What work do you need done</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Plumber, braider, generator repair"
              className="h-full w-full min-w-0 bg-transparent text-base placeholder:text-muted/80 focus:outline-none sm:text-[15px]"
            />
          </label>
          <span aria-hidden className="mx-4 h-px bg-line sm:mx-0 sm:h-7 sm:w-px" />
          <label className="flex h-13 min-w-0 items-center gap-3 px-4 sm:flex-1">
            <MapPin className="size-4 shrink-0 text-muted" aria-hidden />
            <span className="sr-only">Where do you need them</span>
            <input
              type="text"
              list="service-towns"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              placeholder="Town or area"
              autoComplete="address-level2"
              className="h-full w-full min-w-0 bg-transparent text-base placeholder:text-muted/80 focus:outline-none sm:text-[15px]"
            />
            <datalist id="service-towns">
              {TOWN_SUGGESTIONS.map((town) => (
                <option key={town} value={town} />
              ))}
            </datalist>
          </label>
          <div className="p-2 pt-0 sm:pt-2">
            <Button type="submit" className="w-full sm:w-auto">
              Search
            </Button>
          </div>
        </form>

        <p className="mt-3 flex items-start gap-2 text-[13px] text-muted">
          <ShieldCheck className="mt-px size-4 shrink-0 text-success" aria-hidden />
          You pay ODOS, not the provider. We hold the money until you confirm the work is done.
        </p>
      </header>

      {groups.length > 0 && (
        <TradeNav
          groups={groups}
          trades={trades}
          selected={category}
          onSelect={setCategory}
          className="mt-10 sm:mt-12"
        />
      )}

      {showRails && (
        <div className="mt-12 space-y-14">
          {topRated.length >= 4 && (
            <section aria-labelledby="rail-rated">
              <h2 id="rail-rated" className="text-xl font-semibold tracking-tight sm:text-2xl">
                Highly rated
              </h2>
              <p className="mt-1 text-sm text-muted">Providers customers rated well after booking.</p>
              <div className="mt-5">
                <Carousel label="Highly rated services" itemClassName="w-[15rem] sm:w-[17rem]">
                  {topRated.map((service) => (
                    <ServiceCard key={service.id} service={service} />
                  ))}
                </Carousel>
              </div>
            </section>
          )}
          {bookable.length >= 4 && (
            <section aria-labelledby="rail-instant">
              <h2 id="rail-instant" className="text-xl font-semibold tracking-tight sm:text-2xl">
                Book instantly
              </h2>
              <p className="mt-1 text-sm text-muted">Pick a time and it is held straight away.</p>
              <div className="mt-5">
                <Carousel label="Instantly bookable services" itemClassName="w-[15rem] sm:w-[17rem]">
                  {bookable.map((service) => (
                    <ServiceCard key={service.id} service={service} showIntent={false} />
                  ))}
                </Carousel>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Filters and sort, held at the top of the screen while the grid
          scrolls. Inline dropdowns where there is room; one button and a sheet
          on a phone, because a row of five controls there is a row nobody uses. */}
      <div
        className={cn(
          "sticky z-30 -mx-4 border-b border-line bg-background/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8",
          showRails ? "mt-14" : "mt-2",
        )}
        style={{ top: headerOffset }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            aria-haspopup="dialog"
            className="press inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium sm:h-9 sm:px-3.5 hover:border-foreground/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:hidden"
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            Filters
            {activeFilterCount > 0 && (
              <span className="grid min-w-5 place-items-center rounded-full bg-foreground px-1 text-xs text-background tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </button>

          <ServiceFilterBar filters={filters} onChange={setFilters} className="hidden lg:flex" />

          <label className="ml-auto flex items-center gap-2 text-sm">
            <span className="hidden text-muted sm:inline">Sort by</span>
            <span className="sr-only sm:hidden">Sort by</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortValue)}
              className="h-11 max-w-[11rem] rounded-full border border-line bg-surface pr-8 pl-3.5 text-base font-medium sm:h-9 sm:max-w-none sm:text-sm hover:border-foreground/50 focus:border-foreground focus:outline-none"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div ref={resultsRef} style={{ scrollMarginTop: headerOffset + 72 }} className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{heading}</h2>
          {!results.isPending && (
            <p className="text-sm text-muted tabular-nums" aria-live="polite">
              {total} {total === 1 ? "service" : "services"}
              {place ? ` in ${place}` : ""}
            </p>
          )}
          {browsing && <SaveSearchButton scope="services" query={q || undefined} className="w-full sm:ml-auto sm:w-auto" />}
        </div>
        {activeCategory?.subtitle && (
          <p className="mt-1 text-sm text-muted">{activeCategory.subtitle}</p>
        )}

        <ActiveFilterChips
          filters={filters}
          onChange={setFilters}
          extra={extraChips}
          onClearAll={clearAll}
          className="mt-4"
        />

        <div className="mt-6">
          {results.isPending ? (
            <div className={GRID} aria-busy="true" aria-label="Loading services">
              {Array.from({ length: 8 }, (_, i) => (
                <ServiceCardSkeleton key={i} />
              ))}
            </div>
          ) : rows.length === 0 ? (
            browsing ? (
              <Notice
                title="No services match"
                body={
                  place
                    ? `Nothing listed${activeCategory ? ` under ${activeCategory.title}` : ""} covers ${place} with these filters yet. Try a nearby town, a broader trade, or fewer filters.`
                    : "Try different words, a broader trade, or fewer filters."
                }
                action={
                  <Button variant="outline" size="sm" onClick={clearAll}>
                    Clear search and filters
                  </Button>
                }
              />
            ) : (
              <Notice
                title="No services are listed yet"
                body="Providers are still joining ODOS. If you do this kind of work, you can list it and take bookings here."
                action={
                  <ButtonLink href="/sell" variant="outline" size="sm">
                    Offer your services
                  </ButtonLink>
                }
              />
            )
          ) : (
            <>
              <div
                className={cn(GRID, "transition-opacity", results.isPlaceholderData && "opacity-60")}
              >
                {rows.map((service) => (
                  <ServiceCard key={service.id} service={service} sizes={GRID_SIZES} />
                ))}
              </div>
              {moreResults}
            </>
          )}
        </div>
      </div>

      {(!browsing || fewResults) && (
        <>
          <BookingExplainer className="mt-20 sm:mt-24" />
          <TradeDirectory
            groups={groups}
            trades={trades}
            counts={counts}
            onSelect={(id) => {
              setCategory(id);
              resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="mt-20 sm:mt-24"
          />
        </>
      )}

      {/* The best supply ODOS has is the people already selling here, and
          the plumbers and caterers this directory is built for need to know
          they can join without a shop at all. */}
      <section
        aria-labelledby="offer-services-title"
        className="mt-20 flex flex-col gap-4 border-t border-line pt-8 sm:mt-24 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h2 id="offer-services-title" className="text-[15px] font-semibold">
            Do you do this work?
          </h2>
          <p className="mt-1 max-w-[60ch] text-sm text-muted">
            List your trade and take bookings on ODOS. Already run a shop here? Add services
            alongside your products from the same account.
          </p>
        </div>
        <ButtonLink href="/sell" variant="outline" className="shrink-0">
          Offer your services
        </ButtonLink>
      </section>

      <Sheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        labelId="service-filters-title"
        footer={
          <div className="flex items-center gap-3">
            <Button variant="outline" size="lg" onClick={() => setFilters(EMPTY_FILTERS)}>
              Clear
            </Button>
            <Button size="lg" className="flex-1" onClick={() => setFiltersOpen(false)}>
              Show {total} {total === 1 ? "service" : "services"}
            </Button>
          </div>
        }
      >
        <ServiceFilterPanel filters={filters} onChange={setFilters} />
      </Sheet>
    </Container>
  );
}
