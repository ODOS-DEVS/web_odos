"use client";

import { useCallback, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Star, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClass } from "@/components/ui/field";
import { Media } from "@/components/ui/media";
import { useMyReviewForItem, useMyReviews } from "@/hooks/use-my-reviews";
import { useQueryParam } from "@/hooks/use-query-param";
import { useOrders } from "@/hooks/use-orders";
import { deliveredAtFrom } from "@/libs/orders";
import { cn } from "@/libs/cn";
import { formatDate } from "@/libs/format";
import type { Order } from "@/types/order";

type ReviewableItem = {
  orderItemId: string;
  orderId: string;
  productId: string;
  name: string;
  imageUrl: string | null;
  orderNumber: string;
  deliveredAt: string;
};

/**
 * Only delivered packages can be reviewed, which is also what the API enforces. Reviews are keyed by
 * order + product, so the same product bought twice is reviewable once per order.
 */
function reviewableItems(orders: Order[]): ReviewableItem[] {
  const items: ReviewableItem[] = [];
  for (const order of orders) {
    for (const pkg of order.packages) {
      if (pkg.status !== "delivered") continue;
      const deliveredAt = deliveredAtFrom(order.timeline) ?? order.placedAt;
      for (const item of pkg.items) {
        items.push({
          orderItemId: item.id,
          orderId: order.id,
          productId: item.productId,
          name: item.name,
          imageUrl: item.imageUrl,
          orderNumber: order.number,
          deliveredAt,
        });
      }
    }
  }
  return items;
}

function StarPicker({ value, onChange, labelledBy }: { value: number; onChange: (next: number) => void; labelledBy: string }) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="-ml-2 flex">
      {Array.from({ length: 5 }, (_, i) => {
        const starValue = i + 1;
        const filled = starValue <= value;
        return (
          <button
            key={starValue}
            type="button"
            role="radio"
            aria-checked={starValue === value}
            aria-label={`${starValue} star${starValue > 1 ? "s" : ""}`}
            onClick={() => onChange(starValue)}
            className="press grid size-11 place-items-center rounded-lg text-warning focus-visible:outline-2 focus-visible:outline-foreground"
          >
            <Star className={cn("size-7", filled ? "fill-current" : "text-line")} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <div className="flex gap-0.5 text-warning" role="img" aria-label={`${value} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className={cn("size-4", i < value ? "fill-current" : "text-line")} aria-hidden />
      ))}
    </div>
  );
}

function ReviewForm({ item, initial, onCancel, onDone }: { item: ReviewableItem; initial?: { rating: number; comment: string }; onCancel: () => void; onDone: () => void }) {
  const { submit } = useMyReviews();
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [comment, setComment] = useState(initial?.comment ?? "");

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (rating === 0 || submit.isPending) return;
    submit.mutate(
      { orderId: item.orderId, productId: item.productId, rating, comment: comment.trim() },
      {
        onSuccess: () => {
          toast.success("Review submitted");
          onDone();
        },
        onError: (error) => toast.error(error instanceof Error ? error.message : "We couldn't submit your review"),
      },
    );
  };

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4 border-t border-line pt-4">
      <div>
        <p id={`rating-${item.orderItemId}`} className="mb-1 text-sm font-medium">Your rating</p>
        <StarPicker value={rating} onChange={setRating} labelledBy={`rating-${item.orderItemId}`} />
      </div>
      <div>
        <label htmlFor={`comment-${item.orderItemId}`} className="mb-1.5 block text-sm font-medium">
          Your review
        </label>
        <textarea
          id={`comment-${item.orderItemId}`}
          rows={3}
          placeholder="What did you think of this item?"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className={cn(inputClass, "h-auto min-h-24 resize-none py-3")}
        />
      </div>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Button type="submit" variant="accent" className="w-full sm:w-auto" disabled={rating === 0 || submit.isPending}>
          {submit.isPending ? "Submitting…" : "Submit review"}
        </Button>
        <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function ReviewableItemRow({ item, linked }: { item: ReviewableItem; linked: boolean }) {
  const review = useMyReviewForItem(item.orderId, item.productId);
  // Arriving from "Review this item" on the order page opens this row's form.
  const [open, setOpen] = useState(linked);
  const scrollTo = useCallback((node: HTMLDivElement | null) => node?.scrollIntoView({ block: "center" }), []);

  return (
    <div
      ref={linked ? scrollTo : undefined}
      className={cn("rounded-xl border bg-surface p-4 sm:p-5", linked ? "border-accent" : "border-line")}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Media src={item.imageUrl} name={item.name} sizes="56px" className="size-14 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[15px] font-semibold break-words">{item.name}</p>
          <p className="flex flex-wrap gap-x-3 text-[13px] text-muted">
            <span>Order {item.orderNumber}</span>
            <span>Delivered {formatDate(item.deliveredAt)}</span>
          </p>
        </div>
        {!review && !open && (
          <Button type="button" size="sm" variant="outline" className="max-sm:h-11 max-sm:basis-full shrink-0" onClick={() => setOpen(true)}>
            Rate and review
          </Button>
        )}
      </div>

      {review && !open && (
        <div className="mt-4 border-t border-line pt-4">
          <div className="flex items-center justify-between gap-3">
            <Stars value={review.rating} />
            <button type="button" onClick={() => setOpen(true)} aria-label={`Edit your review of ${item.name}`} className="press -mr-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm font-medium text-accent hover:opacity-80">
              <Pencil className="size-3.5" aria-hidden />
              Edit
            </button>
          </div>
          {review.comment && <p className="mt-2 text-sm break-words text-muted">{review.comment}</p>}
        </div>
      )}

      {open && (
        <ReviewForm
          item={item}
          initial={review ? { rating: review.rating, comment: review.comment } : undefined}
          onCancel={() => setOpen(false)}
          onDone={() => setOpen(false)}
        />
      )}
    </div>
  );
}

export function ReviewsTab() {
  const [linkedItemId] = useQueryParam("reviewItem");
  const orders = useOrders();
  const items = reviewableItems(orders.data ?? []);

  if (orders.isPending) {
    return (
      <div className="space-y-4" aria-busy="true">
        {[0, 1].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-surface-muted" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Star className="size-6 text-muted" aria-hidden />}
        iconBadge
        title="Nothing to review yet"
        description="Once an order is delivered, you'll be able to rate and review each item here."
      />
    );
  }

  return (
    <div className="space-y-4">
      {items.map((item) => (
        <ReviewableItemRow key={item.orderItemId} item={item} linked={item.orderItemId === linkedItemId} />
      ))}
    </div>
  );
}
