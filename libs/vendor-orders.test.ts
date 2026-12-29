import { describe, expect, it } from "vitest";
import type { VendorOrder } from "@/types/vendor";
import { asksWhenReady, vendorDeliveryText, vendorNextStep, vendorOrderTimeline, vendorStatusLabel } from "./vendor-orders";

type Step = Parameters<typeof vendorNextStep>[0];
const order = (over: Partial<Step> = {}): Step => ({ status: "ready", odosCollects: false, deliveryMethod: "economy", delivery: null, ...over });

describe("vendorNextStep", () => {
  it("lets a shop on its own send a packed order", () => {
    expect(vendorNextStep(order())?.status).toBe("out_for_delivery");
  });

  it("stops at packed when someone else moves the order on", () => {
    expect(vendorNextStep(order({ odosCollects: true }))).toBeNull();
    expect(vendorNextStep(order({ deliveryMethod: "collect" }))).toBeNull();
    expect(vendorNextStep(order({ delivery: { status: "accepted" } }))).toBeNull();
  });

  it("still takes those orders up to packed", () => {
    expect(vendorNextStep(order({ status: "processing", odosCollects: true }))?.status).toBe("ready");
  });
});

describe("asksWhenReady", () => {
  it("asks on accepting, and on packing only if no time was given", () => {
    expect(asksWhenReady({ status: "pending", readyBy: null })).toBe(true);
    expect(asksWhenReady({ status: "confirmed", readyBy: null })).toBe(true);
    expect(asksWhenReady({ status: "confirmed", readyBy: "2026-12-29T14:30:00Z" })).toBe(false);
    expect(asksWhenReady({ status: "processing", readyBy: null })).toBe(false);
  });
});

describe("an order the customer collects", () => {
  it("never goes out for delivery", () => {
    expect(vendorOrderTimeline(true)).not.toContain("out_for_delivery");
    expect(vendorStatusLabel("ready", true)).toBe("Ready to collect");
    expect(vendorStatusLabel("delivered", true)).toBe("Collected");
    expect(vendorStatusLabel("delivered")).toBe("Delivered");
  });
});

describe("vendorDeliveryText", () => {
  it("names the day while the order is open", () => {
    const now = Date.parse("2026-12-29T09:00:00Z");
    const sold: Pick<VendorOrder, "deliveryMethod" | "deliverOn" | "status"> = { deliveryMethod: "economy", deliverOn: "2026-12-30", status: "ready" };
    expect(vendorDeliveryText(sold, now)).toBe("Day delivery, tomorrow");
    expect(vendorDeliveryText({ ...sold, status: "delivered" }, now)).toBe("Day delivery");
    expect(vendorDeliveryText({ ...sold, deliveryMethod: "collect" }, now)).toBe("Customer collects");
  });
});
