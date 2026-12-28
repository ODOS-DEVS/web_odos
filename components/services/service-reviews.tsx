"use client";

import { useCallback, useMemo } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { UserAvatar } from "@/components/ui/user-avatar";
import { SafetyMenu } from "@/components/safety/safety-menu";
import { cn } from "@/libs/cn";
import { formatDate } from "@/libs/format";
import { useServiceReviews } from "@/hooks/use-services";

const PAGE = 6;

/** Five stars, filled to the rating. */
function Stars({ value, className }: { value: number; className?: string }) {
  return (
    // `role="img"`, not a bare span: ARIA prohibits `aria-label` on a generic
    // element, so the rating was labelled for nobody -- a screen reader read
    // five decorative icons and no number.
    <span
      role="img"
      className={cn("inline-flex gap-0.5", className)}
      aria-label={`${value} out of 5`}
    >
      {[1, 2, 3, 4, 5].map((step) => (
        <Star
          key={step}
          className={cn(
            "size-3.5",
            step <= value ? "fill-current text-warning" : "text-line",
          )}
          aria-hidden
        />
      ))}
    </span>
  );
}

/**
 * What customers said, under the listing they said it about.
 *
 * The rating and review count have been on the card and the detail page since
 * services launched, with no way to read what was behind them — writing a
 * review had an endpoint, reading them did not. A score nobody can check is
 * the first thing a careful shopper stops believing.
 *
 * Deliberately a list, not a grid of cards: the sections above this one are
 * already bordered panels, and reviews stacked in their own boxes inside a
 * page of boxes reads as packaging rather than as people talking. Hairlines
 * separate them and the text carries itself.
 */
export function ServiceReviews({
  serviceId,
  rating,
  reviewCount,
}: {
  serviceId: string;
  rating: number | null;
  reviewCount: number;
}) {
  const { data, isPending, isError, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } =
    useServiceReviews(serviceId, PAGE);
  const loadMore = useCallback(() => {
    void fetchNextPage();
  }, [fetchNextPage]);

  const reviews = useMemo(() => {
    const seen = new Set<string>();
    return (data?.pages ?? []).flatMap((page) => page.items).filter((review) => {
      if (seen.has(review.id)) return false;
      seen.add(review.id);
      return true;
    });
  }, [data]);

  // Nothing written yet is not a section worth showing. The aggregate badge in
  // the header already says there are none.
  if (reviewCount === 0) return null;

  return (
    <section aria-labelledby="service-reviews-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="service-reviews-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
          What customers say
        </h2>
        {rating !== null && (
          <p className="flex items-baseline gap-2 text-sm text-muted">
            <span className="text-2xl font-semibold tabular-nums text-foreground">
              {rating.toFixed(1)}
            </span>
            <Stars value={Math.round(rating)} className="translate-y-px" />
            <span className="tabular-nums">
              {reviewCount} review{reviewCount === 1 ? "" : "s"}
            </span>
          </p>
        )}
      </div>

      {isPending ? (
        <div className="mt-5 space-y-6" aria-busy="true">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex gap-3">
              <span className="size-9 shrink-0 animate-pulse rounded-full bg-surface-muted" />
              <div className="min-w-0 flex-1 space-y-2">
                <span className="block h-3 w-32 animate-pulse rounded bg-surface-muted" />
                <span className="block h-3 w-full animate-pulse rounded bg-surface-muted" />
                <span className="block h-3 w-4/5 animate-pulse rounded bg-surface-muted" />
              </div>
            </div>
          ))}
        </div>
      ) : isError && reviews.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          Reviews couldn&apos;t be loaded just now. The rating above is still the average of
          them.
        </p>
      ) : (
        <ul className="mt-5 divide-y divide-line">
          {reviews.map((review) => (
            <li key={review.id} className="flex gap-3 py-5 first:pt-0">
              <UserAvatar name={review.reviewerName} className="size-9 text-xs" sizes="36px" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-sm font-medium">{review.reviewerName}</span>
                  <span className="text-xs text-muted">{formatDate(review.createdAt)}</span>
                </div>
                <Stars value={review.rating} className="mt-1" />
                {review.comment && (
                  <p className="mt-2 text-sm leading-6 text-muted">{review.comment}</p>
                )}
                {review.providerResponse && (
                  // Indented and marked, because whose words these are matters
                  // more than how they look.
                  <div className="mt-3 border-l-2 border-line pl-3">
                    <p className="text-xs font-medium">Reply from the provider</p>
                    <p className="mt-1 text-sm leading-6 text-muted">
                      {review.providerResponse}
                    </p>
                  </div>
                )}
              </div>
              <SafetyMenu
                target="service_review"
                targetId={review.id}
                name={review.reviewerName}
                knownAs="reviewer"
                className="-mt-2 -mr-3"
              />
            </li>
          ))}
        </ul>
      )}

      {isFetchNextPageError ? (
        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-muted" role="alert">
          <span>More reviews couldn&apos;t be loaded.</span>
          <Button variant="outline" size="sm" onClick={loadMore}>
            Try again
          </Button>
        </div>
      ) : (
        reviews.length > 0 && (
          // The next reviews arrive on their own as the reader nears the end.
          <InfiniteSentinel hasMore={Boolean(hasNextPage)} loading={isFetchingNextPage} onLoadMore={loadMore} />
        )
      )}
    </section>
  );
}
