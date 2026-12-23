/**
 * Short tags for wallet entries that need explaining (D22, D23).
 *
 * The server writes each entry's title. These kinds are new and easy to
 * misread, so the history adds a plain tag under the title:
 * - `debit_duplicate_refund_reversal` (customer) and `duplicate_earning_reversal`
 *   (vendor) take back money that was paid twice by mistake (D22). They are
 *   negative and should read as a correction, not a charge.
 * - `booking_cancellation_fee` (vendor) is the share of a late-cancelled
 *   booking the provider keeps under their cancellation terms (D23).
 */
const TAGS: Record<string, string> = {
  debit_duplicate_refund_reversal: "Correction — a refund was paid twice, so the extra was taken back",
  duplicate_earning_reversal: "Correction — an earning was paid twice, so the extra was taken back",
  booking_cancellation_fee: "Cancellation fee — the customer cancelled inside your notice window",
};

export function walletKindTag(kind: string | null | undefined): string | null {
  return kind ? (TAGS[kind] ?? null) : null;
}
