import { describe, expect, it } from "vitest";
import type { Order, OrderDelivery, OrderPackage } from "@/types/order";
import { cancellability, orderStateCopy } from "./order-state";
import { mayReschedule, packageMayArrive, partIsSent, rollupStatus } from "./orders";

const pkg = (status: string | null, over: Partial<OrderPackage> = {}) => ({
  status: "out_for_delivery" as const,
  dispatchedAt: "2026-12-24T14:00:00Z",
  deliveredAt: null,
  delivery: status ? ({ status } as OrderDelivery) : null,
  ...over,
});

describe("packageMayArrive", () => {
  it("is true from dispatch until it is handed over", () => {
    expect(packageMayArrive(pkg(null))).toBe(true);
    expect(packageMayArrive(pkg("en_route_to_customer"))).toBe(true);
    expect(packageMayArrive(pkg("customer_unavailable"))).toBe(true);
    expect(packageMayArrive(pkg(null, { dispatchedAt: null }))).toBe(false);
    expect(packageMayArrive(pkg("delivered", { deliveredAt: "2026-12-24T15:00:00Z" }))).toBe(false);
  });

  it("is false once the package is going back, or is back, at the shop", () => {
    expect(packageMayArrive(pkg("return_required"))).toBe(false);
    expect(packageMayArrive(pkg("returning_to_vendor"))).toBe(false);
    expect(packageMayArrive(pkg("returned", { status: "rescheduled" }))).toBe(false);
  });

  it("is true again when the shop sends a returned package out itself", () => {
    expect(packageMayArrive(pkg("returned"))).toBe(true);
  });
});

describe("rollupStatus with a rescheduled package", () => {
  it("shows ahead of one on its way, but behind one still being packed", () => {
    expect(rollupStatus([{ status: "out_for_delivery" }, { status: "rescheduled" }])).toBe("rescheduled");
    expect(rollupStatus([{ status: "preparing" }, { status: "rescheduled" }])).toBe("preparing");
  });
});

describe("cancelling an order that left the shop", () => {
  const order = (...packages: ReturnType<typeof pkg>[]) =>
    ({
      vendorStage: "out_for_delivery",
      lifecycle: "processing",
      paymentStatus: "paid",
      cancellationStatus: "none",
      status: rollupStatus(packages),
      packages,
    }) as unknown as Order;
  const back = pkg("returned", { status: "rescheduled" });

  it("opens again once every package is back at the shop, with nobody to ask", () => {
    expect(cancellability(order(back))).toMatchObject({ can: true, requiresReview: false });
    expect(cancellability(order(back, back)).can).toBe(true);
  });

  it("stays shut while anything is still out, or has gone out again", () => {
    expect(cancellability(order(pkg("en_route_to_customer"))).can).toBe(false);
    expect(cancellability(order(pkg("returning_to_vendor"))).can).toBe(false);
    expect(cancellability(order(back, pkg("en_route_to_customer"))).can).toBe(false);
    expect(cancellability(order(pkg("returned"))).can).toBe(false);
  });
});

describe("a cancelled order whose delivery fee was kept", () => {
  const cancelled = (...refunds: string[]) =>
    orderStateCopy({
      lifecycle: "cancelled",
      cancellationStatus: "completed",
      refundStatus: "partially_refunded",
      refunds: refunds.map((status) => ({ status })),
    } as unknown as Order).label;

  it("reads refunded once every refund is paid, and not before", () => {
    expect(cancelled("successful")).toBe("Cancelled and refunded");
    expect(cancelled("successful", "pending")).toBe("Cancelled · refund on the way");
  });
});

describe("mayReschedule", () => {
  it("is refused while an ODOS rider holds a package, going out or coming back", () => {
    expect(mayReschedule([pkg("en_route_to_customer")])).toBe(false);
    expect(mayReschedule([pkg("returning_to_vendor")])).toBe(false);
    expect(mayReschedule([pkg(null), pkg("en_route_to_customer")])).toBe(false);
  });
  it("is offered when the shop delivers it, and only once it is out", () => {
    expect(mayReschedule([pkg(null)])).toBe(true);
    expect(mayReschedule([pkg("returned")])).toBe(true);
    expect(mayReschedule([pkg(null, { status: "preparing" })])).toBe(false);
  });
});

describe("partIsSent", () => {
  const waiting = pkg(null, { status: "preparing", dispatchedAt: null });
  it("is true when one of several packages has left", () => {
    expect(partIsSent([pkg("en_route_to_customer"), waiting])).toBe(true);
  });
  it("ignores a lone package, cancelled ones and one back at its shop", () => {
    expect(partIsSent([pkg("en_route_to_customer")])).toBe(false);
    expect(partIsSent([pkg(null), { ...waiting, status: "cancelled" }])).toBe(false);
    expect(partIsSent([pkg("returned", { status: "rescheduled" }), waiting])).toBe(false);
  });
});
