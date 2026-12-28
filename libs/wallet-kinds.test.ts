import { describe, expect, it } from "vitest";
import { walletKindTag } from "./wallet-kinds";

describe("walletKindTag", () => {
  it("explains corrections and cancellation fees only", () => {
    expect(walletKindTag("duplicate_earning_reversal")).toMatch(/^Correction/);
    expect(walletKindTag("debit_duplicate_refund_reversal")).toMatch(/^Correction/);
    expect(walletKindTag("booking_cancellation_fee")).toMatch(/^Cancellation fee/);
    expect(walletKindTag("topup")).toBeNull();
    expect(walletKindTag(undefined)).toBeNull();
  });
});
