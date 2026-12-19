"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, MapPin, Search, ShieldCheck, Sparkles, Star, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Carousel } from "@/components/ui/carousel";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { SectionHeading } from "@/components/ui/section-heading";
import { formatMoney } from "@/libs/format";
import { getCitiesForRegion } from "@/libs/ghana-locations";
import { useServiceCategories, useServices } from "@/hooks/use-services";
import type { ServiceSummary } from "@/types/services";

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
export function formatServicePrice(
  service: Pick<ServiceSummary, "pricingModel" | "basePrice" | "fromPrice">,
) {
  // The server's figure, which is the cheapest active package wherever a menu
  // exists. `fromPrice` was an optional field nothing ever set, so this fell
  // back to `basePrice` and advertised prices the listing would not honour.
  const from = service.fromPrice ?? null;

  switch (service.pricingModel) {
    case "quote":
      return "Price on request";
    case "consultation":
      return "Free first visit";
    case "hourly":
      return `${formatMoney(service.basePrice)}/hr`;
    case "starting_at":
    case "package":
      return from !== null ? `From ${formatMoney(from)}` : "See packages";
    default:
      return from !== null ? formatMoney(from) : formatMoney(service.basePrice);
  }
}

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

export function ServiceCard({ service }: { service: ServiceSummary }) {
  return (
    <Link
      href={`/services/${service.id}`}
      className="press group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface hover:border-foreground"
    >
      <Media src={service.imageUrl} name={service.title} sizes="(min-width:1024px) 25vw, 50vw" className="aspect-[4/3] w-full" />
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-sm font-semibold group-hover:text-accent">{service.title}</h3>
        {service.summary && <p className="mt-1 line-clamp-2 text-xs text-muted">{service.summary}</p>}

        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
          {service.rating !== null && service.reviewCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <Star className="size-3.5 fill-current text-warning" aria-hidden />
              {service.rating.toFixed(1)} ({service.reviewCount})
            </span>
          )}
          {service.durationMinutes && (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              {service.durationMinutes} min
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <span className="text-sm font-semibold">{formatServicePrice(service)}</span>
          {service.bookingType === "instant" ? (
            <Badge tone="success">Book instantly</Badge>
          ) : (
            <Badge tone="neutral">By request</Badge>
          )}
        </div>
      </div>
    </Link>
  );
}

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
  const [showAllTrades, setShowAllTrades] = useState(false);

  const categories = useServiceCategories();
  const services = useServices({
    ...(category ? { category_id: category } : {}),
    ...(query.trim() ? { q: query.trim() } : {}),
    ...(city ? { city } : {}),
  });

  // Every listing, unfiltered, so the trade tiles can say how many are
  // behind them. Without a count they read as an empty directory.
  const allServices = useServices({});

  const unavailable = categories.isError && services.isError;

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

  const rows = services.data ?? [];
  const everything = allServices.data ?? [];
  const groups = (categories.data ?? []).filter((c) => !c.parentId);
  const trades = (categories.data ?? []).filter((c) => c.parentId);

  // Searching, filtering or naming a place all mean the same thing: show me
  // results, not a curated front page.
  const browsing = Boolean(category) || Boolean(query.trim()) || Boolean(city);

  /**
   * How many live listings sit behind each trade.
   *
   * Counted from the unfiltered list rather than asked of the API, because
   * the catalogue is small enough that one request answers it for all 42 --
   * and forty-two count queries to decorate a grid would be absurd.
   */
  const countByTrade = new Map<string, number>();
  for (const service of everything) {
    if (!service.categoryId) continue;
    countByTrade.set(service.categoryId, (countByTrade.get(service.categoryId) ?? 0) + 1);
  }

  // Lead with trades people actually have listings in. Someone looking for a
  // plumber should not meet eight empty trades before finding one.
  const popularTrades = [...trades]
    .map((trade) => ({ trade, count: countByTrade.get(trade.id) ?? 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  const topRated = rows
    .filter((s) => s.rating !== null && s.reviewCount > 0)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, 10);
  const bookable = rows.filter((s) => s.bookingType === "instant").slice(0, 10);

  return (
    <Container className="py-8 sm:py-10">
      <SectionHeading
        as="h1"
        title="Services"
        description="Hire trusted local professionals — from repairs and cleaning to photography and tutoring."
      />

      {/* The intent bar.
          People arrive at a services marketplace with a problem and a place
          -- "my AC is leaking, I'm in Spintex" -- not in a browsing mood. So
          the page opens with those two questions instead of a banner. */}
      <div className="mt-6 rounded-3xl border border-line bg-surface-muted p-4 sm:p-5">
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
          a plumber. Ordered by how many listings are actually behind each,
          so the first thing seen is not an empty trade. */}
      {!browsing && popularTrades.some((t) => t.count > 0) && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold tracking-tight">Popular right now</h2>
          <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {popularTrades
              .filter((t) => t.count > 0)
              .map(({ trade, count }) => (
                <li key={trade.id}>
                  <button
                    type="button"
                    onClick={() => setCategory(trade.id)}
                    className="press flex w-full flex-col items-start gap-0.5 rounded-2xl border border-line bg-surface px-4 py-3 text-left hover:border-foreground"
                  >
                    <span className="text-sm font-semibold">{trade.title}</span>
                    <span className="text-xs text-muted">
                      {count} {count === 1 ? "provider" : "providers"}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      {services.isPending ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-surface-muted" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            as="h2"
            icon={<Sparkles className="size-10 text-muted" aria-hidden />}
            title={query || category ? "No services match" : "No services listed yet"}
            description={
              query || category
                ? "Try a different search or category."
                : "Service providers are still joining ODOS. Check back shortly."
            }
          />
        </div>
      ) : browsing ? (
        <>
          <p className="mt-6 text-sm text-muted">
            {rows.length} service{rows.length === 1 ? "" : "s"} match
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {rows.map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </div>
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
                    <ServiceCard key={service.id} service={service} />
                  ))}
                </Carousel>
              </div>
            </section>
          )}

          <section>
            <SectionHeading title="All services" description={`${rows.length} available on ODOS`} />
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {rows.map((service) => (
                <ServiceCard key={service.id} service={service} />
              ))}
            </div>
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
            <p className="mt-1 text-sm text-muted">
              Already selling on ODOS? Add services to your shop and take bookings alongside your
              products.
            </p>
          </div>
          <ButtonLink href="/seller/services">Offer your services</ButtonLink>
        </div>
      </section>
    </Container>
  );
}
