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

describe("Agent 4 kinds and route types (INT-001, INT-004)", () => {
  it("routes shopper order progress to the order, with the order icon", () => {
    const n = note({ kind: "order_status_update", routeType: "order", routeTargetId: "ord-9" });
    expect(notificationHref(n)).toBe("/orders/ord-9");
    expect(notificationTone(n)).toBe("order");
  });

  it("sends quotation notices to each side's quote list", () => {
    expect(notificationHref(note({ kind: "service_quotation_offer", routeType: "quotation", routeTargetId: "q1" }))).toBe(
      "/account?tab=quotes",
    );
    const provider = note({ kind: "service_quotation_requested", routeType: "provider_quotation", routeTargetId: "q1" });
    expect(notificationHref(provider)).toBe("/seller/bookings?queue=quotes");
    expect(notificationTone(provider)).toBe("promo");
  });
});

describe("shopper alerts", () => {
  it("opens the product for a price drop", () => {
    const n = note({ kind: "price_drop", routeType: "product", routeTargetId: "vendor-product-abc" });
    expect(notificationHref(n)).toBe("/products/vendor-product-abc");
    expect(notificationTone(n)).toBe("promo");
  });

  it("opens the saved search row for a new-results digest", () => {
    const n = note({ kind: "saved_search_results", routeType: "saved_search", routeTargetId: "1234" });
    expect(notificationHref(n)).toBe("/account/saved-searches#saved-search-1234");
  });
});
