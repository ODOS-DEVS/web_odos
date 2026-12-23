"use client";

import { useEffect, useState } from "react";
import { MapPin, Search, ShieldCheck, SlidersHorizontal, Sparkles, Star, Wrench } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Carousel } from "@/components/ui/carousel";
import { Container } from "@/components/ui/container";
import { Drawer } from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { SectionHeading } from "@/components/ui/section-heading";
import { getCitiesForRegion } from "@/libs/ghana-locations";
import { useServiceBrowse, useServiceCategories, useServices } from "@/hooks/use-services";

/**
 * What a listing costs, in the shape the provider chose to charge.
 *
 * Six models reach here now that the seller centre offers all of them, and
 * three of those carry no up-front figure. Showing `GH₵0.00` for a quote or
 * a come-and-see visit reads as free, which is the opposite of true.
 *
 * `package` resolves to the cheapest line on the menu where one is known --
 * the provider never states a headline price, it falls out of what they
 * offer -- and to a plain invitation where it is not.
 */
// Both live in `service-card` now. Imported for use here and re-exported so
// the two modules that already import them from this path keep working.
import { ServiceCard, formatServicePrice } from "./service-card";
import { TradeTiles, tradesWithImagery } from "./trade-tiles";
import {
  EMPTY_FILTERS,
  ServiceFilterPanel,
  SORT_OPTIONS,
  countActiveFilters,
  describeFilters,
  type ServiceFilters,
  type SortValue,
} from "./service-filters";

export { ServiceCard, formatServicePrice };

/**
 * Towns offered as suggestions under "Where?".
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

/**
 * Shopper-facing service discovery.
 *
 * The marketplace is live in the backend but not yet deployed, so a failed load is reported as
 * "not available yet" rather than as a broken page — that is the honest state, and it stops this
 * section looking like a bug when the API simply is not there.
 */
export function ServicesView() {
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [filters, setFilters] = useState<ServiceFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortValue>("relevance");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showAllTrades, setShowAllTrades] = useState(false);

  // Arriving from a trade link elsewhere (the home page's chips) opens that
  // trade. Read once after mount so the server render and hydration agree.
  useEffect(() => {
    const linked = new URLSearchParams(window.location.search).get("category");
    if (!linked) return;
    const timer = window.setTimeout(() => setCategory(linked), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const categories = useServiceCategories();
  const activeFilterCount = countActiveFilters(filters);
  const browsing = Boolean(query.trim() || category || city || activeFilterCount > 0);

  // The paginated endpoint, so "15 services" is the size of the match rather
  // than the size of the page.
  const results = useServiceBrowse({
    ...(category ? { category_id: category } : {}),
    ...(query.trim() ? { q: query.trim() } : {}),
    ...(city ? { city } : {}),
    ...(filters.minPrice !== null ? { min_price: filters.minPrice } : {}),
    ...(filters.maxPrice !== null ? { max_price: filters.maxPrice } : {}),
    ...(filters.minRating !== null ? { min_rating: filters.minRating } : {}),
    ...(filters.locationMode ? { location_mode: filters.locationMode } : {}),
    ...(filters.bookingType ? { booking_type: filters.bookingType } : {}),
    sort,
  });

  // Every listing, unfiltered, so the trade tiles can say how many are
  // behind them. Without a count they read as an empty directory.
  const allServices = useServices({});

  const unavailable = categories.isError && results.isError;

  if (unavailable) {
    return (
      <Container className="py-10">
        <SectionHeading
          as="h1"
          title="Services"
          description="Hire trusted local professionals through ODOS."
        />
        <div className="mt-8">
          <EmptyState
            icon={<Wrench className="size-10 text-muted" aria-hidden />}
            iconBadge
            title="Services are coming soon"
            description="The ODOS services marketplace isn't open yet. In the meantime you can shop products from local vendors."
            action={<ButtonLink href="/products" size="lg">Browse products</ButtonLink>}
          />
        </div>
      </Container>
    );
  }

  const rows = results.items;
  const total = results.total;
  const everything = allServices.data ?? [];
  const groups = (categories.data ?? []).filter((c) => !c.parentId);
  const trades = (categories.data ?? []).filter((c) => c.parentId);

  // Searching, filtering or naming a place all mean the same thing: show me
  // results, not a curated front page.

  /**
   * Counts and a representative photograph, in one pass over the listings the
   * page already holds.
   *
   * Derived from the unfiltered list rather than asked of the API, because the
   * catalogue is small enough that one request answers it for all 42 — and
   * forty-two count queries to decorate a grid would be absurd.
   */
  const tradeTiles = tradesWithImagery(trades, everything, 8);
  const activeTrade = category ? (trades.find((t) => t.id === category) ?? null) : null;

  // The next page of results arrives on its own as the visitor nears the end of the grid.
  const moreResults = results.isLoadMoreError ? (
    <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm text-muted" role="alert">
      <span>More services couldn’t be loaded.</span>
      <button
        type="button"
        onClick={results.loadMore}
        className="press rounded-full border border-line bg-surface px-4 py-2 font-medium text-foreground hover:border-foreground"
      >
        Try again
      </button>
    </div>
  ) : (
    <InfiniteSentinel
      className="mt-4"
      hasMore={results.hasMore}
      loading={results.isLoadingMore}
      onLoadMore={results.loadMore}
      endLabel={rows.length > 24 ? `All ${total} services shown` : undefined}
    />
  );
  const topRated = rows
    .filter((s) => s.rating !== null && s.reviewCount > 0)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, 10);
  const bookable = rows.filter((s) => s.bookingType === "instant").slice(0, 10);

  return (
    <Container className="py-8 sm:py-10">
      {/* The visitor's question, not the section's name.
          "Services" labels the page for someone who already knows where they
          are; it tells a person with a leaking pipe nothing. */}
      <h1 className="max-w-[18ch] text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
        What do you need done?
      </h1>
      <p className="mt-2.5 max-w-[52ch] text-sm text-muted sm:text-base">
        Hire a local professional for repairs, cleaning, events, beauty, lessons and more —
        and pay only once the work is done.
      </p>

      {/* The intent bar.
          People arrive at a services marketplace with a problem and a place
          -- "my AC is leaking, I'm in Spintex" -- not in a browsing mood. So
          the page opens with those two questions instead of a banner. */}
      {/* Held to the same measure as the text above it. Left at full width the
          bar ran on past a two-line headline, which read as a stray element
          rather than the next step in one column. */}
      <div className="mt-6 max-w-3xl rounded-3xl border border-line bg-surface-muted p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="What work do you need done"
              placeholder="Plumber, braider, generator repair…"
              className="h-12 w-full rounded-full border border-line bg-surface pr-4 pl-10 text-sm placeholder:text-muted/70 focus:border-foreground focus:outline-none"
            />
          </div>
          <div className="relative">
            <MapPin className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="text"
              list="service-towns"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              aria-label="Where do you need them"
              placeholder="Where? Spintex, Tema…"
              className="h-12 w-full rounded-full border border-line bg-surface pr-4 pl-10 text-sm placeholder:text-muted/70 focus:border-foreground focus:outline-none"
            />
            {/* Free text backed by suggestions: coverage is written by
                providers, so a town we do not list must still be typeable. */}
            <datalist id="service-towns">
              {TOWN_SUGGESTIONS.map((town) => (
                <option key={town} value={town} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4 shrink-0 text-success" aria-hidden />
            You pay ODOS, not the provider — we hold it until the work is done
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Star className="size-4 shrink-0 text-warning" aria-hidden />
            Reviews from customers who actually booked
          </span>
          {browsing && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCity("");
                setCategory(null);
              }}
              className="press ml-auto font-medium text-accent hover:underline"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Trades, not groups. Nobody looks for "Home & Repairs"; they look for
          a plumber. Shown with a photograph of work actually listed under
          each, and ordered by how many listings are behind them, so the first
          thing seen is neither an abstraction nor an empty trade. */}
      {!browsing && tradeTiles.length > 0 && (
        <section className="mt-10 sm:mt-12">
          <h2 className="text-lg font-semibold tracking-tight">Browse by trade</h2>
          <TradeTiles
            trades={tradeTiles}
            onSelect={setCategory}
            className="mt-4"
          />
        </section>
      )}

      {results.isPending ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-surface-muted" />
          ))}
        </div>
      ) : rows.length === 0 && !browsing ? (
        <div className="mt-8">
          <EmptyState
            as="h2"
            icon={<Sparkles className="size-10 text-muted" aria-hidden />}
            title="No services listed yet"
            description="Service providers are still joining ODOS. Check back shortly."
          />
        </div>
      ) : browsing ? (
        <>
          {/* Say what is being shown, not just how much of it.
              Clicking "Caterers" filtered correctly and then reported "2
              services match" — leaving the visitor to remember what they had
              clicked, with a Clear link that named nothing it would clear. */}
          <div className="mt-8 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {activeTrade ? activeTrade.title : query ? `“${query}”` : "Matching services"}
            </h2>
            {/* The total from the API, not the length of the page: a grid
                showing 24 of 60 that says "24 services" is wrong twice. */}
            <p className="text-sm text-muted">
              {total} service{total === 1 ? "" : "s"}
              {city ? ` in ${city}` : ""}
              {describeFilters(filters).length > 0 && ` · ${describeFilters(filters).join(" · ")}`}
            </p>
          </div>

          {/* Filters and sort.
              Every control maps to a parameter the API already honoured and no
              screen had offered. On a narrow screen they live behind one
              button and open as a sheet, because a sidebar of pills on a
              phone is a sidebar nobody opens. */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              className="press inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium hover:border-foreground lg:hidden"
            >
              <SlidersHorizontal className="size-4" aria-hidden />
              Filters
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-accent px-1.5 text-xs text-accent-foreground">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <label className="ml-auto flex items-center gap-2 text-sm">
              <span className="text-muted">Sort</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortValue)}
                className="rounded-full border border-line bg-surface px-3 py-2 text-sm focus:border-foreground focus:outline-none"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-6 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
            <aside className="hidden lg:block">
              <ServiceFilterPanel filters={filters} onChange={setFilters} />
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  className="press mt-6 text-sm font-medium text-accent hover:underline"
                >
                  Clear filters
                </button>
              )}
            </aside>
            <div>
              {rows.length === 0 ? (
                /* Inside the results column, not in place of the page.
                   Narrowing to nothing used to swap in a bare empty state and
                   take the filter panel, the sort control and the clear button
                   with it — leaving the visitor stranded at zero results with
                   no way to widen what they had just narrowed. */
                <EmptyState
                  as="h3"
                  icon={<Sparkles className="size-10 text-muted" aria-hidden />}
                  title="Nothing matches all of those"
                  description="Loosen a filter, or clear them and start again."
                  action={
                    activeFilterCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setFilters(EMPTY_FILTERS)}
                        className="press rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground"
                      >
                        Clear filters
                      </button>
                    ) : undefined
                  }
                />
              ) : (
                <>
                  <div className="grid gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
                    {rows.map((service) => (
                      <ServiceCard
                        key={service.id}
                        service={service}
                        sizes="(min-width:1024px) 28vw, (min-width:640px) 45vw, 90vw"
                      />
                    ))}
                  </div>
                  {moreResults}
                </>
              )}
            </div>
          </div>

          <Drawer
            open={filtersOpen}
            onClose={() => setFiltersOpen(false)}
            side="right"
            title="Filters"
            labelId="service-filters-title"
          >
            <ServiceFilterPanel filters={filters} onChange={setFilters} />
            <div className="mt-8 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="press rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-foreground"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                className="press flex-1 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground"
              >
                Show {total} service{total === 1 ? "" : "s"}
              </button>
            </div>
          </Drawer>
        </>
      ) : (
        <div className="mt-10 space-y-12">
          {/* Curated rows, all derived from the one list the API returns — no section here
              depends on an endpoint that does not exist. A row with nothing in it is skipped
              rather than rendered empty. */}
          {topRated.length > 0 && (
            <section>
              <SectionHeading title="Highly rated" description="Providers customers rated well." />
              <div className="mt-5">
                <Carousel label="Highly rated services" itemClassName="w-[15rem] sm:w-[17rem]">
                  {topRated.map((service) => (
                    <ServiceCard key={service.id} service={service} />
                  ))}
                </Carousel>
              </div>
            </section>
          )}

          {bookable.length > 0 && (
            <section>
              <SectionHeading
                title="Book instantly"
                description="Pick a time and it is held straight away."
              />
              <div className="mt-5">
                <Carousel label="Instantly bookable services" itemClassName="w-[15rem] sm:w-[17rem]">
                  {bookable.map((service) => (
                    // The heading already says it; repeating it on every card
                    // is the same word twelve times and tells nobody anything.
                    <ServiceCard key={service.id} service={service} showIntent={false} />
                  ))}
                </Carousel>
              </div>
            </section>
          )}

          <section>
            <SectionHeading title="All services" description={`${total} available on ODOS`} />
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {rows.map((service) => (
                <ServiceCard key={service.id} service={service} />
              ))}
            </div>
            {moreResults}
          </section>
        </div>
      )}

      {/* Every trade, kept below the providers. The complete taxonomy belongs
          on the page; it just should not be the first thing between someone
          and a person who can do the work. */}
      {!browsing && groups.length > 0 && (
        <section className="mt-14">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight">All trades</h2>
            <button
              type="button"
              onClick={() => setShowAllTrades((open) => !open)}
              className="press text-sm font-medium text-accent hover:underline"
            >
              {showAllTrades ? "Show less" : `Show all ${trades.length}`}
            </button>
          </div>

          <ul className="mt-3 flex flex-wrap gap-2">
            {groups.map((group) => (
              <li key={group.id}>
                <button
                  type="button"
                  onClick={() => setCategory(group.id)}
                  className="press rounded-full border border-line bg-surface px-4 py-1.5 text-sm hover:border-foreground"
                >
                  {group.title}
                </button>
              </li>
            ))}
          </ul>

          {showAllTrades && (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {groups.map((group) => (
                <div key={group.id}>
                  <p className="text-xs font-semibold text-muted">{group.title}</p>
                  <ul className="mt-1.5 space-y-1">
                    {trades
                      .filter((trade) => trade.parentId === group.id)
                      .map((trade) => (
                        <li key={trade.id}>
                          <button
                            type="button"
                            onClick={() => setCategory(trade.id)}
                            className="press text-left text-sm text-muted hover:text-foreground"
                          >
                            {trade.title}
                          </button>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* A marketplace with no providers is an empty room, and the best
          supply ODOS has is the vendors already selling here. */}
      <section className="mt-14 rounded-3xl border border-accent/30 bg-accent-soft p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold">Do you do this work?</h2>
            {/* Addressed both ways round. "Already selling on ODOS?" spoke only
                to shops adding a sideline, and left out the plumbers and
                caterers this directory is mostly built for — who need to know
                they can join without a shop at all. */}
            <p className="mt-1 text-sm text-muted">
              List your trade and take bookings on ODOS. Already run a shop here? Add services
              alongside your products from the same account.
            </p>
          </div>
          <ButtonLink href="/sell">Offer your services</ButtonLink>
        </div>
      </section>
    </Container>
  );
}
