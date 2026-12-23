/** The fields payment preselection needs; `PaymentMethod` (checkout picker) satisfies it. */
export type PayableMethod = {
  id: string;
  kind: "wallet" | "momo" | "card";
  isDefault?: boolean;
};

export type PaymentContext = {
  /** What the shopper is about to pay. */
  total: number;
  /** Wallet balance; only meaningful once `walletReady`. */
  walletBalance: number;
  walletReady: boolean;
};

/**
 * Why a method cannot pay this total, or `null` when it can.
 *
 * Only the wallet can be short: Mobile Money and cards are completed on the
 * provider's hosted page, where the shopper's own funds are checked.
 */
export function paymentUnavailableReason(
  method: PayableMethod,
  { total, walletBalance, walletReady }: PaymentContext,
  format: (amount: number) => string,
): string | null {
  if (method.kind !== "wallet") return null;
  if (!walletReady) return "Checking your wallet balance…";
  if (walletBalance + 0.005 < total) {
    return `Your wallet has ${format(walletBalance)} — not enough for this ${format(total)} order. Top it up or pick another method.`;
  }
  return null;
}

/**
 * The method checkout preselects before the shopper chooses one.
 *
 * It used to be "the saved default, else the first option" — and with nothing
 * saved the first option is the ODOS Wallet. A first-time shopper's wallet is
 * empty, so every first purchase opened on a disabled "Pay from wallet" button
 * (INT-006). Now: the saved default if it can pay, else the first option that
 * can pay this total, else the first option.
 */
export function preselectPaymentMethod<T extends PayableMethod>(
  options: T[],
  context: PaymentContext,
): T | undefined {
  const canPay = (m: T) => paymentUnavailableReason(m, context, String) === null;
  return options.find((m) => m.isDefault && canPay(m)) ?? options.find(canPay) ?? options[0];
}
