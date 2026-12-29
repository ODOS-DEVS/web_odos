import type { Store } from "@/types/catalog";

/** Google Maps directions to a shop: to its pin, or else its written address. */
export function directionsUrl(shop: Pick<Store, "latitude" | "longitude" | "address" | "city" | "region">): string {
  const destination =
    shop.latitude !== null && shop.longitude !== null
      ? `${shop.latitude},${shop.longitude}`
      : [shop.address, shop.city, shop.region, "Ghana"].filter(Boolean).join(", ");
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}
