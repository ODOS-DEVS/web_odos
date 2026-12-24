"use client";

import { useMemo, useState } from "react";
import { MessageSquare, Star } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { QueryError } from "@/components/ui/query-error";
import { Rating } from "@/components/ui/rating";
import { TogglePill } from "@/components/ui/toggle-pill";
import { useReplyToReview, useVendorReviews } from "@/hooks/use-vendor-ops";
import { useVendorReveal } from "@/hooks/use-vendor-reveal";
import { formatDate } from "@/libs/format";
import type { VendorReview } from "@/types/vendor";

const STEP = 10;

type ReviewFilter = "all" | "unanswered";

function ReviewCard({ review }: { review: VendorReview }) {
  const reply = useReplyToReview();
  // Null while closed; prefilled with the existing reply when editing it.
  const [draft, setDraft] = useState<string | null>(null);

  const send = () => {
    const text = (draft ?? "").trim();
    if (!text) return;
    reply.mutate(
      { reviewId: review.id, reply: text },
      {
        onSuccess: () => {
          setDraft(null);
          toast.success("Reply posted");
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn’t post that reply."),
      },
    );
  };

  return (
    <li className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <Media src={review.productImageUrl} name={review.productTitle} sizes="48px" className="size-12 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="max-w-full min-w-0 truncate font-medium">{review.productTitle}</p>
            {review.isHidden && <Badge tone="warning">Hidden from shoppers</Badge>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
            <Rating value={review.rating} />
            <span className="min-w-0 break-words">{review.customerName}</span>
            <time dateTime={review.createdAt}>{formatDate(review.createdAt)}</time>
          </div>
        </div>
      </div>

      <p className="mt-3 text-sm leading-6 break-words whitespace-pre-wrap">{review.comment}</p>

      {review.vendorReply && draft === null ? (
        <div className="mt-4 rounded-lg bg-surface-muted p-3.5 text-sm">
          <div className="flex items-center justify-between gap-3">
            <p className="flex flex-wrap items-baseline gap-x-2 text-[13px] font-medium">
              Your reply
              {review.vendorRepliedAt && (
                <>
                  <time dateTime={review.vendorRepliedAt} className="font-normal text-muted">
                    {formatDate(review.vendorRepliedAt)}
                  </time>
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => setDraft(review.vendorReply ?? "")}
              aria-label={`Edit your reply to ${review.customerName}`}
              className="press -my-2 -mr-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-[13px] font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-foreground sm:-my-1 sm:min-h-8"
            >
              Edit
            </button>
          </div>
          <p className="mt-1.5 break-words whitespace-pre-wrap">{review.vendorReply}</p>
        </div>
      ) : draft !== null ? (
        <div className="mt-4">
          <label htmlFor={`reply-${review.id}`} className="sr-only">
            Reply to {review.customerName}
          </label>
          <textarea
            id={`reply-${review.id}`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            maxLength={1000}
            autoFocus
            placeholder="Thank them, or explain what you’ll do differently — every shopper on the product page sees this."
            className="w-full rounded-lg border border-line bg-surface px-4 py-3 text-base placeholder:text-muted/70 focus:border-foreground focus:outline-none sm:text-sm"
          />
          <div className="mt-2 flex gap-2">
            <Button
              size="sm"
              className="h-11 flex-1 sm:h-9 sm:flex-none"
              onClick={send}
              disabled={reply.isPending || !(draft ?? "").trim()}
              aria-busy={reply.isPending || undefined}
            >
              {reply.isPending ? "Posting…" : "Post reply"}
            </Button>
            <Button size="sm" variant="ghost" className="h-11 sm:h-9" onClick={() => setDraft(null)} disabled={reply.isPending}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <Button
            size="sm"
            variant="outline"
            className="h-11 sm:h-9"
            onClick={() => setDraft("")}
            aria-label={`Reply to ${review.customerName}`}
          >
            <MessageSquare className="size-4" aria-hidden />
            Reply
          </Button>
        </div>
      )}
    </li>
  );
}

export function VendorReviewsTab() {
  const reviews = useVendorReviews();
  const [filter, setFilter] = useState<ReviewFilter>("all");

  const rows = useMemo(() => {
    const all = reviews.data ?? [];
    return filter === "unanswered" ? all.filter((r) => !r.vendorReply) : all;
  }, [reviews.data, filter]);
  // A screenful at a time as the vendor scrolls; back to the top on a new filter.
  const reveal = useVendorReveal(rows.length, STEP, filter);

  if (reviews.isPending) return <div className="h-96 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />;
  if (reviews.isError) return <QueryError error={reviews.error} onRetry={() => reviews.refetch()} />;

  const all = reviews.data ?? [];
  const unanswered = all.filter((r) => !r.vendorReply).length;
  const average = all.length ? all.reduce((sum, r) => sum + r.rating, 0) / all.length : 0;

  const pageRows = rows.slice(0, reveal.count);

  return (
    <div className="space-y-5">
      {all.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <Rating value={average} />
            <span className="font-semibold tabular-nums">{average.toFixed(1)}</span>
            <span className="text-muted">
              from {all.length} {all.length === 1 ? "review" : "reviews"}
            </span>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Show reviews">
            <TogglePill selected={filter === "all"} onClick={() => setFilter("all")}>
              All
            </TogglePill>
            <TogglePill selected={filter === "unanswered"} onClick={() => setFilter("unanswered")}>
              Unanswered{unanswered > 0 && ` (${unanswered})`}
            </TogglePill>
          </div>
        </div>
      )}

      {pageRows.length > 0 ? (
        <>
          <ul className="space-y-3">
            {pageRows.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </ul>
          <InfiniteSentinel {...reveal.sentinel} endLabel={rows.length > STEP ? `All ${rows.length} reviews shown.` : undefined} />
        </>
      ) : (
        <EmptyState
          icon={<Star className="size-10 text-muted" aria-hidden />}
          title={all.length === 0 ? "No reviews yet" : "All caught up"}
          description={
            all.length === 0
              ? "Reviews shoppers leave on your products will show up here."
              : "Every review has a reply. Nice."
          }
        />
      )}
    </div>
  );
}
