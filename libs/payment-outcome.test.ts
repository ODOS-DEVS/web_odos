import { describe, expect, it } from "vitest";
import { isExpiredPayment, isLatePaymentOnClosedOrder } from "./payment-outcome";

describe("isLatePaymentOnClosedOrder", () => {
  it("is true for a paid order that was already cancelled or expired", () => {
    expect(isLatePaymentOnClosedOrder(true, { lifecycle: "cancelled" })).toBe(true);
    expect(isLatePaymentOnClosedOrder(true, { lifecycle: "expired" })).toBe(true);
  });

  it("is false for a normal paid order and for unpaid ones", () => {
    expect(isLatePaymentOnClosedOrder(true, { lifecycle: "processing" })).toBe(false);
    expect(isLatePaymentOnClosedOrder(false, { lifecycle: "cancelled" })).toBe(false);
    expect(isLatePaymentOnClosedOrder(true, undefined)).toBe(false);
  });
});

describe("isExpiredPayment (D13)", () => {
  it("recognises the expired transaction status, and only that", () => {
    expect(isExpiredPayment("expired")).toBe(true);
    expect(isExpiredPayment(" Expired ")).toBe(true);
    expect(isExpiredPayment("failed")).toBe(false);
    expect(isExpiredPayment(null)).toBe(false);
  });
});
