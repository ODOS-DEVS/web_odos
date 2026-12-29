import type { VendorOrder } from "@/types/vendor";

type Payable = Pick<VendorOrder, "netAmount" | "deliveryFee" | "shopDeliveryShare" | "odosCollects"> & {
  delivery: Pick<NonNullable<VendorOrder["delivery"]>, "fleet" | "status"> | null;
};

/**
 * Whether an ODOS rider earns the delivery. Not when that job was called off or the package came
 * back: whoever sends it next earns the trip, as the server pays it.
 */
export function odosRiderEarnsIt(order: { odosCollects: boolean; delivery: { fleet: string; status: string } | null }) {
  const { delivery, odosCollects } = order;
  if (odosCollects) return true;
  return delivery?.fleet === "odos" && delivery.status !== "cancelled" && delivery.status !== "returned";
}

/**
 * What delivery does to this shop's payout: its own rider earns it the fee, and an ODOS rider costs it
 * whatever part of the fee it chose not to charge. Never more than the sale earned, as the server does.
 */
export function deliveryOnPayout(order: Payable) {
  if (!odosRiderEarnsIt(order)) return order.deliveryFee;
  return order.shopDeliveryShare ? -Math.min(order.shopDeliveryShare, order.netAmount ?? 0) : 0;
}

/** What lands in the shop's wallet for an order, or null before it is known. */
export function shopReceives(order: Payable) {
  return order.netAmount === null ? null : order.netAmount + deliveryOnPayout(order);
}
