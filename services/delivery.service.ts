import { DELIVERY_ENDPOINTS } from "@/libs/api-endpoint";
import type { DeliveryQuoteRead, DeliveryQuoteRequest } from "@/types/api";
import type { DeliveryQuote } from "@/types/delivery";
import { toDeliveryQuote } from "@/libs/delivery-quote";
import type { Point } from "@/libs/geo";
import CONFIG from "@/utils/config";
import { apiFetch } from "./http";

export type DeliveryQuoteInput = {
  subtotal: number;
  method?: DeliveryQuoteRequest["selected_method"];
  city?: string;
  region?: string;
  /** Where it goes. The price depends on the distance. */
  pin?: Point | null;
  items?: { productId: string; quantity: number; unitPrice: number }[];
};

/** Delivery features this deployment has switched on (D16). */
export type DeliveryFeatures = { courierDispatchEnabled: boolean };

export const deliveryService = {
  /**
   * `GET /delivery/features`. An API without the endpoint (or a failed read)
   * falls back to `CONFIG.COURIER_DISPATCH_ENABLED`, which stays off: showing
   * a courier button the API refuses with 409 is the worse mistake.
   */
  async features(): Promise<DeliveryFeatures> {
    try {
      const f = await apiFetch<{ courier_dispatch_enabled?: boolean }>(DELIVERY_ENDPOINTS.features, { auth: false });
      return { courierDispatchEnabled: f.courier_dispatch_enabled ?? CONFIG.COURIER_DISPATCH_ENABLED };
    } catch {
      return { courierDispatchEnabled: CONFIG.COURIER_DISPATCH_ENABLED };
    }
  },

  /** Public: the least a day delivery from this shop costs to here. Null when there is nothing to say. */
  async priceFrom(storeId: string, { latitude, longitude }: Point): Promise<number | null> {
    const read = await apiFetch<{ amount: number | null }>(DELIVERY_ENDPOINTS.priceFrom, {
      query: { store_id: storeId, latitude, longitude },
      auth: false,
    });
    return read.amount;
  },

  /** Public: prices each delivery speed and the per-vendor packages for a basket. */
  async quote(input: DeliveryQuoteInput): Promise<DeliveryQuote> {
    const body: DeliveryQuoteRequest = {
      subtotal: input.subtotal,
      selected_method: input.method ?? "economy",
      city: input.city,
      region: input.region,
      pricing: "distance",
      latitude: input.pin?.latitude ?? null,
      longitude: input.pin?.longitude ?? null,
      items: input.items?.map((i) => ({ product_id: i.productId, quantity: i.quantity, unit_price: i.unitPrice })),
    };
    return toDeliveryQuote(await apiFetch<DeliveryQuoteRead>(DELIVERY_ENDPOINTS.quote, { method: "POST", body, revalidate: false }));
  },
};
