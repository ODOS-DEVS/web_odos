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
//
// These are the shopper's labels, used on every public page (UX-024).
// "They come to me" named the customer mode here but the provider mode in
// the provider application, so a storefront could read "comes to me" next to
// "at the provider's place". The provider-side forms keep their own
// first-person labels ("I travel to the customer" / "They come to me").
export const LOCATION_MODES = [
  { value: "provider", label: "At their place" },
  { value: "customer", label: "Comes to you" },
  { value: "remote", label: "Online" },
  { value: "agreed", label: "Arranged with you" },
] as const;

export const locationModeLabel = (mode: string | null | undefined) =>
  LOCATION_MODES.find((option) => option.value === mode)?.label ?? null;

/**
 * What a draft is still missing before `POST /bookings` would accept it.
 *
 * Mirrors the server's own refusals -- `_validate_location` and `_base_amount`
 * in the backend, plus the start-time rule in `create_booking` -- and returns
 * the same sentence the API would, so a customer reads one wording whichever
 * side caught it.
 *
 * This exists because the panel silently omitted two required fields for
 * months: `hours`, without which an hourly listing 400s on every quote, and
 * `location_mode`, without which EVERY booking of any kind was refused with
 * "Choose where the service should happen." Both were invisible in the UI --
 * the panel had no control for either -- so nothing on screen suggested the
 * customer had left anything out.
 *
 * Returns null when the draft is complete.
 */
export function missingBookingField(
  service: {
    pricingModel: string;
    bookingType: string;
    durationMinutes: number | null;
    locationModes: string[];
    packages?: { isActive?: boolean }[];
  },
  draft: {
    packageId?: string | null;
    hours?: number | null;
    locationMode?: string | null;
    locationAddress?: string | null;
    startAt?: string | null;
    preferredDate?: string | null;
  },
): string | null {
  const activePackages = (service.packages ?? []).filter((pkg) => pkg.isActive !== false);
  if (activePackages.length > 0 && !draft.packageId) {
    return "Choose a package to continue.";
  }
  if (service.pricingModel === "hourly" && !draft.packageId) {
    const hours = draft.hours ?? 0;
    if (hours <= 0) return "Tell us how many hours you need.";
    // Half-hour granularity, matching `_base_amount`.
    if (Math.round(hours * 2) !== hours * 2) return "Hours must be given in half-hour steps.";
  }

  const modes = service.locationModes ?? [];
  if (modes.length > 0) {
    if (!draft.locationMode) return "Choose where the service should happen.";
    if (!modes.includes(draft.locationMode)) {
      return "This provider does not offer that location option.";
    }
    if (draft.locationMode === "customer" && !(draft.locationAddress ?? "").trim()) {
      return "Add the address the provider should come to.";
    }
  }

  // A listing with an appointment length is booked into a slot, whichever
  // way it is confirmed. One without is a request against a rough day.
  if ((service.durationMinutes ?? 0) > 0) {
    if (!draft.startAt) return "Choose a date and time.";
  } else if (!draft.preferredDate) {
    return "Pick the day you'd like it done.";
  }

  return null;
}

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

/**
 * When "Mark complete" becomes possible (BIZ-011 / D6): not before the
 * booking's scheduled start. The API refuses earlier completion with 400,
 * because completing starts the escrow's release clock. Returns the start
 * time while it is still in the future, otherwise null (no start time on
 * record also means null, as the API allows it then).
 */
export function completionOpensAt(scheduledStartAt: string | null | undefined, now: number): Date | null {
  if (!scheduledStartAt) return null;
  const start = Date.parse(scheduledStartAt);
  if (!Number.isFinite(start) || start <= now) return null;
  return new Date(start);
}
