"use client";

import { useMemo } from "react";
import { Loader2, Navigation } from "lucide-react";
import { StoreCard, StoreCardSkeleton } from "@/components/store/store-card";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { QueryError } from "@/components/ui/query-error";
import { SectionHeading } from "@/components/ui/section-heading";
import { useStores } from "@/hooks/use-catalog";
import { useShopperLocation } from "@/hooks/use-shopper-location";
import { distanceKm, isPoint } from "@/libs/geo";

const SHOWN = 6;

/**
 * Store discovery, which is only "near you" when it actually is.
 *
 * This section was headed "Stores near you" and showed the first six stores in
 * the backend's own order. Nothing about it was near anyone:
 * `/catalog/stores` takes `market_slug`, `category` and `audience` and has no
 * notion of distance — it carries `distance_km` and `travel_minutes` fields
 * that are null on every row, because nothing ever supplies a position to
 * compute them from. A shopper in Kumasi was told Accra shops were near them.
 *
 * Every store does carry a real latitude and longitude, so the distance is
 * computable here the moment the shopper's own position is known — and
 * `useShopperLocation` will only produce one they have actually given:
 * their pinned delivery address, or the device after they press the button.
 *
 * So the heading follows the data. With a position, these are genuinely the
 * closest shops and each says how far. Without one, the section says what it
 * really is — the shops on ODOS, in the order an admin arranged them — and
 * offers to sort them properly rather than quietly pretending it already has.
 */
export function StoresSection({
  title,
  subtitle,
  limit,
  featured = [],
}: {
  title?: string | null;
  subtitle?: string | null;
  limit?: number | null;
  /**
   * Store ids an administrator pinned to the front.
   *
   * Pinned shops lead; the rest follow in whatever order applies. They are
   * matched against the live store list, so a shop that has since been
   * suspended simply is not found and the row closes up behind it rather
   * than rendering a gap.
   */
  featured?: string[];
} = {}) {
  const stores = useStores();
  const { point, source, isLocating, canAsk, wasDenied, request } = useShopperLocation();

  const shown = limit ?? SHOWN;
  const ranked = useMemo(() => {
    const all = stores.data ?? [];
    const pinned = featured
      .map((id) => all.find((store) => store.id === id))
      .filter((store): store is NonNullable<typeof store> => Boolean(store));
    const rest = all.filter((store) => !featured.includes(store.id));
    if (!point) {
      return [...pinned, ...rest].slice(0, shown).map((store) => ({ store, km: undefined as number | undefined }));
    }

    // A shop with no pin cannot be ranked by distance, and dropping it would
    // hide a real shop over missing metadata — so it keeps its place at the
    // back, without a distance.
    // A pinned shop stays pinned, with its distance still shown: an
    // administrator choosing to feature it outranks proximity, and hiding
    // how far it is would be the one fact the shopper cannot get elsewhere.
    const withDistance = (store: (typeof all)[number]) => ({
      store,
      km: isPoint(store) ? distanceKm(point, store) : (undefined as number | undefined),
    });

    const nearest = rest
      .filter(isPoint)
      .map(withDistance)
      .sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
    const unplaced = rest.filter((store) => !isPoint(store)).map(withDistance);

    return [...pinned.map(withDistance), ...nearest, ...unplaced].slice(0, shown);
  }, [stores.data, point, featured, shown]);

  const located = Boolean(point);

  return (
    <Container className="mt-16 sm:mt-20">
      <SectionHeading
        title={title ?? (located ? "Stores near you" : "Stores on ODOS")}
        description={
          subtitle ??
          (located
            ? source === "address"
              ? "Closest to your default delivery address. Each vendor packs and delivers their own part."
              : "Closest to where you are now. Each vendor packs and delivers their own part."
            : "Independent vendors, each with their own riders and delivery rates.")
        }
        href="/stores"
        hrefLabel="All stores"
      />

      {/* Offered, never taken. The browser is not asked on page load, and a
          shopper who has refused once is not asked again by this button
          reappearing as though nothing happened. */}
      {canAsk && !wasDenied && (
        <div className="mb-5 -mt-1">
          <Button variant="outline" size="sm" onClick={request} disabled={isLocating}>
            {isLocating ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Finding you…
              </>
            ) : (
              <>
                <Navigation className="size-4" aria-hidden />
                Show stores near me
              </>
            )}
          </Button>
        </div>
      )}
      {wasDenied && (
        <p className="mb-5 -mt-1 text-sm text-muted">
          Location is turned off for this site, so these are in no particular order. You can still
          browse by market below.
        </p>
      )}

      {stores.isPending ? (
        <ul
          className="no-scrollbar -mx-4 flex gap-4 overflow-hidden px-5 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-5 sm:gap-y-9 sm:px-0 lg:grid-cols-3"
          aria-busy="true"
        >
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i} className="w-[84%] shrink-0 sm:w-auto sm:shrink">
              <StoreCardSkeleton />
            </li>
          ))}
        </ul>
      ) : stores.isError ? (
        <QueryError error={stores.error} onRetry={() => stores.refetch()} title="We couldn’t load stores" />
      ) : (
        <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto overscroll-x-contain px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-5 sm:gap-y-9 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
          {ranked.map(({ store, km }, index) => (
            <li key={store.id} className="w-[84%] shrink-0 snap-start sm:w-auto sm:shrink">
              <StoreCard store={store} priority={index < 3} distanceKm={km} showSave />
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
