"use client";

import { createPortal } from "react-dom";
import { useRef, useState } from "react";
import { CalendarDays, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useScrollLockedEscape } from "@/hooks/use-scroll-locked-escape";
import { useAcceptQuotation, useServiceSlots } from "@/hooks/use-services";
import { dayLabel, nextDays, timeLabel } from "@/libs/booking-days";
import { cn } from "@/libs/cn";
import { formatMoney } from "@/libs/format";
import { ApiError } from "@/services/http";
import type { Quotation } from "@/types/services";

/**
 * Accepting a quote books the work, so it needs a time (D24, BIZ-042).
 *
 * The API now refuses an accept without `start_at` ("Choose a date and time
 * for the work") and checks the time against the provider's diary. Before, a
 * booking could be created with no time at all and completed at once. So the
 * dialog asks for a day and one of the provider's free times, and the accept
 * button stays off until one is picked. A refusal (the slot went, the hold cap)
 * stays in the dialog so the customer can pick another time.
 */
export function QuoteAcceptDialog({
  quotation,
  open,
  onClose,
}: {
  quotation: Quotation;
  open: boolean;
  onClose: () => void;
}) {
  const accept = useAcceptQuotation();
  const [day, setDay] = useState<string | null>(null);
  const [startAt, setStartAt] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const slots = useServiceSlots(quotation.serviceId, open ? day : null, { packageId: quotation.packageId });

  const dialogRef = useRef<HTMLDivElement>(null);
  const close = () => {
    if (accept.isPending) return;
    setProblem(null);
    onClose();
  };
  useScrollLockedEscape(open, close, dialogRef);

  const submit = () => {
    if (!startAt) {
      setProblem("Choose a date and time for the work.");
      return;
    }
    setProblem(null);
    accept.mutate(
      { quotationId: quotation.id, startAt },
      {
        onSuccess: () => {
          onClose();
          setDay(null);
          setStartAt(null);
          toast.success("Accepted. It's in your bookings now — pay there to confirm the slot.");
        },
        onError: (error) => {
          setStartAt(null);
          setProblem(
            error instanceof ApiError
              ? `${error.message} Pick another time.`
              : "We couldn't accept that quote. Please try again.",
          );
        },
      },
    );
  };

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 grid items-end sm:place-items-center sm:p-4">
      <button
        type="button"
        aria-label="Close"
        onClick={close}
        className="absolute inset-0 bg-foreground/40 backdrop-blur-[1px]"
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quote-accept-heading"
        className="rise-in relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[90vh] sm:max-w-md sm:rounded-2xl sm:p-6"
      >
        <h2 id="quote-accept-heading" className="text-lg font-semibold">
          Accept {formatMoney(quotation.quotedAmount ?? 0)}?
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted">
          Pick when the work should happen. This creates a booking at that price; you pay from your
          bookings afterwards, and ODOS holds the money until you confirm the work is done.
        </p>

        <fieldset className="mt-5 min-w-0">
          <legend className="mb-2 text-sm font-semibold">When</legend>
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:-mx-6 sm:px-6">
            {nextDays(14).map((iso) => (
              <button
                key={iso}
                type="button"
                aria-pressed={day === iso}
                onClick={() => {
                  setDay(iso);
                  setStartAt(null);
                  setProblem(null);
                }}
                className={cn(
                  "press min-h-11 shrink-0 rounded-lg border px-3 py-2 text-sm font-medium",
                  day === iso ? "border-foreground bg-foreground text-background" : "border-line hover:border-foreground",
                )}
              >
                {dayLabel(iso)}
              </button>
            ))}
          </div>

          {day && (
            <div className="mt-3">
              {slots.isPending ? (
                <p role="status" className="flex items-center gap-2 text-xs text-muted">
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  Checking the provider&apos;s diary…
                </p>
              ) : slots.isError ? (
                <p className="text-xs text-muted">We couldn&apos;t load times for that day. Try another day.</p>
              ) : !slots.data?.length ? (
                <p className="flex items-center gap-1.5 text-xs text-muted">
                  <CalendarDays className="size-3.5 shrink-0" aria-hidden />
                  Nothing free on {dayLabel(day).toLowerCase()}. Try another day.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {slots.data.map((slot) => (
                    <button
                      key={slot.startAt}
                      type="button"
                      aria-pressed={startAt === slot.startAt}
                      onClick={() => {
                        setStartAt(slot.startAt);
                        setProblem(null);
                      }}
                      className={cn(
                        "press min-h-11 rounded-full border px-4 py-2 text-sm font-medium",
                        startAt === slot.startAt
                          ? "border-accent bg-accent text-accent-foreground"
                          : "border-line hover:border-foreground",
                      )}
                    >
                      {timeLabel(slot.startAt)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </fieldset>

        {problem && (
          <p role="alert" className="mt-4 rounded-xl bg-danger-soft p-3 text-sm text-danger">
            {problem}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          <Button type="button" size="lg" className="h-auto min-h-12 w-full py-3 whitespace-normal" onClick={submit} disabled={accept.isPending || !startAt}>
            {accept.isPending
              ? "Please wait…"
              : startAt && day
                ? `Accept and book for ${dayLabel(day)}, ${timeLabel(startAt)}`
                : "Pick a time to accept"}
          </Button>
          <Button type="button" variant="outline" size="lg" className="w-full" onClick={close} disabled={accept.isPending}>
            Cancel
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
