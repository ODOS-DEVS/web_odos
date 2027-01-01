import type { OrderCreate, OrderItemCreate } from "@/types/api";
import type { CartLine } from "@/types/cart";
import type { Store } from "@/types/catalog";
import type { DeliveryQuote } from "@/types/delivery";
import { streetToSend, tidyLandmark, type PlaceParts } from "./address-words";
import { lineUnitPrice } from "./cart";
import type { Point } from "./geo";
import { matchGhanaRegion } from "./ghana-locations";

/** Ghana's 16 administrative regions, as the API's `address_region` expects free text. */
// Single source of truth, shared with the mobile app. Re-exported here so the existing
// `@/libs/checkout` imports keep working.
export { GHANA_REGIONS } from "./ghana-locations";

/**
 * Cart lines as the order endpoint wants them.
 *
 * `unit_price` is the privately agreed price where the shopper has one. The
 * server does not take our word for it — it resolves the agreement from the
 * session and recomputes every line — but it *does* compare the totals it
 * computed against the ones we sent, and rejects the order if they differ.
 * Sending list prices for a negotiated line therefore failed checkout
 * outright with "The order totals didn't match the selected items", which is
 * why an agreed price could be struck but never spent.
 */
export const toOrderItems = (lines: CartLine[]): OrderItemCreate[] =>
  lines.map((l) => ({
    product_id: l.productId,
    title: l.name,
    image_url: l.imageUrl,
    quantity: l.quantity,
    unit_price: lineUnitPrice(l),
    selected_size: l.size,
    selected_color: l.color,
  }));

export type CheckoutAddress = Omit<PlaceParts, "city"> & { street: string; city: string; region: string };

/**
 * How the order travels and where to, exactly as it was quoted. An order the shopper collects has
 * no address of theirs, and the API requires one, so it carries the shop's.
 */
export function toOrderDelivery(
  quote: DeliveryQuote,
  address: CheckoutAddress,
  pin: Point | null,
  shop: Pick<Store, "address" | "city" | "region"> | undefined,
): Pick<
  OrderCreate,
  | "shipping_amount"
  | "delivery_method"
  | "delivery_pricing"
  | "address_street"
  | "address_city"
  | "address_region"
  | "address_landmark"
  | "address_house_number"
  | "address_area"
  | "address_gps_code"
  | "address_latitude"
  | "address_longitude"
> {
  const collecting = quote.selected === "collect";
  const region = (collecting && matchGhanaRegion(shop?.region ?? "")) || address.region || "Greater Accra";
  return {
    shipping_amount: quote.shippingAmount,
    delivery_method: quote.selected,
    delivery_pricing: "distance",
    address_street: collecting ? shop?.address?.trim() || "Collect from the shop" : streetToSend(address),
    address_city: collecting ? shop?.city?.trim() || region : address.city.trim(),
    address_region: region,
    ...(collecting
      ? null
      : {
          address_landmark: tidyLandmark(address.landmark ?? "") || null,
          address_house_number: address.houseNumber?.trim() || null,
          address_area: address.area?.trim() || null,
          address_gps_code: address.gpsCode?.trim() || null,
        }),
    address_latitude: collecting ? null : (pin?.latitude ?? null),
    address_longitude: collecting ? null : (pin?.longitude ?? null),
  };
}
