"use client";

import { useState, useRef } from "react";
import { createPortal } from "react-dom";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { useScrollLockedEscape } from "@/hooks/use-scroll-locked-escape";
import { useLeaveReview } from "@/hooks/use-services";
import { cn } from "@/libs/cn";
import { ApiError } from "@/services/http";
import type { Booking } from "@/types/services";

const RATING_WORDS: Record<number, string> = {
  1: "Poor",
  2: "Not great",
  3: "Fine",
  4: "Good",
  5: "Excellent",
};

/**
 * The customer's one review of a completed booking.
 *
 * The API allows exactly one, and only once the work is marked completed, so
 * the rating is required and the comment is not — demanding written feedback
 * is how you end up with a wall of empty five-star reviews.
 *
 * The caller only renders this when `booking.hasReview` is false, so a second
 * attempt is not offered; the error path still handles it in case the booking
 * on screen is out of date.
 */
export function LeaveReviewDialog({
  booking,
  serviceName,
  open,
  onClose,
}: {
  booking: Booking;
  serviceName?: string;
  open: boolean;
  onClose: () => void;
}) {
  const leave = useLeaveReview(booking.serviceId);
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");

  const dialogRef = useRef<HTMLDivElement>(null);
  useScrollLockedEscape(open, onClose, dialogRef);

  const submit = () => {
    if (rating < 1) return;
    leave.mutate(
      { id: booking.id, rating, comment: comment.trim() || null },
      {
        onSuccess: () => {
          onClose();
          toast.success("Thanks — your review is published.");
        },
        onError: (error) => {
          onClose();
          toast.error(
            error instanceof ApiError ? error.message : "We couldn't save that review.",
          );
        },
      },
    );
  };

  if (!open || typeof document === "undefined") return null;

  // Hover previews a rating without committing it, but only with a pointer —
  // on touch the first tap is the choice.
  const shown = hovered || rating;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-foreground/40 backdrop-blur-[1px]"
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="leave-review-heading"
        className="rise-in relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-6"
      >
        <h2 id="leave-review-heading" className="text-lg font-semibold">
          How did it go?
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          {serviceName ? (
            <>
              Your review of <span className="font-medium text-foreground">{serviceName}</span> helps
              the next person decide. You can leave one review per booking.
            </>
          ) : (
            "Your review helps the next person decide. You can leave one review per booking."
          )}
        </p>

        <div className="mt-5">
          <span className="mb-2 block text-sm font-medium">Your rating</span>
          <div className="flex items-center gap-1" onMouseLeave={() => setHovered(0)}>
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setRating(value)}
                onMouseEnter={() => setHovered(value)}
                onFocus={() => setHovered(value)}
                onBlur={() => setHovered(0)}
                aria-label={`${value} star${value === 1 ? "" : "s"} — ${RATING_WORDS[value]}`}
                aria-pressed={rating === value}
                className="press grid size-11 place-items-center rounded-full"
              >
                <Star
                  className={cn(
                    "size-8 transition-colors",
                    value <= shown ? "fill-warning text-warning" : "text-line",
                  )}
                  aria-hidden
                />
              </button>
            ))}
            {shown > 0 && (
              <span className="ml-2 text-sm font-medium text-muted">{RATING_WORDS[shown]}</span>
            )}
          </div>
        </div>

        <label className="mt-5 block">
          <span className="mb-1.5 block text-sm font-medium">
            Anything to add? <span className="font-normal text-muted">(optional)</span>
          </span>
          <textarea
            className={cn(inputClass, "h-24 resize-y py-3")}
            maxLength={2000}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="What was good, what could have been better?"
          />
        </label>

        <div className="mt-6 flex flex-col gap-2.5">
          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={submit}
            disabled={rating < 1 || leave.isPending}
          >
            {leave.isPending ? "Publishing…" : "Publish review"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full"
            onClick={onClose}
            disabled={leave.isPending}
          >
            Not now
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
