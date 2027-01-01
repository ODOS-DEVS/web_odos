/** When and how an order reaches the shopper, in words. */

import type { Order, OrderPackage } from "@/types/order";
import { groupByVisit } from "./delivery-quote";
import { isOrderLive, isOrderPaid } from "./order-state";

export const isCollect = (method: string | null | undefined) => method === "collect";

/** Orders priced by distance promise a day; older ones have the names they were sold under. */
export function deliveryMethodLabel(method: string | null | undefined, deliverOn: string | null): string {
  if (isCollect(method)) return "Customer collects";
  if (deliverOn) return method === "same_day" ? "Fast delivery" : "Day delivery";
  if (!method || method === "economy" || method === "standard") return "Standard delivery";
  if (method === "express") return "Express delivery";
  if (method === "same_day") return "Same-day delivery";
  const words = method.replace(/_/g, " ");
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} delivery`;
}

/** Packages that arrive together. One the shop cancelled isn't in the visit any more. */
export const orderVisits = (packages: readonly OrderPackage[]): OrderPackage[][] =>
  groupByVisit(packages, (pkg) => (pkg.status === "cancelled" ? null : pkg.tripGroup));

const DAY_MS = 86_400_000;
const longDay = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });

/** "today", "tomorrow" or "Thursday 31 Dec". Ghana is on UTC all year. */
export function dayName(date: string, now = Date.now()): string | null {
  const day = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(day)) return null;
  const away = Math.round((day - Math.floor(now / DAY_MS) * DAY_MS) / DAY_MS);
  if (away === 0) return "today";
  if (away === 1) return "tomorrow";
  return longDay.format(day).replace(",", "");
}

/** When riders bring day deliveries. The API says the same at checkout. */
const DAY_WINDOW = "2pm to 7pm";

/** The day promised at checkout, while the order is still on its way. */
export function promisedDay(
  order: Order,
  now = Date.now(),
): string | null {
  if (!order.deliverOn || isCollect(order.deliveryMethod) || !isOrderLive(order) || !isOrderPaid(order)) return null;
  // Something held it up, and its new day isn't known.
  if (order.status === "delayed" || order.status === "rescheduled") return null;
  const day = dayName(order.deliverOn, now);
  if (!day) return null;
  const late = Date.parse(`${order.deliverOn}T00:00:00Z`) < Math.floor(now / DAY_MS) * DAY_MS;
  if (late) return `Was due ${day}`;
  return order.deliveryMethod === "same_day" ? `Arriving ${day}` : `Arriving ${day}, ${DAY_WINDOW}`;
}

export type PackageCodeState = { kind: "code"; code: string } | { kind: "locked" } | null;

/** The shopper's code for a package the shop hands over itself. A rider on the app has their own. */
export function packageCode(pkg: Pick<OrderPackage, "handoverCode" | "handoverCodeLocked" | "delivery">): PackageCodeState {
  if (pkg.delivery?.dropoffCode) return null;
  if (pkg.handoverCode) return { kind: "code", code: pkg.handoverCode };
  return pkg.handoverCodeLocked ? { kind: "locked" } : null;
}

/** What a shopper can expect right after paying. */
export function nextAfterPaying(order: Pick<Order, "deliveryMethod" | "packages">): string {
  if (isCollect(order.deliveryMethod)) return "We'll tell you as soon as it's packed and ready to collect.";
  if (order.packages.length < 2) return "The shop packs it next, and you can follow it from the order page.";
  const visits = orderVisits(order.packages).length;
  if (visits === 1) return "Each shop packs its part, and everything arrives together in one visit.";
  return `Each shop packs its part. Your order arrives in ${visits} visits, and you can follow each one.`;
}

const TRIP_ORDER = [
  "pending_assignment",
  "offered",
  "accepted",
  "en_route_to_pickup",
  "arrived_at_pickup",
  "pickup_verification",
  "picked_up",
  "en_route_to_customer",
  "arrived_at_customer",
  "delivery_verification",
];

/** The package a shared visit is followed by: the shop the rider is at or riding to, then the shopper's door. */
export function visitLead(packages: readonly OrderPackage[]): OrderPackage | null {
  const coming = packages.filter(
    (pkg) => pkg.delivery && pkg.status !== "delivered" && !["cancelled", "delivered"].includes(pkg.delivery.status),
  );
  const stage = (pkg: OrderPackage) => TRIP_ORDER.indexOf(pkg.delivery!.status);
  const collected = TRIP_ORDER.indexOf("picked_up");
  // A status outside the trip (nobody home, going back) concerns the whole visit, so it leads.
  const stopped = coming.find((pkg) => stage(pkg) < 0);
  if (stopped) return stopped;
  const furthest = coming.sort((a, b) => stage(b) - stage(a));
  return furthest.find((pkg) => stage(pkg) < collected) ?? furthest[0] ?? null;
}
