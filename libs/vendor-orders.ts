import type { VendorOrder, VendorOrderDelivery, VendorOrderStatus, VendorProductStatus } from "@/types/vendor";
import { riderCanBeFollowed } from "./live-tracking";
import { dayName, deliveryMethodLabel, isCollect } from "./order-arrival";
import { formatElapsed } from "./vendor-elapsed";

/**
 * The vendor fulfilment ladder, mirroring the mobile app's `utils/vendorOrderFulfillment.ts`
 * and the backend's `VENDOR_STATUS_FORWARD_TRANSITIONS` (vendor_controller.py:123), which
 * documents itself as mirroring the same file.
 *
 * Why this is a separate domain from the shopper's `FulfilmentStatus`: that type collapses
 * `processing` and `ready` into one "preparing" value, which makes `ready -> out_for_delivery`
 * impossible to express. The backend only accepts exact single steps, so a flattened status
 * cannot drive these writes.
 */
const VENDOR_ORDER_NEXT_STATUS: Partial<Record<VendorOrderStatus, VendorOrderStatus>> = {
  pending: "confirmed",
  confirmed: "processing",
  processing: "ready",
  ready: "out_for_delivery",
};

/**
 * `delivered` is deliberately absent above and unreachable by a vendor: the customer confirms
 * the handoff in their own app (or it auto-releases), because a vendor self-certifying a
 * delivery they are paid for proves nothing. The backend rejects it with a 400.
 */
export const VENDOR_ORDER_STATUS_LABELS: Record<VendorOrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  ready: "Ready",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function vendorStatusLabel(status: VendorOrderStatus, collecting = false): string {
  if (collecting && status === "ready") return "Ready to collect";
  if (collecting && status === "delivered") return "Collected";
  return VENDOR_ORDER_STATUS_LABELS[status];
}

/** Imperative for the button that advances an order one step. */
const VENDOR_ORDER_ACTION_LABELS: Partial<Record<VendorOrderStatus, string>> = {
  pending: "Confirm order",
  confirmed: "Start preparing",
  processing: "Mark ready",
  ready: "Dispatch",
};

const VENDOR_ORDER_TIMELINE: VendorOrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "ready",
  "out_for_delivery",
  "delivered",
];

/** An order the customer collects never goes out. */
export const vendorOrderTimeline = (collecting: boolean) =>
  collecting ? VENDOR_ORDER_TIMELINE.filter((step) => step !== "out_for_delivery") : VENDOR_ORDER_TIMELINE;

const VENDOR_ORDER_STATUSES = new Set<string>(VENDOR_ORDER_TIMELINE.concat("cancelled"));

const NEW_STATUSES = new Set<VendorOrderStatus>(["pending", "confirmed"]);
const ACTIVE_STATUSES = new Set<VendorOrderStatus>(["processing", "ready", "out_for_delivery"]);
const DONE_STATUSES = new Set<VendorOrderStatus>(["delivered", "cancelled"]);

/**
 * Reads the vendor status off the wire.
 *
 * `status` on `VendorOrderRead` is already one of the seven canonical values and describes
 * *this vendor's package*, so it is used as-is. It must never be run through the shopper's
 * `normaliseStatus`: that joins `delivery_status` into the text, and the default
 * "not_dispatched" contains the substring "dispatch", which matched the out-for-delivery
 * rule and reported every undispatched order as already on its way.
 */
export function toVendorOrderStatus(status: string): VendorOrderStatus {
  const value = status.trim().toLowerCase();
  return VENDOR_ORDER_STATUSES.has(value) ? (value as VendorOrderStatus) : "pending";
}

/** The step the shop takes next, or null when the order moves on without it. */
export function vendorNextStep(
  order: Pick<VendorOrder, "status" | "odosCollects" | "deliveryMethod"> & { delivery: Pick<VendorOrderDelivery, "status"> | null },
): { status: VendorOrderStatus; label: string } | null {
  // Once a rider has it, the pickup code moves the order on.
  if (riderCanBeFollowed(order.delivery?.status, "seller")) return null;
  // Nothing for this shop to send: the customer comes for it, or an ODOS rider does.
  if (order.status === "ready" && (order.odosCollects || isCollect(order.deliveryMethod))) return null;
  const status = VENDOR_ORDER_NEXT_STATUS[order.status];
  const label = VENDOR_ORDER_ACTION_LABELS[order.status];
  return status && label ? { status, label } : null;
}

/** "Ready in" is asked when an order is accepted, and again on packing if it was skipped. */
export const asksWhenReady = (order: Pick<VendorOrder, "status" | "readyBy">) =>
  order.status === "pending" || (order.status === "confirmed" && !order.readyBy);

export const READY_IN_CHOICES = [
  { minutes: 15, label: "15 minutes" },
  { minutes: 30, label: "30 minutes" },
  { minutes: 60, label: "1 hour" },
  { minutes: 120, label: "2 hours" },
] as const;

/** "Day delivery, tomorrow". The day only matters while the order is open. */
export function vendorDeliveryText(order: Pick<VendorOrder, "deliveryMethod" | "deliverOn" | "status">, now = Date.now()): string {
  const label = deliveryMethodLabel(order.deliveryMethod, order.deliverOn);
  const day = order.deliverOn && isVendorOrderOpen(order.status) && !isCollect(order.deliveryMethod) ? dayName(order.deliverOn, now) : null;
  return day ? `${label}, ${day}` : label;
}

/** Cancellation is only offered before prep starts, matching `VENDOR_STATUS_CANCELLABLE_FROM`. */
export function canCancelVendorOrder(status: VendorOrderStatus) {
  return status === "pending" || status === "confirmed";
}

/** The "on the way" message. The server refuses it before the items are packed. */
export function canNotifyDeparture(status: VendorOrderStatus) {
  return status === "ready" || status === "out_for_delivery";
}

export function canAcknowledgeVendorOrder(status: VendorOrderStatus) {
  return NEW_STATUSES.has(status);
}

export type VendorOrderQueue = "new" | "active" | "done";

export const VENDOR_ORDER_QUEUES: { id: VendorOrderQueue; label: string }[] = [
  { id: "new", label: "New" },
  { id: "active", label: "Active" },
  { id: "done", label: "Done" },
];

function queueOf(status: VendorOrderStatus): VendorOrderQueue {
  if (NEW_STATUSES.has(status)) return "new";
  if (ACTIVE_STATUSES.has(status)) return "active";
  return "done";
}

/** Oldest first while the vendor still owes the customer something; newest first once closed. */
export function filterVendorOrdersByQueue(orders: VendorOrder[], queue: VendorOrderQueue) {
  const filtered = orders.filter((order) => queueOf(order.status) === queue);
  const anchor = (order: VendorOrder) => Date.parse(order.paidAt ?? order.placedAt) || 0;
  return filtered.sort((a, b) => (queue === "done" ? anchor(b) - anchor(a) : anchor(a) - anchor(b)));
}

export function countVendorOrdersByQueue(orders: VendorOrder[]) {
  return {
    new: orders.filter((o) => NEW_STATUSES.has(o.status)).length,
    active: orders.filter((o) => ACTIVE_STATUSES.has(o.status)).length,
    done: orders.filter((o) => DONE_STATUSES.has(o.status)).length,
  };
}

export const isVendorOrderOpen = (status: VendorOrderStatus) => !DONE_STATUSES.has(status);

/** Matches mobile's "danger" SLA threshold, so a late badge and the overdue count always agree. */
export const VENDOR_ORDER_OVERDUE_MINUTES = 45;

export function getVendorOrderWaitMinutes(order: VendorOrder, now = Date.now()) {
  const anchor = Date.parse(order.paidAt ?? order.placedAt);
  if (!Number.isFinite(anchor)) return 0;
  return Math.max(0, Math.floor((now - anchor) / 60_000));
}

export function isVendorOrderOverdue(order: VendorOrder, now = Date.now()) {
  return isVendorOrderOpen(order.status) && getVendorOrderWaitMinutes(order, now) >= VENDOR_ORDER_OVERDUE_MINUTES;
}

/** "Just placed", "40 minutes waiting", "2 days 3 hours waiting", "16 days waiting". See `formatElapsed`. */
export function formatVendorOrderWaitLabel(order: VendorOrder, now = Date.now()) {
  const minutes = getVendorOrderWaitMinutes(order, now);
  if (minutes < 1) return "Just placed";
  return `${formatElapsed(minutes)} waiting`;
}

/* ---------- Product status ---------- */

const PRODUCT_STATUSES = new Set<string>([
  "active",
  "hidden",
  "pending",
  "out_of_stock",
  "suspended",
  "draft",
]);

export function toVendorProductStatus(status: string): VendorProductStatus {
  const value = status.trim().toLowerCase();
  return PRODUCT_STATUSES.has(value) ? (value as VendorProductStatus) : "pending";
}

export const VENDOR_PRODUCT_STATUS_LABELS: Record<VendorProductStatus, string> = {
  active: "Live",
  hidden: "Hidden",
  pending: "Under review",
  out_of_stock: "Out of stock",
  suspended: "Suspended",
  draft: "Draft",
};

/** Hiding needs the product live or out of stock; republishing needs it hidden/out-of-stock and in stock. */
export const canHideVendorProduct = (status: VendorProductStatus) =>
  status === "active" || status === "out_of_stock";

export const canRepublishVendorProduct = (status: VendorProductStatus, stock: number) =>
  (status === "hidden" || status === "out_of_stock") && stock > 0;
