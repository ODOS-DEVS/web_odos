/**
 * Words and checks for an ODOS delivery, shared by the shopper's order page and the seller's
 * order detail. Pure, so the wording and the rules are tested without rendering.
 *
 * The API sends the delivery's raw status (`en_route_to_customer`, …). Each audience gets its own
 * sentence for it: the seller cares about the rider reaching the shop, the shopper about the
 * rider reaching them.
 */

import type { OrderPackageDeliveryRead } from "@/types/api";
import type { OrderDelivery } from "@/types/order";

export type DeliveryAudience = "seller" | "shopper";

const SELLER_STEPS: Record<string, string> = {
  pending_assignment: "Looking for a rider",
  offered: "Looking for a rider",
  accepted: "Rider is on the way to your shop",
  en_route_to_pickup: "Rider is on the way to your shop",
  arrived_at_pickup: "Rider is at your shop",
  pickup_verification: "Rider is at your shop",
  picked_up: "On the way to the customer",
  en_route_to_customer: "On the way to the customer",
  arrived_at_customer: "Rider is with the customer",
  delivery_verification: "Rider is with the customer",
  delivered: "Delivered",
  customer_unavailable: "The customer couldn't be reached",
  delivery_failed: "Delivery didn't go through",
  return_required: "Coming back to your shop",
  returning_to_vendor: "Coming back to your shop",
  returned: "Returned to your shop",
  cancelled: "Delivery cancelled",
  disputed: "Under review by ODOS",
};

const SHOPPER_STEPS: Record<string, string> = {
  pending_assignment: "Finding a rider for your package",
  offered: "Finding a rider for your package",
  accepted: "A rider is on the way to the shop",
  en_route_to_pickup: "A rider is on the way to the shop",
  arrived_at_pickup: "Your rider is collecting your package",
  pickup_verification: "Your rider is collecting your package",
  picked_up: "Your rider is on the way",
  en_route_to_customer: "Your rider is on the way",
  arrived_at_customer: "Your rider has arrived",
  delivery_verification: "Your rider has arrived",
  delivered: "Delivered",
  customer_unavailable: "Your rider couldn't reach you",
  delivery_failed: "This delivery didn't go through",
  return_required: "Your package is going back to the shop",
  returning_to_vendor: "Your package is going back to the shop",
  returned: "Your package went back to the shop",
  cancelled: "This delivery was cancelled",
  disputed: "ODOS is looking into this delivery",
};

function humanise(status: string): string {
  const text = status.replace(/[_-]+/g, " ").trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "Status unknown";
}

/**
 * Where a delivery stands, in the audience's words. An unknown status uses the server's own label
 * when it sent one, otherwise the raw status in plain words.
 */
export function deliveryStep(status: string, audience: DeliveryAudience, serverLabel?: string | null): string {
  const steps = audience === "seller" ? SELLER_STEPS : SHOPPER_STEPS;
  return steps[status] ?? (serverLabel?.trim() || humanise(status));
}

/** Statuses after which nothing more will happen without a person stepping in. */
const FINISHED = new Set(["delivered", "cancelled", "returned", "delivery_failed", "disputed"]);

/** Whether the delivery can still move, so the page should keep checking on it. */
export function deliveryIsActive(status: string | null | undefined): boolean {
  return Boolean(status) && !FINISHED.has(status as string);
}

/**
 * How often an open order's page re-asks, or false once nothing more can happen to it. The web has
 * no realtime channel, and a rider can be found long after the page was opened, so an order without
 * a delivery yet is asked about too.
 */
export function orderPollMs(deliveries: (string | null | undefined)[], open: boolean): number | false {
  if (deliveries.some(deliveryIsActive)) return 20_000;
  return open ? 30_000 : false;
}

/** The rider is on the way to, or at, the shop: the seller's pickup code is in play. */
export function riderIsComingToShop(status: string): boolean {
  return ["accepted", "en_route_to_pickup", "arrived_at_pickup", "pickup_verification"].includes(status);
}

/** The rider has the package and is on the way to, or at, the shopper. */
export function riderIsComingToShopper(status: string): boolean {
  return ["picked_up", "en_route_to_customer", "arrived_at_customer", "delivery_verification"].includes(status);
}

/** A handover code's digits, or null when there is nothing usable to show. */
export function codeDigits(code: string | null | undefined): string[] | null {
  const digits = (code ?? "").replace(/\D/g, "");
  return digits ? digits.split("") : null;
}

/** "Drop-off code: 4, 7, 1, 9" — read digit by digit rather than as "four thousand…". */
export function spokenCode(label: string, code: string | null | undefined): string {
  const digits = codeDigits(code);
  return digits ? `${label}: ${digits.join(", ")}` : label;
}

/** Below this many tries left, the holder is told how many remain. */
export const LOW_ATTEMPTS = 2;

/**
 * A warning about the rider's remaining tries at a code, or null when there is nothing worth
 * saying (plenty left, or the API didn't say).
 */
export function attemptsLeftNote(attemptsLeft: number | null | undefined): string | null {
  if (attemptsLeft === null || attemptsLeft === undefined || !Number.isFinite(attemptsLeft)) return null;
  if (attemptsLeft <= 0) {
    return "The rider typed the wrong code too many times, so it's locked. ODOS support will make a new one.";
  }
  if (attemptsLeft > LOW_ATTEMPTS) return null;
  return attemptsLeft === 1
    ? "The rider has 1 try left. Check they're typing the code shown here."
    : `The rider has ${attemptsLeft} tries left. Check they're typing the code shown here.`;
}

/** "About 12 min away" for a known ETA; null otherwise. */
export function etaLabel(minutes: number | null | undefined): string | null {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes) || minutes < 0) return null;
  const rounded = Math.max(1, Math.round(minutes));
  if (rounded < 60) return `About ${rounded} min away`;
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return rest ? `About ${hours} h ${rest} min away` : `About ${hours} h away`;
}

/**
 * Tries left at one code from `code_attempts_left`, which the API may send as a bare number (the
 * only code that payload is about) or as `{pickup, dropoff}`.
 */
export function attemptsLeftFor(
  value: number | { pickup?: number | null; dropoff?: number | null } | null | undefined,
  which: "pickup" | "dropoff",
): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const picked = value?.[which];
  return typeof picked === "number" && Number.isFinite(picked) ? picked : null;
}

/** The shopper's per-package delivery block, or null when there is none. Empty text reads as withheld. */
export function toOrderDelivery(d: OrderPackageDeliveryRead | null | undefined): OrderDelivery | null {
  if (!d || !d.status) return null;
  const text = (value: string | null | undefined) => (value && value.trim() ? value.trim() : null);
  return {
    status: d.status,
    stepLabel: text(d.step_label),
    riderFirstName: text(d.rider_first_name),
    vehicleType: text(d.vehicle_type),
    riderPhone: text(d.rider_phone),
    dropoffCode: text(d.dropoff_code),
    etaMinutes: typeof d.eta_minutes === "number" && Number.isFinite(d.eta_minutes) ? d.eta_minutes : null,
  };
}
