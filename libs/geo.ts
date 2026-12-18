/** A point on the map. Both fields are required — a half-known position is no position. */
export type Point = { latitude: number; longitude: number };

const EARTH_RADIUS_KM = 6371;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * Great-circle distance in kilometres.
 *
 * Haversine rather than a projected approximation: ODOS's stores are spread
 * from Accra to Ashanti, and a flat-earth shortcut that is fine across a city
 * is visibly wrong across a country. It is still a straight line — the
 * distance a rider actually travels is longer, which is why nothing here is
 * presented as a delivery distance or an ETA.
 */
export function distanceKm(from: Point, to: Point): number {
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);

  const a =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

/**
 * Distance as a shopper would say it.
 *
 * Rounded coarsely on purpose. "4.37 km" implies a precision neither the
 * store's pin nor the browser's fix has, and a straight line is not the road
 * anyway — so the number is deliberately approximate, and reads as a guide
 * rather than a measurement.
 */
export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round(km * 1000 / 50) * 50)} m away`;
  if (km < 10) return `${km.toFixed(1)} km away`;
  return `${Math.round(km)} km away`;
}

/**
 * True when both coordinates are present and finite.
 *
 * Generic so the guard *adds* to what it narrows: `stores.filter(isPoint)`
 * returns stores that are known to have a position, not bare points that have
 * forgotten they were stores.
 */
export function isPoint<T extends { latitude: number | null; longitude: number | null }>(
  value: T,
): value is T & Point {
  return (
    typeof value.latitude === "number" &&
    typeof value.longitude === "number" &&
    Number.isFinite(value.latitude) &&
    Number.isFinite(value.longitude)
  );
}
