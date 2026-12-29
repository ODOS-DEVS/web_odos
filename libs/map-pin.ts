/** The pin a shopper puts on their delivery address, so a rider is guided to the door. */

import type { GhanaRegion } from "./ghana-locations";
import { TOWN_CENTRES } from "./ghana-towns";
import { isOrderPaid } from "./order-state";
import type { Order } from "@/types/order";
import type { LngLat } from "@/types/tracking";

export type MapPin = {
  latitude: number;
  longitude: number;
  /** How sure the phone was, in metres. Gone once the pin is placed by hand. */
  accuracy?: number;
};

/** The API refuses a pin outside these edges too. */
const GHANA = { south: 4.6, north: 11.3, west: -3.4, east: 1.4 };

export const isInGhana = ({ latitude, longitude }: MapPin) =>
  latitude >= GHANA.south && latitude <= GHANA.north && longitude >= GHANA.west && longitude <= GHANA.east;

/** Each region's capital: where the map opens for a town we can't place. */
const REGION_CAPITALS: Record<GhanaRegion, LngLat> = {
  Ahafo: [-2.52, 6.8],
  Ashanti: [-1.624, 6.69],
  Bono: [-2.327, 7.34],
  "Bono East": [-1.939, 7.59],
  Central: [-1.246, 5.106],
  Eastern: [-0.26, 6.09],
  "Greater Accra": [-0.187, 5.604],
  "North East": [-0.37, 10.527],
  Northern: [-0.839, 9.401],
  Oti: [0.18, 8.067],
  Savannah: [-1.818, 9.083],
  "Upper East": [-0.851, 10.786],
  "Upper West": [-2.502, 10.06],
  Volta: [0.471, 6.601],
  Western: [-1.757, 4.897],
  "Western North": [-2.485, 6.206],
};

/** Where the map opens before there is a pin: the chosen town, or else its region. */
export const mapStart = (region: string, city = ""): LngLat =>
  TOWN_CENTRES[city.trim().toLowerCase().replace(/ (municipal|district)$/, "")] ??
  REGION_CAPITALS[region as GhanaRegion] ?? REGION_CAPITALS["Greater Accra"];

/** A phone this unsure could be pointing at the next street. */
const VAGUE_METRES = 60;

export function pinAdvice(pin: MapPin): string {
  if (!pin.accuracy || pin.accuracy <= VAGUE_METRES) return "Not quite right? Drag the pin, or tap the map where your door is.";
  const about = pin.accuracy < 1000 ? `${Math.ceil(pin.accuracy / 50) * 50} m` : `${Math.round(pin.accuracy / 1000)} km`;
  return `Your device is only sure to within ${about}. Drag the pin to your door, or tap the map there.`;
}

/** Moves a pin by metres, for the arrow keys. */
export function movePin(pin: MapPin, east: number, north: number): MapPin {
  const latitude = pin.latitude + north / 111_320;
  return { latitude, longitude: pin.longitude + east / (111_320 * Math.cos((pin.latitude * Math.PI) / 180)) };
}

/** The order went out with only a written address, and a pin would still help. */
export const canAddPin = (order: Pick<Order, "hasMapPin" | "deliveryMethod" | "status" | "paymentStatus" | "paidAt">) =>
  !order.hasMapPin && order.deliveryMethod !== "collect" && order.status !== "delivered" && order.status !== "cancelled" && isOrderPaid(order);
