/** Longitude first, the order GeoJSON and the map library use. */
export type LngLat = [longitude: number, latitude: number];

export type TrackedRider = {
  firstName: string | null;
  vehicleType: string | null;
  rating: number | null;
  /** Only sent while the delivery is active. */
  position: LngLat | null;
  heading: number | null;
  updatedAt: string | null;
};

export type TrackedRoute = {
  points: LngLat[];
  distanceM: number;
  /** A straight line, sent when no road route could be worked out. */
  approximate: boolean;
};

export type TrackedEvent = { status: string; label: string; at: string };

/** One package's live delivery, as `GET …/tracking` describes it. */
export type DeliveryTrack = {
  packageId: string | null;
  deliveryId: string | null;
  status: string;
  stepLabel: string | null;
  isLive: boolean;
  isStale: boolean;
  rider: TrackedRider | null;
  shop: LngLat | null;
  shopName: string | null;
  home: LngLat | null;
  /** From the rider to where they're heading now: the shop, or the customer. */
  route: TrackedRoute | null;
  /** On a round with several stops: doors before this one. The rider's position is hidden until then. */
  stopsBefore: number | null;
  etaMinutes: number | null;
  etaAt: string | null;
  timeline: TrackedEvent[];
  /** The API's clock when it answered; the seller's endpoint doesn't send one. */
  serverTime: string | null;
};
