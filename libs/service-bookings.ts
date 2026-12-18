import type { BookingStatus } from "@/types/services";

/**
 * The booking state machine, from the provider's side.
 *
 * Mirrors `TRANSITIONS` and `ALLOWED_ACTORS` in the backend's
 * `app/services/service_booking_state.py`, filtered to the transitions a **provider** may make.
 * The backend refuses anything else, so offering a button for it would only produce an error —
 * the same mistake the vendor order ladder used to make.
 *
 * Deliberately absent: `pending_payment -> confirmed` and the two `expired` transitions are
 * system-only, and resolving a dispute is admin-only.
 */
export const PROVIDER_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending_provider: ["confirmed", "pending_payment", "declined"],
  pending_payment: ["cancelled"],
  confirmed: ["in_progress", "completed", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  declined: [],
  expired: [],
  disputed: [],
};

/**
 * Status wording from the provider's side of the table.
 *
 * Shared with the shopper for a long time, which is how a customer waiting on
 * a provider was told "Awaiting your response" — an instruction to act, aimed
 * at the wrong person. Use `bookingStatusLabel` and say who is reading.
 */
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending_provider: "Awaiting your response",
  pending_payment: "Awaiting payment",
  confirmed: "Confirmed",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
  declined: "Declined",
  expired: "Expired",
  disputed: "Disputed",
};


/** The same statuses, said to the customer. */
const CUSTOMER_STATUS_LABELS: Record<BookingStatus, string> = {
  pending_provider: "Waiting for the provider",
  pending_payment: "Ready to pay",
  confirmed: "Confirmed",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
  declined: "Declined",
  expired: "Expired",
  disputed: "Disputed",
};

/**
 * What this booking's status means to whoever is looking at it.
 *
 * `providerName` is used where naming them is clearer than "the provider" —
 * "Waiting for PGL" tells a shopper with four bookings which one is stuck on
 * whom.
 */
export function bookingStatusLabel(
  status: BookingStatus,
  viewer: "customer" | "provider",
  providerName?: string | null,
): string {
  if (viewer === "provider") return BOOKING_STATUS_LABELS[status] ?? status;
  if (status === "pending_provider" && providerName) return `Waiting for ${providerName}`;
  return CUSTOMER_STATUS_LABELS[status] ?? status;
}

/** Imperative wording for the button that performs each transition. */
export const BOOKING_ACTION_LABELS: Partial<Record<BookingStatus, string>> = {
  confirmed: "Accept booking",
  pending_payment: "Accept, ask for payment",
  declined: "Decline",
  in_progress: "Start work",
  completed: "Mark complete",
  cancelled: "Cancel",
};

const ALL = new Set<string>(Object.keys(PROVIDER_TRANSITIONS));

export function toBookingStatus(status: string): BookingStatus {
  const value = status.trim().toLowerCase();
  return ALL.has(value) ? (value as BookingStatus) : "pending_provider";
}

/**
 * What the provider may do next.
 *
 * `takesPaymentUpfront` removes the straight-to-confirmed accept. On a service
 * paid for in advance that button held the slot against GH₵0 — the customer
 * was never asked to pay, and the provider went on to mark work complete
 * against an empty escrow. The server refuses that move now; this stops
 * offering it, so the vendor is not clicking a button that errors.
 */
export const providerActions = (
  status: BookingStatus,
  options: { takesPaymentUpfront?: boolean } = {},
) => {
  const actions = PROVIDER_TRANSITIONS[status] ?? [];
  if (options.takesPaymentUpfront && status === "pending_provider") {
    return actions.filter((next) => next !== "confirmed");
  }
  return actions;
};

/** Work the provider still owes someone, for the queue counts. */
export const OPEN_BOOKING_STATUSES: BookingStatus[] = [
  "pending_provider",
  "pending_payment",
  "confirmed",
  "in_progress",
];

export const isBookingOpen = (status: BookingStatus) => OPEN_BOOKING_STATUSES.includes(status);

/**
 * Where the work happens. Mirrors `LOCATION_MODES` in `app/models/service.py`;
 * the API rejects anything outside this set.
 */
export const LOCATION_MODES = [
  { value: "provider", label: "At the provider's place" },
  { value: "customer", label: "They come to me" },
  { value: "remote", label: "Online" },
  { value: "agreed", label: "We'll agree on somewhere" },
] as const;

export const locationModeLabel = (mode: string | null | undefined) =>
  LOCATION_MODES.find((option) => option.value === mode)?.label ?? null;

/** Quotation states, in the customer's words rather than the column's. */
/**
 * The six values the database allows, from the check constraint on
 * `service_quotations.status`. Note it is "sent", not "quoted" — reading the
 * API rather than guessing is the difference between the accept button
 * appearing and never appearing at all.
 */
export const QUOTATION_STATUS_LABELS: Record<string, string> = {
  requested: "Waiting for a price",
  sent: "Price received",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
  withdrawn: "Withdrawn by the provider",
};

/** The same statuses from the provider's side. */
const PROVIDER_QUOTATION_LABELS: Record<string, string> = {
  requested: "New request",
  sent: "Quote sent",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
  withdrawn: "Withdrawn",
};

/**
 * What an enquiry's status means to whoever is reading it.
 *
 * The provider's queue rendered the raw column value — "requested" — and the
 * shopper's map says "Waiting for a price", which is true for them and
 * backwards for the provider, who is the one being waited on.
 */
export const quotationStatusLabel = (
  status: string,
  viewer: "customer" | "provider" = "customer",
) => {
  const table = viewer === "provider" ? PROVIDER_QUOTATION_LABELS : QUOTATION_STATUS_LABELS;
  return table[status] ?? status.replace(/_/g, " ");
};
