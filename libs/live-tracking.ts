/**
 * What a live delivery says and shows, for the shopper and the seller. Pure, so the wording and
 * the rules for the map and polling are tested without rendering.
 */

import { distanceMetres, isLngLat } from "./map-motion";
import {
  deliveryIsActive,
  deliveryStep,
  riderIsComingToShop,
  riderIsComingToShopper,
  type DeliveryAudience,
} from "./delivery-status";
import type { OrderTrackingRead, TrackRead, TrackRouteRead } from "@/types/api";
import type { DeliveryTrack, LngLat, TrackedRoute } from "@/types/tracking";

/* ---------- Wire to model ---------- */

const text = (value: string | null | undefined) => value?.trim() || null;
const finite = (value: number | null | undefined) => (typeof value === "number" && Number.isFinite(value) ? value : null);

function toPosition(place: { latitude?: number | null; longitude?: number | null } | null | undefined): LngLat | null {
  const point = [place?.longitude, place?.latitude];
  return isLngLat(point) ? point : null;
}

function toRoute(route: TrackRouteRead | null | undefined): TrackedRoute | null {
  const points = (route?.coordinates ?? []).filter(isLngLat);
  if (!route || points.length < 2) return null;
  return { points, distanceM: finite(route.distance_m) ?? 0, approximate: route.source !== "road" };
}

export function toDeliveryTrack(t: TrackRead | null | undefined, serverTime: string | null = null): DeliveryTrack | null {
  if (!t?.status) return null;
  return {
    packageId: t.package_id,
    deliveryId: t.delivery_id ?? null,
    status: t.status,
    stepLabel: text(t.step_label),
    isLive: Boolean(t.is_live),
    isStale: Boolean(t.is_stale),
    rider: t.rider
      ? {
          firstName: text(t.rider.first_name),
          vehicleType: text(t.rider.vehicle_type),
          rating: finite(t.rider.rating),
          position: toPosition(t.rider),
          heading: finite(t.rider.heading),
          updatedAt: t.rider.updated_at ?? null,
        }
      : null,
    shop: toPosition(t.pickup),
    shopName: text(t.pickup?.name),
    home: toPosition(t.dropoff),
    route: toRoute(t.route),
    stopsBefore: finite(t.stops_before),
    etaMinutes: finite(t.eta_minutes),
    etaAt: t.eta_at ?? null,
    timeline: (t.timeline ?? [])
      .filter((event) => event.at && event.label)
      .map(({ status, label, at }) => ({ status, label, at })),
    serverTime,
  };
}

export function toOrderTracks(tracking: OrderTrackingRead): DeliveryTrack[] {
  return (tracking.packages ?? []).flatMap((track) => toDeliveryTrack(track, tracking.server_time ?? null) ?? []);
}

/* ---------- Polling ---------- */

export const TRACK_POLL_MS = 5_000;
export const TRACK_RETRY_MS = 15_000;

/**
 * How long to wait before asking again, or false to stop. A refusal (4xx) is final: the order
 * page's own slower refresh still carries the step. Other failures, and an answer with no delivery
 * in it yet, are asked again less often.
 */
export function trackPollInterval(
  statuses: readonly string[] | undefined,
  errorStatus: number | null = null,
): number | false {
  if (errorStatus !== null) {
    const refused = errorStatus >= 400 && errorStatus < 500 && errorStatus !== 408 && errorStatus !== 429;
    return refused ? false : TRACK_RETRY_MS;
  }
  if (!statuses) return TRACK_POLL_MS;
  if (statuses.length === 0) return TRACK_RETRY_MS;
  return statuses.some(deliveryIsActive) ? TRACK_POLL_MS : false;
}

/* ---------- When there is something to follow ---------- */

const RETURNING = ["return_required", "returning_to_vendor"];

export const riderIsReturning = (status: string) => RETURNING.includes(status);

/**
 * Whether this delivery leads the page for this audience. A shopper's package going back to the
 * shop is moving away from them, so only the seller follows a return.
 */
export function riderCanBeFollowed(status: string | null | undefined, audience: DeliveryAudience): boolean {
  if (!status) return false;
  if (riderIsComingToShop(status) || riderIsComingToShopper(status) || status === "customer_unavailable") return true;
  return audience === "seller" && riderIsReturning(status);
}

/* ---------- Wording ---------- */

export const STALE_AFTER_MS = 2 * 60_000;
export const NEARBY_METRES = 400;

// Ghana is on UTC all year, and the rest of the site formats in UTC.
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

export function clockTime(iso: string | null): string | null {
  const at = iso ? new Date(iso) : null;
  return at && !Number.isNaN(at.getTime()) ? clock.format(at) : null;
}

export function minutesText(minutes: number): string {
  const whole = Math.max(1, Math.round(minutes));
  if (whole < 60) return `${whole} min`;
  const rest = whole % 60;
  return rest ? `${Math.floor(whole / 60)} h ${rest} min` : `${Math.floor(whole / 60)} h`;
}

export function metresText(metres: number): string {
  if (metres < 1000) return `${Math.max(50, Math.round(metres / 50) * 50)} m`;
  return `${(metres / 1000).toFixed(metres < 10_000 ? 1 : 0)} km`;
}

/**
 * How old the rider's position is. The first part comes from the API's clock where it sent one,
 * so a wrong clock on the viewer's phone can't make a fresh position look old; the time since that
 * answer is added so the age keeps growing when the connection drops.
 */
export function positionAgeMs(track: DeliveryTrack, fetchedAt: number, now: number): number | null {
  const seen = Date.parse(track.rider?.updatedAt ?? "");
  if (Number.isNaN(seen)) return null;
  const answered = Date.parse(track.serverTime ?? "");
  let age = Math.max(0, (Number.isNaN(answered) ? fetchedAt : answered) - seen);
  // Without the API's clock, its own verdict bounds the age, leaving a fresh position room to grow old.
  if (Number.isNaN(answered)) age = track.isStale ? Math.max(age, STALE_AFTER_MS) : Math.min(age, STALE_AFTER_MS / 2);
  return age + Math.max(0, now - fetchedAt);
}

export type LiveView = {
  status: string;
  headline: string;
  /** The arrival time, or when the rider was last seen. */
  detail: string | null;
  distance: string | null;
  /** Something the reader needs to know or do. */
  note: string | null;
  /** The shopper's own address has no pin, which they can still add. */
  suggestPin: boolean;
  showMap: boolean;
  stale: boolean;
  /** Which pin the rider is heading to. */
  target: "shop" | "home";
};

function arrivalText(status: string, audience: DeliveryAudience, etaAt: string | null, minutes: number | null) {
  if (minutes === null) return null;
  if (minutes < 1) return "Arriving now";
  const at = clockTime(etaAt);
  const away = `${minutesText(minutes)} away`;
  if (!at) return `About ${away}`;
  const seller = audience === "seller";
  if (riderIsReturning(status)) return `Back at your shop about ${at}, ${away}`;
  if (riderIsComingToShop(status)) return `${seller ? "Arrives" : "Reaches the shop"} about ${at}, ${away}`;
  return `${seller ? "Reaches the customer" : "Arrives"} about ${at}, ${away}`;
}

const MOVING = ["accepted", "en_route_to_pickup", "picked_up", "en_route_to_customer", "returning_to_vendor"];

/** Where this door is on the rider's round. */
export function stopsText(stops: number): string {
  if (stops <= 0) return "You're the next stop";
  return `${stops} ${stops === 1 ? "stop" : "stops"} before you`;
}

export function describeTrack({
  status,
  audience,
  track,
  riderName,
  storeName,
  etaMinutes = null,
  fetchedAt,
  now,
}: {
  status: string;
  audience: DeliveryAudience;
  /** Null until the first answer, or when tracking isn't available. */
  track: DeliveryTrack | null;
  riderName: string | null;
  storeName: string;
  /** The order's own estimate, used until tracking answers. */
  etaMinutes?: number | null;
  fetchedAt: number;
  now: number;
}): LiveView {
  const seller = audience === "seller";
  const rider = riderName ?? "the rider";
  const target = riderIsComingToShop(status) || riderIsReturning(status) ? "shop" : "home";
  const position = track?.rider?.position ?? null;
  const showMap = Boolean(track?.isLive && position && riderCanBeFollowed(status, audience));
  const age = track && position ? positionAgeMs(track, fetchedAt, now) : null;
  const stale = showMap && (Boolean(track?.isStale) || (age !== null && age > STALE_AFTER_MS));
  const moving = MOVING.includes(status);
  const targetPin = target === "shop" ? track?.shop : track?.home;

  let headline = deliveryStep(status, audience, track?.stepLabel);
  if (moving && showMap && !stale && position && targetPin && distanceMetres(position, targetPin) <= NEARBY_METRES) {
    if (!seller && target === "home") headline = "Your rider is nearby";
    if (seller && status !== "returning_to_vendor") {
      headline = target === "shop" ? "Rider is almost at your shop" : "Rider is close to the customer";
    }
  }

  // The seller only needs to know it left; the count is about the shopper's door.
  const stops = seller || !track || !riderCanBeFollowed(status, audience) ? null : track.stopsBefore;

  let detail: string | null = null;
  if (stale) detail = age === null ? "Position out of date" : `Last seen ${minutesText(age / 60_000)} ago`;
  else if (stops !== null) detail = stopsText(stops);
  else if (moving && (position || !track)) detail = arrivalText(status, audience, track?.etaAt ?? null, track ? track.etaMinutes : etaMinutes);

  const route = track?.route;
  const distance =
    showMap && !stale && moving && route && route.distanceM > 0
      ? `${metresText(route.distanceM)} to go${route.approximate ? ", measured in a straight line" : ""}`
      : null;

  return {
    status,
    headline,
    detail,
    distance,
    note: noteFor(),
    suggestPin: !seller && moving && !riderIsReturning(status) && track !== null && !track.home,
    showMap,
    stale,
    target,
  };

  function noteFor(): string | null {
    if (status === "customer_unavailable") {
      return seller
        ? "The rider may try again. If they can't hand it over, the package comes back to you."
        : `If you have your package from ${storeName}, confirm it below. If you don't, call ${rider} or report a problem.`;
    }
    if (riderIsReturning(status) && !seller) {
      return "If you still want it, choose Reschedule to ask for another delivery.";
    }
    if (stale) return `${riderName ?? "The rider"}'s phone hasn't sent a new position. The map moves again when it does.`;
    if (!track || !moving) return null;
    if (track.stopsBefore !== null) {
      return seller ? null : `The map appears once ${rider} sets off to you.`;
    }
    if (!position) return `Waiting for ${riderName ? `${riderName}'s` : "the rider's"} location. The map appears when it arrives.`;
    if (!targetPin) {
      if (target === "shop") {
        return seller
          ? "Your shop has no map pin, so we can't work out an arrival time."
          : "The shop has no map pin, so we can't work out a time yet.";
      }
      return seller
        ? "The customer's address has no map pin, so we can't work out an arrival time."
        : `Your address has no map pin, so we can't work out an arrival time. ${riderName ?? "The rider"} has your written address and may call for directions. Add your location and it goes on their map.`;
    }
    return null;
  }
}
