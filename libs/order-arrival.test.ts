import { describe, expect, it } from "vitest";
import type { Order, OrderDelivery, OrderPackage } from "@/types/order";
import { dayName, deliveryMethodLabel, nextAfterPaying, orderVisits, packageCode, promisedDay, visitLead } from "./order-arrival";

const NOW = Date.parse("2026-12-29T22:30:00Z");

const pkg = (id: string, over: Partial<OrderPackage> = {}) =>
  ({ id, status: "preparing", tripGroup: null, delivery: null, handoverCode: null, handoverCodeLocked: false, ...over }) as OrderPackage;
const rider = (status: string, dropoffCode: string | null = null) => ({ status, dropoffCode }) as OrderDelivery;

const order = (over: Partial<Order> = {}) =>
  ({
    deliverOn: "2026-12-30",
    deliveryMethod: "economy",
    status: "preparing",
    lifecycle: "processing",
    paymentStatus: "paid",
    paidAt: "2026-12-29T10:00:00Z",
    packages: [],
    ...over,
  }) as unknown as Order;

describe("the promised day", () => {
  it("is said the way people say it", () => {
    expect(dayName("2026-12-29", NOW)).toBe("today");
    expect(dayName("2026-12-30", NOW)).toBe("tomorrow");
    expect(dayName("2026-12-31", NOW)).toBe("Thursday 31 Dec");
    expect(dayName("soon", NOW)).toBeNull();
  });

  it("shows on a paid order still coming, and says when it is late", () => {
    expect(promisedDay(order(), NOW)).toBe("Arriving tomorrow, 2pm to 7pm");
    expect(promisedDay(order({ deliverOn: "2026-12-28" }), NOW)).toBe("Was due Monday 28 Dec");
  });

  it("stays quiet when there is no delivery to wait for", () => {
    expect(promisedDay(order({ deliveryMethod: "collect" }), NOW)).toBeNull();
    expect(promisedDay(order({ deliverOn: null }), NOW)).toBeNull();
    expect(promisedDay(order({ lifecycle: "delivered" }), NOW)).toBeNull();
    expect(promisedDay(order({ status: "rescheduled" }), NOW)).toBeNull();
    expect(promisedDay(order({ paymentStatus: "pending", paidAt: null }), NOW)).toBeNull();
  });
});

describe("deliveryMethodLabel", () => {
  it("uses the new names only for orders priced by distance", () => {
    expect(deliveryMethodLabel("economy", "2026-12-30")).toBe("Day delivery");
    expect(deliveryMethodLabel("same_day", "2026-12-30")).toBe("Fast delivery");
    expect(deliveryMethodLabel("economy", null)).toBe("Standard delivery");
    expect(deliveryMethodLabel("same_day", null)).toBe("Same-day delivery");
    expect(deliveryMethodLabel("collect", null)).toBe("Customer collects");
  });
});

describe("visits", () => {
  it("groups a trip's packages, without one the shop cancelled", () => {
    const [a, b, c] = [pkg("a", { tripGroup: 1 }), pkg("b", { tripGroup: 1 }), pkg("c", { tripGroup: 1, status: "cancelled" })];
    expect(orderVisits([a, b, c])).toEqual([[a, b], [c]]);
  });

  it("follows the shop the rider is going to, then the door", () => {
    const at = (id: string, status: string) => pkg(id, { delivery: rider(status) });
    const next = at("b", "en_route_to_pickup");
    expect(visitLead([at("a", "accepted"), next])).toBe(next);
    expect(visitLead([at("a", "picked_up"), next, at("c", "accepted")])).toBe(next);
    const door = at("a", "arrived_at_customer");
    expect(visitLead([at("b", "picked_up"), door])).toBe(door);
    const nobodyHome = at("b", "customer_unavailable");
    expect(visitLead([door, nobodyHome])).toBe(nobodyHome);
    expect(visitLead([pkg("a")])).toBeNull();
    expect(visitLead([pkg("a", { status: "delivered", delivery: rider("delivered") })])).toBeNull();
  });

  it("tells the shopper what comes next", () => {
    expect(nextAfterPaying(order({ packages: [pkg("a", { tripGroup: 1 }), pkg("b", { tripGroup: 1 })] }))).toContain("in one visit");
    expect(nextAfterPaying(order({ packages: [pkg("a"), pkg("b")] }))).toContain("2 visits");
    expect(nextAfterPaying(order({ deliveryMethod: "collect", packages: [pkg("a")] }))).toContain("ready to collect");
  });
});

describe("packageCode", () => {
  it("is the code, a locked code, or nothing", () => {
    expect(packageCode(pkg("a", { handoverCode: "4719" }))).toEqual({ kind: "code", code: "4719" });
    expect(packageCode(pkg("a", { handoverCodeLocked: true }))).toEqual({ kind: "locked" });
    expect(packageCode(pkg("a"))).toBeNull();
  });

  it("gives way to the rider's own code", () => {
    expect(packageCode(pkg("a", { handoverCode: "4719", delivery: rider("picked_up", "1234") }))).toBeNull();
  });
});
