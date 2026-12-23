import { describe, expect, it } from "vitest";
import type { AppNotification } from "@/types/notification";
import { notificationHref, notificationTone } from "./notification-routes";

const note = (over: Partial<AppNotification>) => ({ kind: "", routeType: null, routeTargetId: null, ...over }) as AppNotification;

describe("order_seller_paused (BIZ-020)", () => {
  // Sent to a shopper whose open order includes a package from a vendor ODOS just suspended.
  const paused = note({ kind: "order_seller_paused", routeType: "order", routeTargetId: "ord-1" });

  it("opens the order, where the shopper can cancel for a full refund", () => {
    expect(notificationHref(paused)).toBe("/orders/ord-1");
    expect(notificationHref({ ...paused, routeType: null } as AppNotification)).toBe("/orders/ord-1");
  });

  it("is shown as an order notice, not a generic account bell", () => {
    expect(notificationTone(paused)).toBe("order");
  });
});
