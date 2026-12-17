"use client";

import Link from "next/link";
import { Flame, Tag, Zap } from "lucide-react";
import { PromoCollage } from "@/components/home/promo-collage";
import { ProductGrid, ProductGridSkeleton } from "@/components/product/product-grid";
import { VoucherCard } from "@/components/store/voucher-card";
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
const MAX_PROMOTIONS = 3;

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
 *  - **Promo codes**, which are real, dated and usable at checkout. These are
 *    what give the section something to say on a quiet week, and the reason it
 *    no longer needs padding.
 *
 * Nothing real, nothing rendered.
 */
export function DealsSection() {
  const hub = useDealsHub();
  const { map: storeMap } = useStoreMap();

  if (hub.isPending) {
    return (
      <Container className="mt-20">
        <div className="mb-6 h-8 w-80 max-w-full animate-pulse rounded-lg bg-surface-muted" aria-busy="true" />
        <ProductGridSkeleton count={4} />
      </Container>
    );
  }

  // A deals section that failed to load is not a deals section that is empty,
  // but it is not worth an error panel either: the rest of the home page is
  // intact and there is nothing here for the shopper to retry towards.
  if (hub.isError || !hub.data) return null;

  const { flashEvents, dealProducts, promotions } = hub.data;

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
    .slice(0, MAX_PRODUCTS);

  const offers = promotions.slice(0, MAX_PROMOTIONS);

  if (liveEvents.length === 0 && discounted.length === 0 && offers.length === 0) return null;

  /**
   * Which block opens the section.
   *
   * ODOS currently has one advertisable markdown and three promo codes. A
   * single product card in a four-column grid is three empty columns, and a
   * section headed "Deals you don't want to miss" that opens on a hole reads
   * as broken however honest its contents are. The codes fill a row exactly,
   * so when markdowns are sparse they go first and the markdown follows.
   *
   * It flips back the moment there are enough markdowns to carry the opening,
   * which is the order the section wants whenever there is real stock behind
   * it.
   */
  const productsLead = discounted.length >= COLLAGE_MINIMUM;

  const productsBlock =
    discounted.length === 0 ? null : discounted.length >= COLLAGE_MINIMUM ? (
      // The approved presentation for a shelf of markdowns, used whenever
      // there are enough of them to fill it honestly. Below that it would
      // need padding, which is what it used to do.
      <PromoCollage products={discounted} />
    ) : (
      <div>
        {/* Labelled, because a lone card under a section heading reads as a
            grid that failed to load. Named, it reads as what it is: the one
            thing on ODOS that is reduced today.

            Four columns, not three. Widening the grid to fill the space makes
            this card larger than every other product card on the page, and
            card size is the one thing the brief asks to be consistent — a
            deal is not a bigger product. */}
        <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <Flame className="size-4 text-accent" aria-hidden />
          {discounted.length === 1 ? "Reduced right now" : "Reduced by vendors"}
        </h3>
        <ProductGrid products={discounted} stores={storeMap} scrollOnMobile={false} />
      </div>
    );

  const offersBlock =
    offers.length === 0 ? null : (
      <div>
        <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <Tag className="size-4 text-accent" aria-hidden />
          Codes to use at checkout
        </h3>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {offers.map((voucher) => (
            <li key={voucher.id}>
              <VoucherCard voucher={voucher} />
            </li>
          ))}
        </ul>
      </div>
    );

  const [first, second] = productsLead ? [productsBlock, offersBlock] : [offersBlock, productsBlock];

  return (
    <Container className="mt-20">
      <SectionHeading
        title="Deals you don’t want to miss"
        description="Real markdowns and codes you can use at checkout, from vendors across ODOS."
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
        <ul className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {liveEvents.map((event) => (
            <li key={event.id}>
              <Link
                href={`/deals#${event.slug}`}
                className="press group flex items-center gap-4 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-foreground/40"
              >
                <Media src={event.imageUrl} name={event.title} sizes="64px" className="size-16 shrink-0 rounded-xl" />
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

      {first}
      {second && <div className={first ? "mt-10" : undefined}>{second}</div>}
    </Container>
  );
}
