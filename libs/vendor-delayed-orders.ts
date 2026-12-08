import type { VendorOrder } from "@/types/vendor";

/**
 * Orders a vendor has not acted on yet, and how long they have been waiting.
 *
 * The backend already nags about these: a job runs every three minutes and pushes
 * a notification at 5, 15, 30 and 45 minutes. A vendor with the app installed gets
 * prodded; one working in a browser tab only finds out if they open the bell.
 *
 * The same thresholds are used here deliberately. A banner that disagreed with the
 * push a vendor just received would make both less trustworthy.
 */
export const REMINDER_TIERS_MINUTES = [5, 15, 30, 45] as const;

/** Past this, the backend calls it urgent rather than still waiting. */
const URGENT_AFTER_MINUTES = 30;

/** Only an order nobody has started. Once it is being prepared it is not late, it is in progress. */
const AWAITING_ACTION = new Set(["pending"]);

export type DelayedOrder = {
  order: VendorOrder;
  waitingMinutes: number;
  urgent: boolean;
};

/**
 * Measured from payment where we have it, falling back to when the order was
 * placed — the same anchor the backend uses, because a vendor's clock should not
 * start at a different moment from ODOS's.
 */
function waitingMinutes(order: VendorOrder, now: number): number {
  const anchor = Date.parse(order.paidAt ?? order.placedAt);
  if (Number.isNaN(anchor)) return 0;
  return Math.max(0, Math.floor((now - anchor) / 60_000));
}

export function delayedOrders(orders: readonly VendorOrder[], now = Date.now()): DelayedOrder[] {
  const threshold = REMINDER_TIERS_MINUTES[0];

  return orders
    .filter((order) => AWAITING_ACTION.has(order.status))
    .map((order) => {
      const minutes = waitingMinutes(order, now);
      return { order, waitingMinutes: minutes, urgent: minutes >= URGENT_AFTER_MINUTES };
    })
    .filter((row) => row.waitingMinutes >= threshold)
    .sort((a, b) => b.waitingMinutes - a.waitingMinutes);
}

/** "45 minutes", "1h 10m" — short enough for a banner. */
export function describeWait(minutes: number): string {
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}
