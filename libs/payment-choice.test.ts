import { describe, expect, it } from "vitest";
import { paymentUnavailableReason, preselectPaymentMethod, type PayableMethod } from "./payment-choice";

const wallet: PayableMethod = { id: "wallet", kind: "wallet" };
const momo: PayableMethod = { id: "generic-momo", kind: "momo" };
const card: PayableMethod = { id: "generic-card", kind: "card" };
const savedMomo: PayableMethod = { id: "pm-1", kind: "momo", isDefault: true };
const ghs = (n: number) => `GH₵${n.toFixed(2)}`;

describe("preselectPaymentMethod", () => {
  it("skips an empty wallet for a first-time shopper and preselects Mobile Money", () => {
    // INT-006: the option order is [wallet, momo, card] when nothing is saved.
    const picked = preselectPaymentMethod([wallet, momo, card], { total: 259, walletBalance: 0, walletReady: true });
    expect(picked).toBe(momo);
  });

  it("preselects the wallet when it covers the total", () => {
    const picked = preselectPaymentMethod([wallet, momo, card], { total: 259, walletBalance: 300, walletReady: true });
    expect(picked).toBe(wallet);
  });

  it("treats a balance equal to the total as enough", () => {
    const picked = preselectPaymentMethod([wallet, momo], { total: 259, walletBalance: 259, walletReady: true });
    expect(picked).toBe(wallet);
  });

  it("keeps the shopper's saved default", () => {
    const picked = preselectPaymentMethod([savedMomo, wallet, momo, card], { total: 50, walletBalance: 500, walletReady: true });
    expect(picked).toBe(savedMomo);
  });

  it("does not preselect the wallet before its balance is known", () => {
    const picked = preselectPaymentMethod([wallet, momo], { total: 10, walletBalance: 0, walletReady: false });
    expect(picked).toBe(momo);
  });

  it("falls back to the first option when nothing can pay", () => {
    expect(preselectPaymentMethod([wallet], { total: 10, walletBalance: 0, walletReady: true })).toBe(wallet);
    expect(preselectPaymentMethod([], { total: 10, walletBalance: 0, walletReady: true })).toBeUndefined();
  });
});

describe("paymentUnavailableReason", () => {
  it("explains a short wallet with its balance and the total", () => {
    expect(paymentUnavailableReason(wallet, { total: 259, walletBalance: 0, walletReady: true }, ghs)).toBe(
      "Your wallet has GH₵0.00 — not enough for this GH₵259.00 order. Top it up or pick another method.",
    );
  });

  it("never blocks Mobile Money or cards (funds are checked on the provider's page)", () => {
    expect(paymentUnavailableReason(momo, { total: 259, walletBalance: 0, walletReady: true }, ghs)).toBeNull();
    expect(paymentUnavailableReason(card, { total: 259, walletBalance: 0, walletReady: true }, ghs)).toBeNull();
  });
});
