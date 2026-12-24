"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarClock,
  Loader2,
  Lock,
  MapPin,
  FileText,
  Package,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { ApiError } from "@/services/http";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { QueryError } from "@/components/ui/query-error";
import { DisputePanel } from "@/components/services/dispute-panel";
import {
  useBooking,
  useBookingCheckout,
  useService,
  useTransitionBooking,
} from "@/hooks/use-services";
import {
  bookingPaymentLabel,
  cancellationRefundPreview,
  cancellationTermsText,
  cancelledPaymentNote,
  isAlreadyCancelled,
} from "@/libs/booking-terms";
import { cn } from "@/libs/cn";
import { formatDateTime, formatMoney } from "@/libs/format";
import { BOOKING_STATUS_LABELS } from "@/libs/service-bookings";
import { forgetPendingPayment, rememberPendingPayment } from "@/libs/pending-payment";
import { TIME_WINDOWS } from "@/types/services";
import type { Booking } from "@/types/services";

const STATUS_TONE: Record<string, "neutral" | "accent" | "success" | "warning" | "danger"> = {
  pending_provider: "warning",
  pending_payment: "warning",
  confirmed: "accent",
  in_progress: "accent",
  completed: "success",
  cancelled: "neutral",
  declined: "neutral",
  expired: "neutral",
  disputed: "danger",
};

/** Statuses far enough along to carry a dispute, matching the account tab. */
const DISPUTABLE = ["confirmed", "in_progress", "completed", "disputed"];

const windowLabel = (value: string | null) =>
  TIME_WINDOWS.find((w) => w.value === value)?.label ?? null;

/**
 * What happens next, said plainly.
 *
 * The single most useful thing on this page. Before it existed, creating a
 * booking left the customer on the service page with either nothing or an
 * error — the by-request flow tried to open a checkout that cannot exist yet,
 * so a booking sitting happily in the vendor's queue was reported as a
 * failure.
 */
function nextStep(booking: Booking): string {
  switch (booking.status) {
    case "pending_provider":
      return "Waiting for the provider to accept. You'll be able to pay once they do, and nothing is charged before then.";
    case "pending_payment":
      return "The provider accepted. Pay to lock in your booking — ODOS holds the money until you confirm the work is done.";
    case "confirmed":
      return "Booked and paid. ODOS is holding your payment until the work is done.";
    case "in_progress":
      return "The provider has started. You'll be asked to confirm once they mark it complete.";
    case "completed":
      return booking.amountPaid > 0
        ? "Confirm the work from your bookings to release the payment, or it releases automatically 48 hours after it was marked complete."
        : "This booking is complete.";
    case "cancelled": {
      // D15: a paid booking that doesn't go ahead is refunded to the
      // customer's ODOS wallet (KutanaPay has no refund endpoint). D23: a late
      // cancel under the provider's terms is refunded in part.
      const note = cancelledPaymentNote(booking.paymentStatus, "customer");
      if (note) return note.startsWith("Cancelled") ? note : `This booking was cancelled. ${note}`;
      return booking.amountPaid > 0
        ? "This booking was cancelled. What you paid is refunded to your ODOS wallet."
        : "This booking was cancelled.";
    }
    case "declined":
      return "The provider couldn't take this one. You haven't been charged.";
    case "expired":
      return "This booking expired before it was paid, and the time was released.";
    case "disputed":
      return "ODOS is reviewing this booking with you and the provider. The payment stays held until it's settled.";
    default:
      return "";
  }
}

export function BookingDetailView({ bookingId }: { bookingId: string }) {
  const { data: booking, isPending, isError, error, refetch } = useBooking(bookingId);
  const searchParams = useSearchParams();
  // Stated by the redirect the backend built, so the outcome can be shown on
  // arrival rather than after a round trip.
  const paymentOutcome = searchParams.get("payment");

  // Whatever brought them here, a booking that is paid has no outstanding
  // payment — so the site-wide "still unconfirmed" banner goes. It used to
  // sit there indefinitely after a successful booking payment, because
  // nothing on this side ever cleared the stash.
  useEffect(() => {
    if (booking && booking.amountPaid > 0) forgetPendingPayment();
  }, [booking]);
  // The listing's cancellation terms (D23), to say what a cancel returns.
  const { data: service } = useService(booking?.serviceId ?? "");
  const checkout = useBookingCheckout();
  const transition = useTransitionBooking();
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);
  const [paymentsOff, setPaymentsOff] = useState<string | null>(null);

  if (isPending) {
    return <div className="h-72 animate-pulse rounded-2xl bg-surface-muted" aria-busy="true" />;
  }
  if (isError || !booking) {
    return (
      <QueryError
        error={error}
        onRetry={() => void refetch()}
        title="We couldn't load that booking"
      />
    );
  }

  const payable = booking.status === "pending_payment";
  const moneyHeld = ["confirmed", "in_progress", "disputed"].includes(booking.status);
  // D25: the refund follows the terms fixed on the booking. Older API builds
  // don't send them, so fall back to the listing's current terms.
  const terms = booking.cancellationTerms ?? {
    freeHours: service?.cancellationFreeHours ?? null,
    feePercent: service?.cancellationFeePercent ?? null,
  };
  const termsText = cancellationTermsText(terms);
  // Read when the dialog is open, not during every render of the page.
  const refundPreview = cancelling ? cancellationRefundPreview(terms, booking) : null;
  const paymentBadge = bookingPaymentLabel(booking.paymentStatus);
  // A customer may call off a booking the provider has not yet started. The
  // state machine is the authority; this only stops offering what it refuses.
  const cancellable = ["pending_provider", "pending_payment", "confirmed"].includes(
    booking.status,
  );

  const pay = async () => {
    setPaying(true);
    try {
      const { checkoutUrl, reference } = await checkout.mutateAsync(booking.id);
      if (!checkoutUrl) {
        toast.error("We couldn't open the payment page. Try again in a moment.");
        return;
      }
      if (reference) rememberPendingPayment(reference, "booking", booking.id);
      window.location.href = checkoutUrl;
    } catch (caught) {
      // 503 is "this environment cannot take payments", not "try again in a
      // minute". On staging that is a box with no gateway credentials, and
      // the generic retry message sent testers round the same loop.
      if (caught instanceof ApiError && caught.status === 503) {
        setPaymentsOff(caught.message);
        return;
      }
      toast.error(
        caught instanceof Error ? caught.message : "We couldn't start that payment.",
      );
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link
        href="/account?tab=bookings"
        className="press -my-2 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All bookings
      </Link>

      <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold tracking-tight break-words">
              {booking.serviceTitle ?? "Your booking"}
            </h1>
            <p className="mt-0.5 text-sm text-muted">Booking {booking.bookingNumber}</p>
          </div>
          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <Badge tone={STATUS_TONE[booking.status] ?? "neutral"}>
              {BOOKING_STATUS_LABELS[booking.status] ?? booking.status}
            </Badge>
            {paymentBadge && <Badge tone="neutral">{paymentBadge}</Badge>}
          </div>
        </div>

        {/* What to do next, before any of the detail. */}
        <p className="mt-4 rounded-xl bg-surface-muted p-3 text-sm leading-6">
          {nextStep(booking)}
        </p>

        {/* `dl > div > dt/dd` is the only nesting HTML allows. These rows
            wrapped the pair in a SECOND div to sit it beside an icon, which
            makes `dt` and `dd` grandchildren of the list — so the whole thing
            stopped being a description list to a screen reader. The icon
            lives in the `dt` now and the value is indented to match. */}
        <dl className="mt-4 space-y-3 border-t border-line pt-4 text-sm">
          {booking.quotationReference && (
            <div>
              <dt className="flex items-center gap-2 text-muted">
                <FileText className="size-4 shrink-0" aria-hidden />
                From your enquiry
              </dt>
              <dd className="ml-6 font-medium break-all">{booking.quotationReference}</dd>
            </div>
          )}

          {booking.packageTitle && (
            <div>
              <dt className="flex items-center gap-2 text-muted">
                <Package className="size-4 shrink-0" aria-hidden />
                Package
              </dt>
              <dd className="ml-6 font-medium">{booking.packageTitle}</dd>
            </div>
          )}

          <div>
            <dt className="flex items-center gap-2 text-muted">
              <CalendarClock className="size-4 shrink-0" aria-hidden />
              When
            </dt>
            <dd className="ml-6 font-medium">
                {booking.scheduledStartAt ? (
                  formatDateTime(booking.scheduledStartAt)
                ) : booking.preferredDate ? (
                  <>
                    {new Date(booking.preferredDate).toLocaleDateString(undefined, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                    {windowLabel(booking.preferredTimeWindow) && (
                      <span className="font-normal text-muted">
                        {" "}
                        · {windowLabel(booking.preferredTimeWindow)}
                      </span>
                    )}
                    <span className="block text-xs font-normal text-muted">
                      You asked for this day — the provider confirms the exact time.
                    </span>
                  </>
                ) : (
                  <span className="font-normal text-muted">To be agreed</span>
              )}
            </dd>
          </div>

          {(booking.locationAddress || booking.locationCity) && (
            <div>
              <dt className="flex items-center gap-2 text-muted">
                <MapPin className="size-4 shrink-0" aria-hidden />
                Where
              </dt>
              <dd className="ml-6 font-medium">
                {[booking.locationAddress, booking.locationCity].filter(Boolean).join(", ")}
              </dd>
            </div>
          )}

          {booking.customerNote && (
            <div>
              <dt className="text-muted">What you told them</dt>
              <dd className="mt-0.5 whitespace-pre-line break-words">{booking.customerNote}</dd>
            </div>
          )}
        </dl>

        <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Service</dt>
            <dd className="tabular-nums">{formatMoney(booking.baseAmount)}</dd>
          </div>
          {booking.addonsAmount > 0 && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Extras</dt>
              <dd className="tabular-nums">{formatMoney(booking.addonsAmount)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3 border-t border-line pt-1.5 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatMoney(booking.totalAmount)}</dd>
          </div>
          {booking.amountPaid > 0 && (
            <p className="flex items-center gap-1.5 pt-1 text-xs text-success">
              <ShieldCheck className="size-3.5 shrink-0" aria-hidden />
              {/* "Held" is only true while the job is live. A cancelled booking
                  kept saying the money was held after it was back in the
                  wallet (STG-8). */}
              {moneyHeld
                ? `${formatMoney(booking.amountPaid)} paid and held by ODOS.`
                : booking.status === "completed"
                  ? `${formatMoney(booking.amountPaid)} paid.`
                  : `${formatMoney(booking.amountPaid)} paid, then refunded.`}
            </p>
          )}
        </dl>

        {/* How the payment went, said plainly on arrival. The simulated page
            and the real gateway both come back through /payment/return, which
            names the outcome, so this reads the same either way. */}
        {paymentOutcome === "paid" && booking.amountPaid > 0 && moneyHeld && (
          <p
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl border border-success/30 bg-success-soft p-3 text-sm leading-6 text-success"
          >
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              Payment received. ODOS is holding{" "}
              <strong>{formatMoney(booking.amountPaid)}</strong> until you confirm the
              work is done.
            </span>
          </p>
        )}
        {paymentOutcome === "failed" && booking.amountPaid <= 0 && (
          <p
            role="status"
            className="mt-4 rounded-xl border border-warning/30 bg-warning-soft p-3 text-sm leading-6 text-warning"
          >
            That payment didn&apos;t go through, so nothing has been charged. Your
            booking is still held — you can try paying again below.
          </p>
        )}

        {paymentsOff && (
          <p
            role="status"
            className="mt-4 rounded-xl border border-warning/30 bg-warning-soft p-3 text-sm leading-6 text-warning"
          >
            {paymentsOff} Your booking is safe and still awaiting payment — nothing
            has been charged.
          </p>
        )}

        <div className="mt-5 grid gap-2 sm:flex sm:flex-wrap">
          {payable && (
            <Button type="button" size="lg" onClick={() => void pay()} disabled={paying}>
              {paying ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Opening payment…
                </>
              ) : (
                <>
                  <Lock className="size-4" aria-hidden />
                  Pay {formatMoney(booking.totalAmount)}
                </>
              )}
            </Button>
          )}
          <ButtonLink
            href={`/services/${booking.serviceId}`}
            variant={payable ? "outline" : "primary"}
            size="lg"
          >
            View the service
          </ButtonLink>
          {cancellable && (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className={cn("text-danger")}
              onClick={() => setCancelling(true)}
              disabled={transition.isPending}
            >
              Cancel booking
            </Button>
          )}
        </div>
      </div>

      <DisputePanel
        bookingId={booking.id}
        viewer="customer"
        enabled={DISPUTABLE.includes(booking.status)}
      />

      <ConfirmDialog
        open={cancelling}
        onCancel={() => setCancelling(false)}
        title="Cancel this booking?"
        description={
          booking.amountPaid <= 0
            ? "You haven't been charged, so nothing is refunded. The provider will be told."
            : refundPreview?.late && refundPreview.refund <= 0
              ? `It's inside the provider's notice window and the terms you agreed to keep the full payment, so you won't get money back. ${termsText ?? ""} The provider will be told.`
              : refundPreview?.late
              ? `It's inside the provider's notice window, so you get ${formatMoney(refundPreview.refund)} of the ${formatMoney(booking.amountPaid)} you paid back in your ODOS wallet; the provider keeps ${formatMoney(refundPreview.kept)}. ${termsText ?? ""} The provider will be told.`
              : `You've already paid, so the full ${formatMoney(booking.amountPaid)} is refunded to your ODOS wallet when the booking is cancelled.${termsText ? ` ${termsText}` : ""} The provider will be told.`
        }
        confirmLabel="Cancel booking"
        cancelLabel="Keep it"
        pending={transition.isPending}
        onConfirm={() =>
          transition.mutate(
            { id: booking.id, status: "cancelled" },
            {
              onSuccess: () => {
                toast.success("Booking cancelled.");
                setCancelling(false);
                void refetch();
              },
              onError: (caught) => {
                // D22: a second cancel loses the race; the booking is cancelled.
                if (isAlreadyCancelled(caught)) {
                  toast.info("This booking was already cancelled.");
                  setCancelling(false);
                  void refetch();
                  return;
                }
                toast.error(
                  caught instanceof Error
                    ? caught.message
                    : "We couldn't cancel that booking.",
                );
              },
            },
          )
        }
      />
    </div>
  );
}
