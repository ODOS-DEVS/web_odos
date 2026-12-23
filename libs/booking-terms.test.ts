import { describe, expect, it } from "vitest";
import { cancellationRefundPreview, cancellationTermsText, cancelledPaymentNote } from "./booking-terms";

const terms = { freeHours: 24, feePercent: 50 };
const now = Date.parse("2026-12-23T10:00:00Z");

describe("cancellation terms (D23)", () => {
  it("explains the terms in one sentence", () => {
    expect(cancellationTermsText(terms)).toBe("Free cancellation until 1 day before the start. After that you get 50% back.");
    expect(cancellationTermsText({ freeHours: 6, feePercent: 100 }, "customers")).toBe(
      "Free cancellation until 6 hours before the start. After that customers get nothing back.",
    );
    expect(cancellationTermsText({ freeHours: null, feePercent: null })).toBeNull();
    expect(cancellationTermsText({ freeHours: 24, feePercent: 0 })).toBeNull();
  });

  it("previews a full refund outside the window and a partial one inside it", () => {
    const early = cancellationRefundPreview(terms, { amountPaid: 200, scheduledStartAt: "2026-12-25T10:00:00Z" }, now);
    expect(early).toEqual({ refund: 200, kept: 0, late: false });
    const late = cancellationRefundPreview(terms, { amountPaid: 200, scheduledStartAt: "2026-12-23T20:00:00Z" }, now);
    expect(late).toEqual({ refund: 100, kept: 100, late: true });
    expect(cancellationRefundPreview(terms, { amountPaid: 200, scheduledStartAt: null }, now).late).toBe(false);
  });

  it("says where a cancelled booking's money went", () => {
    expect(cancelledPaymentNote("partially_refunded", "customer")).toMatch(/cancellation fee/);
    expect(cancelledPaymentNote("refunded", "provider")).toBe("The customer was refunded in full.");
    expect(cancelledPaymentNote("paid", "customer")).toBeNull();
    expect(cancelledPaymentNote("non_refundable", "customer")).toBe("Cancelled — non-refundable under the terms you agreed to, so no money came back.");
  });

  it("previews nothing back when the terms keep everything (D25)", () => {
    const keepAll = { freeHours: 24, feePercent: 100 };
    expect(cancellationRefundPreview(keepAll, { amountPaid: 200, scheduledStartAt: "2026-12-23T20:00:00Z" }, now)).toEqual({
      refund: 0,
      kept: 200,
      late: true,
    });
  });
});

describe("isAlreadyCancelled (D22)", () => {
  it("recognises the API's repeat-cancel refusals only", async () => {
    const { isAlreadyCancelled } = await import("./booking-terms");
    expect(isAlreadyCancelled({ status: 400, message: "The booking is already in that state." })).toBe(true);
    expect(isAlreadyCancelled({ status: 400, message: "A cancelled booking cannot become cancelled." })).toBe(true);
    expect(isAlreadyCancelled({ status: 400, message: "A completed booking cannot become cancelled." })).toBe(false);
    expect(isAlreadyCancelled({ status: 500, message: "already in that state" })).toBe(false);
  });
});
