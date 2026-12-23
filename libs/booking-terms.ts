/**
 * Service cancellation terms and what a cancelled booking's money did (D23).
 *
 * A service may set `cancellation_free_hours` and `cancellation_fee_percent`.
 * A customer who cancels a paid booking less than that many hours before the
 * start gets (100 − fee)% back, the provider keeps the rest, and the booking's
 * `payment_status` becomes `partially_refunded`. Both null (every older
 * listing) or a 0% fee means a full refund. Mirrors
 * `booking_refund_service.policy_refund_share`.
 */

export type CancellationTerms = { freeHours: number | null; feePercent: number | null };

const hoursText = (h: number) =>
  h % 24 === 0 && h >= 24 ? `${h / 24} day${h === 24 ? "" : "s"}` : `${h} hour${h === 1 ? "" : "s"}`;

/**
 * Whether the terms keep anything at all. A 0-hour window is free right up to
 * the start (the API compares "hours left >= free hours"), so it keeps nothing.
 */
export function hasCancellationFee(terms: CancellationTerms): boolean {
  return terms.freeHours !== null && terms.freeHours > 0 && terms.feePercent !== null && terms.feePercent > 0;
}

/** "Free cancellation until 24 hours before the start. After that you get 50% back." */
export function cancellationTermsText(terms: CancellationTerms, who: "you" | "customers" = "you"): string | null {
  if (!hasCancellationFee(terms)) return null;
  const back = 100 - (terms.feePercent ?? 0);
  const tail = back > 0 ? `${who} get ${back}% back` : `${who} get nothing back`;
  return `Free cancellation until ${hoursText(terms.freeHours ?? 0)} before the start. After that ${tail}.`;
}

/**
 * What cancelling now would return, as a preview. The API decides the real
 * figure when the cancel is written; this is only to warn before the tap.
 */
export function cancellationRefundPreview(
  terms: CancellationTerms,
  booking: { amountPaid: number; scheduledStartAt: string | null },
  now: number = Date.now(),
): { refund: number; kept: number; late: boolean } {
  const paid = booking.amountPaid;
  const start = booking.scheduledStartAt ? Date.parse(booking.scheduledStartAt) : NaN;
  if (paid <= 0 || !hasCancellationFee(terms) || !Number.isFinite(start)) return { refund: paid, kept: 0, late: false };
  if (start - now >= (terms.freeHours ?? 0) * 3_600_000) return { refund: paid, kept: 0, late: false };
  const refund = Math.round(paid * (1 - (terms.feePercent ?? 0) / 100) * 100) / 100;
  return { refund, kept: Math.round((paid - refund) * 100) / 100, late: true };
}

/** One sentence about where a cancelled booking's money went, or null. */
export function cancelledPaymentNote(paymentStatus: string, viewer: "customer" | "provider"): string | null {
  const status = (paymentStatus || "").trim().toLowerCase();
  if (status === "non_refundable") {
    return viewer === "customer"
      ? "Cancelled — non-refundable under the terms you agreed to, so no money came back."
      : "Cancelled — non-refundable under the terms the customer agreed to. The payment is yours.";
  }
  if (status === "partially_refunded") {
    return viewer === "customer"
      ? "It was cancelled inside the provider's notice window, so they kept a cancellation fee under their terms. The rest of what you paid is back in your ODOS wallet."
      : "Cancelled inside your notice window, so your cancellation fee is in your wallet. The rest went back to the customer.";
  }
  if (status === "refunded") {
    return viewer === "customer" ? "What you paid is back in your ODOS wallet." : "The customer was refunded in full.";
  }
  return null;
}

/** Badge text for a booking's payment status. */
export function bookingPaymentLabel(paymentStatus: string): string | null {
  switch ((paymentStatus || "").trim().toLowerCase()) {
    case "partially_refunded":
      return "Part refunded";
    case "non_refundable":
      return "Non-refundable";
    case "refunded":
      return "Refunded";
    default:
      return null;
  }
}

/**
 * A cancel that lost a race with another cancel (D22). The API answers the
 * second one with 400 ("The booking is already in that state." or "A cancelled
 * booking cannot become cancelled."). The booking *is* cancelled, so that is
 * news, not a failure.
 */
export function isAlreadyCancelled(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { status, message } = error as { status?: unknown; message?: unknown };
  return (
    status === 400 &&
    typeof message === "string" &&
    /already in that state|cancelled booking cannot|already cancelled/i.test(message)
  );
}
