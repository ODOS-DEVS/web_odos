"use client";

import { Store as StoreIcon } from "lucide-react";
import { StoreCard, StoreCardSkeleton } from "@/components/store/store-card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { QueryError } from "@/components/ui/query-error";
import { useStores } from "@/hooks/use-catalog";
import { useProgressiveReveal } from "@/hooks/use-progressive-reveal";

/** Stores revealed per batch as the shopper scrolls: whole rows of the 1-, 2- and 3-column grid. */
const BATCH = 12;

export function StoresView() {
  const stores = useStores();
  const all = stores.data ?? [];
  const reveal = useProgressiveReveal(all.length, BATCH);

  return (
    <Container className="py-8 sm:py-12">
      <header className="mb-10 max-w-2xl">
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Stores</h1>
        <p className="mt-2 text-[15px] leading-7 text-muted">Every store packs its own orders. They reach you with the store’s own rider or an ODOS rider, and items from stores near each other can come in one visit.</p>
      </header>

      {stores.isPending ? (
        <ul className="grid grid-cols-1 gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i}>
              <StoreCardSkeleton />
            </li>
          ))}
        </ul>
      ) : stores.isError ? (
        <QueryError error={stores.error} onRetry={() => stores.refetch()} title="We couldn’t load stores" />
      ) : all.length === 0 ? (
        <EmptyState icon={<StoreIcon className="size-10 text-muted" aria-hidden />} title="No stores yet" description="Check back soon." />
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {all.slice(0, reveal.count).map((store, index) => (
              <li key={store.id}>
                <StoreCard as="h2" store={store} priority={index < 3} />
              </li>
            ))}
          </ul>
          <InfiniteSentinel
            className="mt-6"
            {...reveal.sentinel}
            endLabel={all.length > BATCH ? `All ${all.length} stores shown` : undefined}
          />
        </>
      )}
    </Container>
  );
}
