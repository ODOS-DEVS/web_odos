import { CornerDownRight, Star } from "lucide-react";
import { SafetyMenu } from "@/components/safety/safety-menu";
import type { Review } from "@/types/catalog";
import { formatDate } from "@/libs/format";

function Stars({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex gap-0.5 text-warning" role="img" aria-label={label}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className={i < Math.round(value) ? "size-4 fill-current" : "size-4 text-line"} aria-hidden />
      ))}
    </div>
  );
}

export function ReviewsList({ reviews }: { reviews: Review[] }) {
  return (
    <ul className="max-w-3xl divide-y divide-line border-t border-line">
      {reviews.map((review) => (
        <li key={review.id} className="py-5">
          <div className="flex items-center justify-between gap-3">
            <p className="font-medium">{review.author}</p>
            <span className="flex items-center gap-1">
              <time dateTime={review.date} className="text-xs text-muted">
                {formatDate(review.date)}
              </time>
              <SafetyMenu target="review" targetId={review.id} name={review.author} knownAs="reviewer" className="-my-3 -mr-3" />
            </span>
          </div>
          <div className="mt-1">
            <Stars value={review.rating} label={`${review.rating} out of 5 stars`} />
          </div>
          <p className="mt-2.5 max-w-[65ch] text-sm leading-6 text-foreground/85">{review.body}</p>
          {review.vendorReply && (
            <p className="mt-3 flex gap-2 border-l-2 border-line pl-3 text-sm">
              <CornerDownRight className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
              <span>
                <span className="font-medium">Reply from the vendor:</span> <span className="text-muted">{review.vendorReply}</span>
              </span>
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
