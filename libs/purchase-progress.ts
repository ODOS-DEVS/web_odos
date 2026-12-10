import type { Order, TrackingEvent } from "@/types/order";

/**
 * What a purchase is actually doing, from pressing Pay to the seller taking it.
 *
 * The result screen used to be a spinner and the words "Confirming your
 * payment…", so the most anxious thirty seconds of the whole flow showed nothing
 * about what was happening — and the wallet path showed even less: a toast
 * saying "Order placed" and a jump to the order page.
 *
 * These are the first three links of the same chain of custody the order page
 * continues, deliberately not a second vocabulary invented for checkout. The
 * order page picks up exactly where this leaves off, at `confirmed`.
 *
 * Every step is proved by an event the API recorded. Nothing is ticked on a
 * timer or inferred from how far along we guess we are: a tick means "this
 * happened, here is when", and an unticked step is information rather than an
 * oversight. That is the same rule the order progress bar follows, and the
 * reason it can be trusted.
 */
export const PURCHASE_STEPS = ["placed", "paid", "accepted"] as const;

export type PurchaseStep = (typeof PURCHASE_STEPS)[number];

/**
 * The event that proves each step, matched exactly rather than by substring.
 *
 * Exact because `payment_confirmed` contains `confirmed`: a stem match would
 * tick "Seller accepted" the instant the money landed, promising something no
 * vendor had done yet. That bug has already been fixed once on the order page
 * and is not worth reintroducing here.
 */
const STEP_EVIDENCE: Record<PurchaseStep, readonly string[]> = {
  placed: ["pending_payment", "pending"],
  paid: ["payment_confirmed", "paid"],
  accepted: ["confirmed"],
};

export const PURCHASE_STEP_LABELS: Record<PurchaseStep, string> = {
  placed: "Order placed",
  paid: "Payment confirmed",
  accepted: "Seller accepted it",
};

/**
 * What each step means while it has not happened yet.
 *
 * Written for the person watching. "Waiting for your payment" is the honest
 * description of a mobile money prompt sitting unanswered on a handset, and it
 * is what someone needs to read rather than a spinner.
 */
export const PURCHASE_STEP_WAITING: Record<PurchaseStep, string> = {
  placed: "Setting your order up",
  paid: "Waiting for your payment to clear",
  accepted: "The shop has been told. They usually accept within a few minutes.",
};

export type PurchaseStepState = {
  step: PurchaseStep;
  label: string;
  /** When it happened. Null means nothing has recorded it. */
  at: string | null;
  /** Who moved it, from the event log: `customer`, `system`, `vendor`. */
  actorRole: string | null;
};

/**
 * Evidence for each purchase step, in display order.
 *
 * `events` is the order's own `timeline`. Where an order carries none yet -- a
 * wallet payment settles before the first read -- every step is simply unticked,
 * which is accurate rather than empty: nothing has been recorded, so nothing is
 * claimed.
 */
export function purchaseSteps(events: readonly TrackingEvent[]): PurchaseStepState[] {
  return PURCHASE_STEPS.map((step) => {
    const match = events
      .filter((event) => STEP_EVIDENCE[step].includes(event.status))
      .sort((a, b) => a.at.localeCompare(b.at))[0];
    return {
      step,
      label: PURCHASE_STEP_LABELS[step],
      at: match?.at ?? null,
      actorRole: match?.actorRole ?? null,
    };
  });
}

/**
 * The step currently in flight: the first one without evidence.
 *
 * Null once the seller has accepted, because at that point the order page's own
 * progress bar is the thing to read and this one has nothing left to say.
 */
export function purchaseStepInFlight(steps: PurchaseStepState[]): PurchaseStep | null {
  return steps.find((entry) => entry.at === null)?.step ?? null;
}

/**
 * Steps for an order, tolerating one that has not loaded.
 *
 * The result screen renders before the verification lands, and showing a
 * three-step outline with nothing ticked is a better first paint than an empty
 * box that then jumps.
 */
export function purchaseStepsForOrder(order: Order | null | undefined): PurchaseStepState[] {
  return purchaseSteps(order?.timeline ?? []);
}
