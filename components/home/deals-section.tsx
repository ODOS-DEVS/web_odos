"use client";

import Link from "next/link";
import { shelf } from "@/libs/home-rows";
import { Flame, Zap } from "lucide-react";
import { PromoCollage } from "@/components/home/promo-collage";
import { ProductGrid, ProductGridSkeleton } from "@/components/product/product-grid";
import { Countdown } from "@/components/deals/countdown";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";
import { Media } from "@/components/ui/media";
import { SectionHeading } from "@/components/ui/section-heading";
import { useDealsHub, useStoreMap } from "@/hooks/use-catalog";
import { discountPercent } from "@/libs/format";

/** Enough real markdowns to fill the collage; below this it renders as cards. */
const COLLAGE_MINIMUM = 3;
const MAX_PRODUCTS = 8;

/**
 * Everything reduced right now, in one section.
 *
 * The home page used to carry three overlapping deal surfaces. "Flash deals"
 * and "Best deals" rendered `flash.slice(0, 4)` — the identical array, twice,
 * under two headings — and the collage below them queried the same markdowns
 * again and padded itself with full-price products when it could not find
 * three. Between them they advertised two products as four sections.
 *
 * One section now, built from `/catalog/deals-hub`: the same payload `/deals`
 * is built from, so the preview and the page it links to cannot disagree about
 * what is on offer. (That endpoint is public — it takes an *optional* user, and
 * only uses one to mark which offers you have already claimed.)
 *
 * What counts as a deal here:
 *
 *  - **A live flash event**, which is the only thing with a genuine deadline,
 *    and the only thing that gets a countdown.
 *  - **A product whose discount can be stated.** `discountPercent` withholds
 *    anything over 90% as implausible (ODOS-04), and a product this page
 *    cannot name a saving for has no business leading a deals section — the
 *    GH₵1-from-GH₵100 listing is a data error, not a bargain.
 * Promo codes are deliberately **not** here. They are real and usable, but a
 * code is something you reach for once a basket exists, not something that
 * makes anyone start one — and three code tiles on the home page crowd out the
 * products they are meant to be spent on. They live on `/deals`, which is
 * where someone has already said what they came for.
 *
 * Nothing real, nothing rendered: with no live event and no statable markdown,
 * the section does not appear at all. That is the intended behaviour, not a
 * gap to fill with something that is not a deal.
 */
export function DealsSection({
  title,
  subtitle,
  limit,
}: {
  /** Admin override; null keeps the wording this section ships with. */
  title?: string | null;
  subtitle?: string | null;
  limit?: number | null;
} = {}) {
  const hub = useDealsHub();
  const { map: storeMap } = useStoreMap();

  if (hub.isPending) {
    return (
      <Container className="mt-16 sm:mt-20">
        <div className="mb-6 h-8 w-80 max-w-full animate-pulse rounded-lg bg-surface-muted" aria-busy="true" />
        <ProductGridSkeleton count={4} />
      </Container>
    );
  }

  // A deals section that failed to load is not a deals section that is empty,
  // but it is not worth an error panel either: the rest of the home page is
  // intact and there is nothing here for the shopper to retry towards.
  if (hub.isError || !hub.data) return null;

  const { flashEvents, dealProducts } = hub.data;

  /**
   * Already filtered to the live ones by `list_active_flash_sale_events`.
   *
   * Re-checking `endsAt` here would mean deciding with the browser's clock
   * what the server has already decided with its own — the same reasoning
   * `campaignTiming` records for preferring `secondsRemaining` over a local
   * comparison. A device with a wrong date would hide a running event.
   */
  const liveEvents = flashEvents;

  const discounted = dealProducts
    .filter((product) => product.stock > 0 && discountPercent(product.price, product.compareAtPrice) > 0)
    .slice(0, limit ?? MAX_PRODUCTS);

  if (liveEvents.length === 0 && discounted.length === 0) return null;

  return (
    <Container className="mt-16 sm:mt-20">
      <SectionHeading
        title={title ?? "Deals you don’t want to miss"}
        description={subtitle ?? "Genuine markdowns from vendors across ODOS, and the events running right now."}
        href="/deals"
        hrefLabel="All deals"
        eyebrow={
          // Only claimed when something here actually expires. The old section
          // wore a "Limited time" badge over products with no end date at all.
          liveEvents.length > 0 ? (
            <Badge tone="accent">
              <Zap className="size-3" aria-hidden /> Ends soon
            </Badge>
          ) : undefined
        }
      />

      {liveEvents.length > 0 && (
        <ul className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {liveEvents.map((event) => (
            <li key={event.id}>
              <Link
                href={`/deals#${event.slug}`}
                className="group flex items-center gap-4 rounded-xl border border-line bg-surface p-3 transition-colors hover:border-foreground/30"
              >
                <Media src={event.imageUrl} name={event.title} sizes="64px" className="size-16 shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{event.title}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-xs text-accent">
                    <Flame className="size-3.5 shrink-0" aria-hidden />
                    {/* The server's own end time, never a browser clock baseline. */}
                    <Countdown endsAt={event.endsAt} className="font-semibold tabular-nums" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {/* Sub-headed only when the events above it need separating from it.
          On its own under the section heading, a second heading is two titles
          for one list. */}
      {discounted.length > 0 &&
        (discounted.length >= COLLAGE_MINIMUM ? (
          // The approved presentation for a shelf of markdowns, used whenever
          // there are enough of them to fill it honestly. Below that it would
          // need padding, which is what it used to do.
          <PromoCollage products={discounted} />
        ) : (
          <div>
            {liveEvents.length > 0 && (
              <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold">
                <Flame className="size-4 text-accent" aria-hidden />
                {discounted.length === 1 ? "Reduced right now" : "Reduced by vendors"}
              </h3>
            )}
            {/* Four columns, not three. Widening the grid so a lone card fills
                the row would make a deal a physically bigger card than every
                other product on the page, and card size is the one thing the
                brief asks to be kept consistent. */}
            <ProductGrid products={shelf(discounted)} stores={storeMap} scrollOnMobile={false} />
          </div>
        ))}
    </Container>
  );
}
