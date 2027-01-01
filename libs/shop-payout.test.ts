import { describe, expect, it } from "vitest";
import { shopReceives } from "./shop-payout";

const order = { netAmount: 90, deliveryFee: 15, shopDeliveryShare: 0, odosCollects: false, delivery: null };

describe("shopReceives", () => {
  it("adds the fee when the shop delivers it itself", () => {
    expect(shopReceives({ ...order, delivery: { fleet: "vendor", status: "delivered" } })).toBe(105);
  });
  it("leaves the fee out when an ODOS rider carries it", () => {
    expect(shopReceives({ ...order, delivery: { fleet: "odos", status: "delivered" } })).toBe(90);
  });
  it("leaves the fee out when ODOS collects from every shop, before there is a rider", () => {
    expect(shopReceives({ ...order, odosCollects: true })).toBe(90);
  });
  it("gives the fee back to the shop when the ODOS job was called off or the package came back", () => {
    for (const status of ["cancelled", "returned"]) {
      expect(shopReceives({ ...order, delivery: { fleet: "odos", status } })).toBe(105);
    }
  });
  it("takes off the delivery the shop offered, and never more than the sale", () => {
    expect(shopReceives({ ...order, deliveryFee: 0, shopDeliveryShare: 20, delivery: { fleet: "odos", status: "delivered" } })).toBe(70);
    expect(shopReceives({ ...order, deliveryFee: 0, shopDeliveryShare: 200, delivery: { fleet: "odos", status: "delivered" } })).toBe(0);
  });
  it("says nothing until the sale's earnings are known", () => {
    expect(shopReceives({ ...order, netAmount: null })).toBeNull();
  });
});
