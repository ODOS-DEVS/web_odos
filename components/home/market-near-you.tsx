"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Media } from "@/components/ui/media";
import { SectionHeading } from "@/components/ui/section-heading";
import { useMarkets, useStores } from "@/hooks/use-catalog";
import type { Market } from "@/types/catalog";
import { MARKETS_SHOWN } from "@/libs/home-rows";

/**
 * The physical markets ODOS vendors trade in — Kaneshie, Makola and the rest.
 *
 * This is the part of ODOS that no general marketplace has, so it keeps its
 * place on the home page. Two things about how it used to present itself did
 * not survive contact with the data:
 *
 * **It was headed "Markets near you".** A market carries no coordinates at all
 * — `MarketRead` is id, slug, title, image and sort order — so proximity was
 * never something this section could know. The stores section above it can say
 * "near you" because every store has a real pin; this one cannot, so it does
 * not.
 *
 * **It showed four of six, including empty ones.** Every market here now says
 * how many shops are actually in it, counted from the store list the page has
 * already loaded, and a market with none is left out — the same rule the
 * category strip follows, and for the same reason: a tile that opens onto
 * nothing is worse than a tile that is not there.
 *
 * That rule currently hides Spintex Market on production, and it is right to.
 * Spintex has one real vendor, Avantex, whose `market_slug` reads "spintex"
 * where the market's own slug is "spintex-market" — so the filter behind the
 * tile matches nothing and the page it opens is empty. That is a data fix in
 * the admin, not a display problem to paper over here.
 */
export function MarketNearYou({
  title,
  subtitle,
  limit,
}: {
  title?: string | null;
  subtitle?: string | null;
  limit?: number | null;
} = {}) {
  const { data: marketData } = useMarkets();
  const { data: storeData, isPending: storesPending } = useStores();

  const stocked = useMemo(() => {
    const counts = new Map<string, number>();
    for (const store of storeData ?? []) {
      if (store.marketSlug) counts.set(store.marketSlug, (counts.get(store.marketSlug) ?? 0) + 1);
    }

    return (marketData ?? [])
      .map((market) => ({ market, storeCount: counts.get(market.slug) ?? 0 }))
      // Until the stores arrive there is nothing to count, and hiding every
      // market on the strength of an unanswered query would blank the section
      // and then refill it.
      .filter(({ storeCount }) => storeCount > 0 || storesPending);
  }, [marketData, storeData, storesPending]);

  if (stocked.length === 0) return null;

  return (
    <div>
      <SectionHeading
        title={title ?? "Shop by market"}
        description={subtitle ?? "The physical markets ODOS vendors trade in."}
        href="/market"
        hrefLabel="All markets"
      />
      <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto overscroll-x-contain px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-5">
        {stocked.slice(0, Math.min(limit ?? MARKETS_SHOWN, MARKETS_SHOWN)).map(({ market, storeCount }) => (
          <li key={market.id} className="w-[84%] shrink-0 snap-start sm:w-auto sm:shrink">
            <MarketCard market={market} storeCount={storeCount} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function MarketCard({ market, storeCount }: { market: Market; storeCount: number }) {
  return (
    <Link href={`/market?market=${market.slug}`} className="press group block touch-manipulation select-none">
      <Media
        src={market.imageUrl}
        name={market.name}
        className="aspect-3/4 rounded-3xl"
        sizes="(min-width: 1024px) 18vw, (min-width: 640px) 30vw, 60vw"
        imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
      />
      <p className="mt-3 truncate text-sm font-semibold">{market.name}</p>
      {storeCount > 0 && (
        <p className="mt-0.5 text-xs text-muted tabular-nums">
          {storeCount} {storeCount === 1 ? "store" : "stores"}
        </p>
      )}
    </Link>
  );
}
