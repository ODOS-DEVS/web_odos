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

export const providerActions = (status: BookingStatus) => PROVIDER_TRANSITIONS[status] ?? [];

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

export const quotationStatusLabel = (status: string) =>
  QUOTATION_STATUS_LABELS[status] ?? status.replace(/_/g, " ");
