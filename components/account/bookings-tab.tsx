"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, CalendarClock, CheckCircle2, Clock, Loader2, Lock, MapPin, ShieldCheck, Star, Wrench } from "lucide-react";
import { LeaveReviewDialog } from "@/components/services/leave-review-dialog";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { TIME_WINDOWS } from "@/types/services";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { RaiseDisputeDialog } from "@/components/services/dispute-dialog";
import { DisputePanel } from "@/components/services/dispute-panel";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { formatDateTime, formatMoney } from "@/libs/format";
import { bookingStatusLabel } from "@/libs/service-bookings";
import { forgetPendingPayment } from "@/libs/pending-payment";
import {
  useBookingHold,
  useConfirmWork,
  useMyBookings,
  useVerifyBookingPayment,
} from "@/hooks/use-services";
import type { Booking } from "@/types/services";

const TONE: Record<string, BadgeTone> = {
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

/**
 * "47 hours" — how long is left, with no preposition on the front.
 *
 * `untilLabel` baked "in " into the string, so a caller that wanted a
 * different one got "pay by in 47 hours". The preposition belongs to the
 * sentence, not to the duration.
 */
function remainingLabel(iso: string): string | null {
  const ms = Date.parse(iso) - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return `${Math.max(1, Math.floor(ms / 60_000))} minutes`;
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"}`;
}

/** "in 31 hours", so a grace window reads as a deadline rather than a timestamp. */
function untilLabel(iso: string) {
  const left = remainingLabel(iso);
  return left ? `in ${left}` : "any moment now";
}

/**
 * Settles a booking payment the shopper has just come back from.
 *
 * `/payment/return` forwards here with `?booking=<reference>` and, until now,
 * nothing read it: the reference arrived, was dropped, and the booking sat at
 * "awaiting payment" until a webhook landed and the shopper happened to
 * reload. They had paid and the screen said otherwise.
 *
 * The gateway is the authority, so this asks the API to verify rather than
 * assuming the redirect means success — someone who abandoned the checkout
 * comes back through the same URL. The parameter is stripped afterwards so a
 * refresh does not re-run it, and the stash is cleared so the next return is
 * not misrouted by a stale entry.
 */
function ReturnedFromPayment() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const reference = params.get("booking");
  const verify = useVerifyBookingPayment();
  const started = useRef<string | null>(null);

  useEffect(() => {
    if (!reference || started.current === reference) return;
    started.current = reference;

    verify.mutate(reference, {
      onSettled: () => {
        forgetPendingPayment();
        const next = new URLSearchParams(params.toString());
        next.delete("booking");
        router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
      },
    });
  }, [reference, verify, params, pathname, router]);

  if (!reference) return null;

  if (verify.isPending) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-xl border border-line bg-surface-muted p-4 text-sm">
        <Loader2 className="size-4 shrink-0 animate-spin text-muted" aria-hidden />
        Confirming your payment with the provider…
      </p>
    );
  }

  if (verify.isError) {
    return (
      <p role="alert" className="flex gap-3 rounded-xl border border-warning/40 bg-warning-soft/30 p-4 text-sm">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
        <span>
          We couldn&apos;t confirm that payment just now. If it went through, the booking below
          will update on its own shortly — please don&apos;t pay again.
        </span>
      </p>
    );
  }

  return null;
}

/**
 * The escrow panel — the part of a booking the customer most needs to understand.
 *
 * Only fetched once the booking is far enough along to be holding money, so browsing a list of
 * old bookings does not fire a hold request per row.
 */
/**
 * Statuses far enough along to be holding money, and therefore the only ones
 * that can carry a dispute. Shared so the escrow panel and the dispute panel
 * cannot disagree about which rows are worth a request.
 */
const DISPUTABLE_STATUSES = ["confirmed", "in_progress", "completed", "disputed"];

const windowLabel = (value: string | null) =>
  TIME_WINDOWS.find((w) => w.value === value)?.label ?? null;

const preferredDateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

function EscrowPanel({ booking }: { booking: Booking }) {
  const relevant = DISPUTABLE_STATUSES.includes(booking.status);
  const { data: hold, isPending } = useBookingHold(booking.id, relevant);
  const confirm = useConfirmWork();
  const [confirming, setConfirming] = useState(false);
  const [disputing, setDisputing] = useState(false);

  if (!relevant) return null;
  if (isPending) {
    return (
      <p role="status" className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-xs text-muted">
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
        Checking what&apos;s held…
      </p>
    );
  }
  if (!hold) return null;

  if (hold.releasedAt) {
    return (
      <p className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-xs text-success">
        <CheckCircle2 className="size-3.5 shrink-0" aria-hidden />
        Paid to the provider on {formatDateTime(hold.releasedAt)}.
      </p>
    );
  }

  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="flex items-start gap-2 text-xs leading-5 text-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
        <span>
          ODOS is holding <strong className="text-foreground">{formatMoney(hold.amountHeld)}</strong>.
          {hold.awaitingConfirmation ? (
            <>
              {" "}
              The provider says the work is done. Confirm to release it, or it releases automatically{" "}
              {hold.autoReleaseAt ? untilLabel(hold.autoReleaseAt) : "after the grace window"}.
            </>
          ) : (
            " It is released once the work is done and you confirm."
          )}
        </span>
      </p>

      {hold.awaitingConfirmation && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          <Button type="button" size="sm" className="max-sm:h-11" onClick={() => setConfirming(true)} disabled={confirm.isPending}>
            <CheckCircle2 className="size-4" aria-hidden />
            Confirm and release
          </Button>
          <Button type="button" size="sm" variant="ghost" className="text-danger max-sm:h-11" onClick={() => setDisputing(true)}>
            <AlertTriangle className="size-4" aria-hidden />
            Something&apos;s wrong
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirming}
        onCancel={() => setConfirming(false)}
        title={`Release ${formatMoney(hold.amountHeld)} to the provider?`}
        description="Only do this once the work is genuinely finished. The payment leaves ODOS and goes to the provider, and this cannot be undone."
        confirmLabel="Confirm and release"
        cancelLabel="Not yet"
        pending={confirm.isPending}
        onConfirm={() =>
          confirm.mutate(booking.id, {
            onSuccess: () => {
              toast.success("Payment released. Thanks for confirming.");
              setConfirming(false);
            },
            onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't release that payment."),
          })
        }
      />

      {/* Replaces a bare confirm dialog that moved the booking to `disputed`
          and recorded nothing — leaving support to decide where real money
          goes from a status, and the provider with no idea what they were
          accused of. */}
      <RaiseDisputeDialog
        bookingId={booking.id}
        bookingNumber={booking.bookingNumber}
        amountHeld={hold.amountHeld}
        open={disputing}
        onClose={() => setDisputing(false)}
      />
    </div>
  );
}

function BookingRow({ booking }: { booking: Booking }) {
  const unpaid = booking.status === "pending_payment" || booking.amountPaid <= 0;
  const [reviewing, setReviewing] = useState(false);

  // The API takes one review per booking and only once the work is completed.
  // Both conditions are checked here so the button is never offered for a call
  // that would come straight back as a 400.
  const canReview = booking.status === "completed" && !booking.hasReview;

  const payable = booking.status === "pending_payment";

  return (
    <li className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {/* Every card reaches its own page. There was no route off this
              list at all, so a booking's detail — and its Pay button — were
              unreachable from the place shoppers actually look. */}
          <Link
            href={`/account/bookings/${booking.id}`}
            className="text-[15px] font-semibold break-words underline-offset-2 hover:underline"
          >
            {booking.serviceTitle ?? `Booking ${booking.bookingNumber}`}
          </Link>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted">
            <span>{booking.bookingNumber}</span>
            {booking.packageTitle && <span>{booking.packageTitle}</span>}
            {/* Where it came from, as the booking page already shows. */}
            {booking.quotationReference && <span>From {booking.quotationReference}</span>}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
            <CalendarClock className="size-3.5 shrink-0" aria-hidden />
            {/* The chosen day survives now. "No time scheduled yet" is only
                honest when the customer never named one. */}
            {booking.scheduledStartAt
              ? formatDateTime(booking.scheduledStartAt)
              : booking.preferredDate
                ? `${preferredDateLabel(booking.preferredDate)}${
                    windowLabel(booking.preferredTimeWindow)
                      ? `, ${windowLabel(booking.preferredTimeWindow)}`
                      : ""
                  } (you asked for this)`
                : "No time scheduled yet"}
          </p>
          {(booking.locationAddress || booking.locationCity) && (
            <p className="mt-0.5 flex items-start gap-1 text-xs break-words text-muted">
              <MapPin className="mt-px size-3.5 shrink-0" aria-hidden />
              {[booking.locationAddress, booking.locationCity].filter(Boolean).join(", ")}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-row-reverse items-center gap-3 max-sm:w-full max-sm:justify-end sm:flex-col sm:items-end sm:gap-1.5">
          <Badge tone={TONE[booking.status] ?? "neutral"}>
            {bookingStatusLabel(booking.status, "customer", booking.providerName)}
          </Badge>
          <span className="text-sm font-semibold tabular-nums">{formatMoney(booking.totalAmount)}</span>
        </div>
      </div>

      {/* The payment step was unreachable from here: the list said a payment
          was outstanding and offered no way to make it. */}
      {payable && (
        <div className="mt-3 rounded-xl bg-warning-soft p-3">
          <p className="flex items-start gap-2 text-xs text-foreground">
            <Clock className="mt-px size-3.5 shrink-0 text-warning" aria-hidden />
            {booking.providerName ?? "The provider"} accepted
            {remainingLabel(booking.paymentDeadlineAt ?? "")
              ? ` — pay within ${remainingLabel(booking.paymentDeadlineAt!)}`
              : ""}
            .
          </p>
          <ButtonLink href={`/account/bookings/${booking.id}`} size="sm" className="mt-2 max-sm:h-11 max-sm:w-full">
            <Lock className="size-4" aria-hidden />
            Pay {formatMoney(booking.totalAmount)}
          </ButtonLink>
        </div>
      )}

      {/* A booking the provider has not answered yet owes nothing: the
          customer pays once it is accepted, and "Payment not completed yet"
          over a request nobody has seen reads as a missed step they could
          have taken. The badge already says who is being waited on. */}
      {unpaid &&
        !payable &&
        booking.status !== "pending_provider" &&
        booking.status !== "cancelled" &&
        booking.status !== "declined" && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-warning-soft p-3 text-xs text-foreground">
          <Clock className="mt-px size-3.5 shrink-0 text-warning" aria-hidden />
          Payment not completed yet
          {remainingLabel(booking.paymentDeadlineAt ?? "")
            ? ` — due within ${remainingLabel(booking.paymentDeadlineAt!)}`
            : ""}
          .
        </p>
      )}

      <EscrowPanel booking={booking} />

      {/* Only queried for statuses that can carry one — most bookings are
          never disputed, and a 404 per row is three wasted requests. */}
      <DisputePanel
        bookingId={booking.id}
        viewer="customer"
        enabled={DISPUTABLE_STATUSES.includes(booking.status)}
      />

      <div className="mt-3 flex flex-wrap gap-2">
        <ButtonLink href={`/services/${booking.serviceId}`} variant="ghost" size="sm" className="max-sm:h-11">
          View the service
        </ButtonLink>
        {canReview && (
          <Button type="button" variant="outline" size="sm" className="max-sm:h-11" onClick={() => setReviewing(true)}>
            <Star className="size-4" aria-hidden />
            Leave a review
          </Button>
        )}
        {booking.status === "completed" && booking.hasReview && (
          <span className="inline-flex items-center gap-1.5 self-center text-xs text-muted">
            <Star className="size-3.5 fill-warning text-warning" aria-hidden />
            You reviewed this
          </span>
        )}
      </div>

      {canReview && (
        <LeaveReviewDialog
          booking={booking}
          open={reviewing}
          onClose={() => setReviewing(false)}
        />
      )}
    </li>
  );
}

/** The shopper's service bookings, with the escrow state front and centre. */
export function BookingsTab() {
  const { data, isPending, isError, error, refetch } = useMyBookings();

  if (isError) {
    return (
      <QueryError
        title="We couldn't load your bookings"
        error={error}
        onRetry={() => refetch()}
      />
    );
  }

  if (isPending) {
    return (
      <div className="space-y-3" aria-busy="true">
        {[0, 1].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl bg-surface-muted" />
        ))}
      </div>
    );
  }

  if (!data?.length) {
    return (
      <EmptyState
        icon={<Wrench className="size-10 text-muted" aria-hidden />}
        iconBadge
        title="No service bookings yet"
        description="When you book a professional on ODOS, it shows up here with its payment status."
        action={
          <ButtonLink href="/services" size="lg">
            Browse services
          </ButtonLink>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <ReturnedFromPayment />
      <p className="text-sm text-muted">
        {data.length} booking{data.length === 1 ? "" : "s"}. ODOS holds each payment until the work is confirmed —{" "}
        <Link href="/help" className="font-medium text-foreground underline underline-offset-2">
          how this works
        </Link>
        .
      </p>
      <ul className="space-y-4">
        {data.map((booking) => (
          <BookingRow key={booking.id} booking={booking} />
        ))}
      </ul>
    </div>
  );
}
