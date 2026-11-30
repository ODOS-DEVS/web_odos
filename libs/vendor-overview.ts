/**
 * What a provider's dashboard should say, derived from the lists it already has.
 *
 * The vendor dashboard and analytics endpoints are built entirely from
 * `list_vendor_orders_payloads` -- product orders. For a shop that only offers
 * services, every figure they produce is a true zero that reads as a lie: the
 * revenue trend draws a flat line and "best sellers" is permanently empty, for
 * a provider who may have worked all month.
 *
 * Rather than add a parallel analytics endpoint, these counts come from the
 * provider's own bookings, quotations and listings, which the seller centre
 * already loads. The wallet figures are the exception and need no help --
 * `release_booking_earnings` credits the same `VendorWallet` a product sale
 * does, so available balance, lifetime earnings and commission are already
 * true for both kinds of business.
 */
import type { Booking, Quotation, ServiceSummary } from "@/types/services";

export type ServiceQueues = {
  /** Bookings the customer is waiting on the provider to answer. */
  awaitingResponse: number;
  /** Accepted, now waiting on the customer's money. */
  awaitingPayment: number;
  /** Paid and on the books, not started. */
  confirmed: number;
  inProgress: number;
  completed: number;
  /** Everything still owed to someone, for the headline count. */
  open: number;
};

export function serviceQueues(bookings: Booking[]): ServiceQueues {
  const count = (status: string) => bookings.filter((booking) => booking.status === status).length;
  const awaitingResponse = count("pending_provider");
  const awaitingPayment = count("pending_payment");
  const confirmed = count("confirmed");
  const inProgress = count("in_progress");
  return {
    awaitingResponse,
    awaitingPayment,
    confirmed,
    inProgress,
    completed: count("completed"),
    open: awaitingResponse + awaitingPayment + confirmed + inProgress,
  };
}

/**
 * Bookings with a date, soonest first.
 *
 * Only the two states where the provider is expected to turn up: a request they
 * have not accepted is not yet in their diary, and a cancelled one is out of it.
 * Past dates are dropped -- a schedule that opens on last Tuesday is noise.
 */
export function upcomingBookings(bookings: Booking[], now = Date.now()): Booking[] {
  return bookings
    .filter((booking) => booking.status === "confirmed" || booking.status === "in_progress")
    .filter((booking) => booking.scheduledStartAt && Date.parse(booking.scheduledStartAt) >= now)
    .sort((a, b) => Date.parse(a.scheduledStartAt!) - Date.parse(b.scheduledStartAt!));
}

export type QuotationQueues = {
  /** A customer described a job and is waiting for a price. */
  awaitingPrice: number;
  /** Priced and sent; the customer has not answered. */
  awaitingCustomer: number;
  accepted: number;
};

export function quotationQueues(quotations: Quotation[]): QuotationQueues {
  const count = (status: string) => quotations.filter((quote) => quote.status === status).length;
  return {
    awaitingPrice: count("requested"),
    awaitingCustomer: count("sent"),
    accepted: count("accepted"),
  };
}

export type ListingHealth = {
  total: number;
  live: number;
  inReview: number;
  paused: number;
  needsChanges: number;
  draft: number;
  /** Weighted across listings, so a 5★ listing with one review cannot outvote the rest. */
  rating: number | null;
  reviewCount: number;
};

export function listingHealth(services: ServiceSummary[]): ListingHealth {
  const count = (status: string) => services.filter((service) => service.status === status).length;

  let weighted = 0;
  let reviewCount = 0;
  for (const service of services) {
    if (service.rating === null || service.reviewCount <= 0) continue;
    weighted += service.rating * service.reviewCount;
    reviewCount += service.reviewCount;
  }

  return {
    total: services.length,
    live: count("active"),
    inReview: count("pending_review"),
    paused: count("paused"),
    needsChanges: count("rejected"),
    draft: count("draft"),
    rating: reviewCount > 0 ? weighted / reviewCount : null,
    reviewCount,
  };
}
