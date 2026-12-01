/**
 * Mapbox, kept to what an address form actually needs.
 *
 * Deliberately no `mapbox-gl`: that library is a few hundred kilobytes of
 * WebGL on every page that imports it, and all this needs is "search for a
 * place, show where it is, let me nudge the pin". The Static Images API draws
 * the map as a single picture, and the maths below turns a click on that
 * picture back into a coordinate. Works without WebGL, on a slow phone, and
 * adds nothing to the bundle.
 *
 * The token is a public `pk.` one, URL-restricted to the ODOS domains at
 * Mapbox, so it is safe in the browser — restriction is what stops it being
 * lifted from the page source and billed to the account.
 */

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

/** Mapbox is optional: without a token every helper no-ops and the form falls back to manual entry. */
export const mapboxAvailable = () => TOKEN.length > 0;

/** Ghana. Used to bias search and to centre a map that has nothing else to go on. */
const GHANA_CENTER = { latitude: 5.6037, longitude: -0.187 };
const GHANA_BBOX = "-3.26,4.74,1.19,11.17";

export type PlaceResult = {
  id: string;
  /** What Mapbox calls the place, full form — shown so the user can judge the match. */
  name: string;
  latitude: number;
  longitude: number;
  /** Parsed out of Mapbox's context, to offer as form values. Never applied without consent. */
  area: string | null;
  city: string | null;
  region: string | null;
  street: string | null;
};

type MapboxFeature = {
  id: string;
  place_name: string;
  text?: string;
  center: [number, number];
  address?: string;
  context?: { id: string; text: string }[];
};

function toPlace(feature: MapboxFeature): PlaceResult {
  const context = feature.context ?? [];
  const find = (prefix: string) => context.find((entry) => entry.id.startsWith(prefix))?.text ?? null;

  return {
    id: feature.id,
    name: feature.place_name,
    longitude: feature.center[0],
    latitude: feature.center[1],
    // Mapbox's hierarchy for Ghana: neighborhood/locality -> place -> region.
    area: find("neighborhood") ?? find("locality"),
    city: find("place"),
    region: find("region"),
    street: feature.address ? `${feature.address} ${feature.text ?? ""}`.trim() : (feature.text ?? null),
  };
}

/**
 * Search for a place by what someone typed.
 *
 * Biased to Ghana rather than restricted to it: a bounding box keeps local
 * results first without refusing an address that genuinely sits outside it.
 */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceResult[]> {
  const trimmed = query.trim();
  if (!mapboxAvailable() || trimmed.length < 3) return [];

  const url =
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(trimmed)}.json` +
    `?access_token=${TOKEN}&country=gh&bbox=${GHANA_BBOX}&limit=6&language=en` +
    `&proximity=${GHANA_CENTER.longitude},${GHANA_CENTER.latitude}`;

  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("We couldn't search for that location.");
  const body = (await response.json()) as { features?: MapboxFeature[] };
  return (body.features ?? []).map(toPlace);
}

/** What is at this point? Used after the pin is nudged, to re-describe where it landed. */
export async function describePoint(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<PlaceResult | null> {
  if (!mapboxAvailable()) return null;
  const url =
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${longitude},${latitude}.json` +
    `?access_token=${TOKEN}&limit=1&language=en`;
  const response = await fetch(url, { signal });
  if (!response.ok) return null;
  const body = (await response.json()) as { features?: MapboxFeature[] };
  const first = body.features?.[0];
  return first ? toPlace(first) : null;
}

/** A map picture centred on a point, with a marker on it. */
export function staticMapUrl({
  latitude,
  longitude,
  width = 640,
  height = 320,
  zoom = 15,
}: {
  latitude: number;
  longitude: number;
  width?: number;
  height?: number;
  zoom?: number;
}) {
  // Capped at Mapbox's limit for this endpoint; @2x then covers retina.
  const w = Math.min(Math.round(width), 1280);
  const h = Math.min(Math.round(height), 1280);
  const marker = `pin-l+cf4310(${longitude.toFixed(6)},${latitude.toFixed(6)})`;
  return (
    `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/${marker}/` +
    `${longitude.toFixed(6)},${latitude.toFixed(6)},${zoom},0/${w}x${h}@2x` +
    `?access_token=${TOKEN}&attribution=false&logo=false`
  );
}

/* ---------- Turning a click on that picture back into a coordinate ---------- */

/**
 * Web Mercator, which is what the static map is drawn in. Latitude is not
 * linear in this projection — a pixel near the equator covers more ground
 * than one near the poles — so a naive `pixels * degrees-per-pixel` is
 * visibly wrong even over a city. These two do it properly.
 */
const TILE = 512;

const latitudeToY = (latitude: number, scale: number) => {
  const sin = Math.sin((latitude * Math.PI) / 180);
  return (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;
};

const yToLatitude = (y: number, scale: number) => {
  const n = Math.PI - (2 * Math.PI * y) / scale;
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
};

/**
 * Where did they click?
 *
 * `offsetX/offsetY` are pixels from the image's top-left, in CSS pixels, with
 * `displayWidth/Height` the size it is actually rendered at — not the
 * requested pixel size, since the image is responsive.
 */
export function pointFromClick({
  centerLatitude,
  centerLongitude,
  zoom,
  offsetX,
  offsetY,
  displayWidth,
  displayHeight,
}: {
  centerLatitude: number;
  centerLongitude: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
  displayWidth: number;
  displayHeight: number;
}): { latitude: number; longitude: number } {
  const scale = TILE * 2 ** zoom;

  const centerX = ((centerLongitude + 180) / 360) * scale;
  const centerY = latitudeToY(centerLatitude, scale);

  const x = centerX + (offsetX - displayWidth / 2);
  const y = centerY + (offsetY - displayHeight / 2);

  return {
    longitude: (x / scale) * 360 - 180,
    latitude: yToLatitude(y, scale),
  };
}
