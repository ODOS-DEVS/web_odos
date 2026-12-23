import { describe, expect, it } from "vitest";
import { isLatePaymentOnClosedOrder } from "./payment-outcome";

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
