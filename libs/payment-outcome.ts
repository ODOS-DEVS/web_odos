/**
 * A successful payment that arrived after its order was closed.
 *
 * Since BIZ-003 the API keeps such an order `cancelled`/`expired`, marks it
 * paid and opens a full refund (`refund_status: pending`). The result page
 * used to see "paid" and say "Thank you, your order is in" for an order that
 * will never ship.
 */
export function isLatePaymentOnClosedOrder(paid: boolean, order: { lifecycle: string } | null | undefined): boolean {
  if (!paid || !order) return false;
  return /^(cancelled|canceled|expired)$/i.test(order.lifecycle.trim());
}
