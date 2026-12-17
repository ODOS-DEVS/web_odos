"use client";

import Link from "next/link";
import { VerifiedBadge } from "@/components/store/verified-badge";
import { SaveStoreButton } from "@/components/store/save-store-button";
import { MapPin, Navigation, Star, Truck } from "lucide-react";
import type { Store } from "@/types/catalog";
import { formatMoneyCompact } from "@/libs/format";
import { formatDistance } from "@/libs/geo";
import { CardSkeleton } from "@/components/ui/card-skeleton";
import { Media } from "@/components/ui/media";

/**
 * Store card: the vendor's own banner as the cover, a bold offer tag, the logo as a small identity mark,
 * and three quiet lines beneath. The whole card is one link.
 */
export function StoreCard({
  store,
  priority,
  distanceKm,
  showSave = false,
  as: Heading = "h3",
}: {
  store: Store;
  priority?: boolean;
  /**
   * How far this shop is, when the shopper has told us where they are.
   *
   * Absent means absent: the card says nothing about distance rather than
   * implying closeness it cannot support.
   */
  distanceKm?: number;
  /** Adds the save control. Off by default so dense lists stay quiet. */
  showSave?: boolean;
  /**
   * The card's heading level.
   *
   * h3 by default, which is right on the home page where these sit beneath a
   * section's h2. On the stores directory the page heading is h1 and nothing
   * sits between, so h3 skips a level -- someone navigating by heading hears a
   * gap and cannot tell whether they missed a section.
   */
  as?: "h2" | "h3";
}) {
  const place = [store.city, store.region].filter(Boolean).join(", ");

  return (
    <article className="group relative flex flex-col rounded-2xl has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-accent">
      <div className="relative aspect-16/11">
        <div className="absolute inset-0 overflow-hidden rounded-2xl bg-surface-muted">
          <Media
            src={store.bannerUrl ?? store.logoUrl}
            name={store.name}
            priority={priority}
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="size-full"
            imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
          />

          {/* Offer tag: solid and bold so it reads before anything else, like a shelf label. */}
          {store.deliveryBadge && (
            <span className="absolute top-3 left-3 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 truncate rounded-md bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground shadow-sm">
              <Truck className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{store.deliveryBadge}</span>
            </span>
          )}
          {store.isOnVacation && (
            <span className="absolute top-3 right-3 rounded-md bg-surface px-2.5 py-1 text-xs font-semibold shadow-sm">On vacation</span>
          )}

          {/* Above the card's stretched link so pressing it saves rather than
              navigates. Its own button, not a second anchor, so the card
              still has exactly one destination. */}
          {showSave && !store.isOnVacation && (
            <span className="absolute top-2.5 right-2.5 z-10">
              <SaveStoreButton store={store} />
            </span>
          )}

          {/* Fills its badge, like the logo on the store header and in every other list.
              `object-contain` plus padding left the logo floating inside the badge, and in
              dark mode the gap it left read as a frame around logos that carry their own
              light background. No ring either: the shadow alone lifts the badge off the
              banner, and any border drawn around a logo that reaches its own edge reads as
              a seam on top of the artwork. */}
          <Media
            src={store.logoUrl}
            name={store.name}
            sizes="48px"
            className="absolute bottom-3 left-3 size-12 rounded-xl bg-surface shadow-md"
          />
        </div>
      </div>

      <div className="mt-3.5 px-0.5">
        <div className="flex items-baseline justify-between gap-3">
          <Heading className="flex min-w-0 items-center gap-1 text-sm font-semibold tracking-tight min-[360px]:text-base">
            <Link
              href={`/stores/${store.slug}`}
              className="truncate underline-offset-4 group-hover:underline after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
            >
              {store.name}
            </Link>
            {store.verificationStatus === "verified" && <VerifiedBadge size="sm" />}
          </Heading>
          {store.rating > 0 && (
            <p className="flex shrink-0 items-center gap-1 text-xs min-[360px]:text-sm" aria-label={`Rated ${store.rating.toFixed(1)} out of 5`}>
              <Star className="size-3.5 fill-current text-warning" aria-hidden />
              <span className="font-semibold tabular-nums">{store.rating.toFixed(1)}</span>
            </p>
          )}
        </div>
        {store.category && <p className="mt-0.5 line-clamp-1 text-[13px] text-muted min-[360px]:text-sm">{store.category}</p>}
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-muted min-[360px]:text-sm">
          {place && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {place}
            </span>
          )}
          {/* Straight-line, and described as "away" rather than as a delivery
              distance — what a rider drives is longer, and this number must
              never be mistaken for a fee or an ETA. */}
          {distanceKm !== undefined && (
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Navigation className="size-3.5" aria-hidden />
              {formatDistance(distanceKm)}
            </span>
          )}
          {store.deliveryFeeFrom !== null && (
            <span className="tabular-nums">{store.deliveryFeeFrom === 0 ? "Free delivery" : `From ${formatMoneyCompact(store.deliveryFeeFrom)}`}</span>
          )}
        </p>
      </div>
    </article>
  );
}

export function StoreCardSkeleton() {
  return <CardSkeleton aspect="aspect-16/11" />;
}
