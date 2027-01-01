import { describe, expect, it } from "vitest";
import type { TrackRead } from "@/types/api";
import {
  TRACK_POLL_MS,
  TRACK_RETRY_MS,
  clockTime,
  describeTrack,
  metresText,
  minutesText,
  positionAgeMs,
  riderCanBeFollowed,
  toDeliveryTrack,
  toOrderTracks,
  trackPollInterval,
} from "./live-tracking";

const NOW = Date.parse("2026-12-24T14:23:00Z");

const wire = (over: Partial<TrackRead> = {}): TrackRead => ({
  package_id: "p1",
  delivery_id: "d1",
  status: "en_route_to_customer",
  step_label: "On the way",
  is_live: true,
  is_stale: false,
  rider: {
    first_name: "Kwame",
    vehicle_type: "motorbike",
    rating: 4.8,
    latitude: 5.57,
    longitude: -0.18,
    heading: 40,
    updated_at: "2026-12-24T14:22:58Z",
  },
  pickup: { name: "Dimar Beauty Hub", latitude: 5.556, longitude: -0.182 },
  dropoff: { latitude: 5.636, longitude: -0.162 },
  route: { coordinates: [[-0.18, 5.57], [-0.162, 5.636]], distance_m: 7_840, duration_s: 720, source: "road" },
  eta_minutes: 12,
  eta_at: "2026-12-24T14:35:00Z",
  timeline: [{ status: "accepted", label: "Rider accepted", at: "2026-12-24T14:01:00Z" }],
  ...over,
});

const view = (over: Partial<TrackRead> = {}, audience: "shopper" | "seller" = "shopper", now = NOW) => {
  const track = toDeliveryTrack(wire(over), "2026-12-24T14:23:00Z");
  return describeTrack({
    status: track?.status ?? "",
    audience,
    track,
    riderName: "Kwame",
    storeName: "Dimar Beauty Hub",
    fetchedAt: NOW,
    now,
  });
};

describe("toDeliveryTrack", () => {
  it("reads positions as longitude then latitude", () => {
    const track = toDeliveryTrack(wire());
    expect(track?.rider?.position).toEqual([-0.18, 5.57]);
    expect(track?.shop).toEqual([-0.182, 5.556]);
    expect(track?.home).toEqual([-0.162, 5.636]);
    expect(track?.route).toMatchObject({ distanceM: 7840, approximate: false });
  });

  it("treats a half-known position, an empty route and no delivery as nothing", () => {
    const track = toDeliveryTrack(wire({ dropoff: { latitude: 5.6, longitude: null }, route: { coordinates: [[-0.18, 5.57]] } }));
    expect(track?.home).toBeNull();
    expect(track?.route).toBeNull();
    expect(toDeliveryTrack(null)).toBeNull();
  });

  it("marks a straight line as approximate", () => {
    const route = { ...wire().route, source: "straight" };
    expect(toDeliveryTrack(wire({ route }))?.route?.approximate).toBe(true);
  });

  it("carries the API's clock to each package", () => {
    const tracks = toOrderTracks({ order_id: "o1", server_time: "2026-12-24T14:23:00Z", packages: [wire(), wire({ package_id: "p2" })] });
    expect(tracks.map((t) => [t.packageId, t.serverTime])).toEqual([
      ["p1", "2026-12-24T14:23:00Z"],
      ["p2", "2026-12-24T14:23:00Z"],
    ]);
    expect(toOrderTracks({ order_id: "o1" })).toEqual([]);
  });
});

describe("trackPollInterval", () => {
  it("asks every 5 seconds while any package is moving, and stops when all have ended", () => {
    expect(trackPollInterval(undefined)).toBe(TRACK_POLL_MS);
    expect(trackPollInterval(["delivered", "accepted"])).toBe(TRACK_POLL_MS);
    expect(trackPollInterval(["delivered", "returned"])).toBe(false);
  });

  it("asks less often after a failure or an empty answer, and gives up when refused", () => {
    expect(trackPollInterval([])).toBe(TRACK_RETRY_MS);
    expect(trackPollInterval(["accepted"], 0)).toBe(TRACK_RETRY_MS);
    expect(trackPollInterval(["accepted"], 503)).toBe(TRACK_RETRY_MS);
    expect(trackPollInterval(["accepted"], 429)).toBe(TRACK_RETRY_MS);
    expect(trackPollInterval(["accepted"], 404)).toBe(false);
    expect(trackPollInterval(undefined, 403)).toBe(false);
  });
});

describe("riderCanBeFollowed", () => {
  it("follows a rider for both sides, and a return only for the shop", () => {
    for (const status of ["accepted", "arrived_at_pickup", "picked_up", "arrived_at_customer", "customer_unavailable"]) {
      expect(riderCanBeFollowed(status, "shopper")).toBe(true);
      expect(riderCanBeFollowed(status, "seller")).toBe(true);
    }
    expect(riderCanBeFollowed("returning_to_vendor", "seller")).toBe(true);
    expect(riderCanBeFollowed("returning_to_vendor", "shopper")).toBe(false);
    for (const status of ["pending_assignment", "offered", "delivered", "returned", "cancelled", null, undefined]) {
      expect(riderCanBeFollowed(status, "seller")).toBe(false);
    }
  });
});

describe("times and distances", () => {
  it("writes them plainly", () => {
    expect(clockTime("2026-12-24T14:35:00Z")).toBe("14:35");
    expect(clockTime("not a date")).toBeNull();
    expect(minutesText(0.2)).toBe("1 min");
    expect(minutesText(65)).toBe("1 h 5 min");
    expect(minutesText(120)).toBe("2 h");
    expect(metresText(12)).toBe("50 m");
    expect(metresText(430)).toBe("450 m");
    expect(metresText(7840)).toBe("7.8 km");
    expect(metresText(12_400)).toBe("12 km");
  });
});

describe("positionAgeMs", () => {
  it("uses the API's clock, then counts on from there", () => {
    const track = toDeliveryTrack(wire(), "2026-12-24T14:23:00Z")!;
    const wrongClock = NOW + 3_600_000;
    expect(positionAgeMs(track, wrongClock, wrongClock)).toBe(2_000);
    expect(positionAgeMs(track, wrongClock, wrongClock + 60_000)).toBe(62_000);
  });

  it("doesn't let a wrong clock age a position the seller's answer calls fresh", () => {
    const track = toDeliveryTrack(wire())!;
    expect(positionAgeMs(track, NOW + 3_600_000, NOW + 3_600_000)).toBe(60_000);
  });
});

describe("describeTrack", () => {
  it("tells the shopper when their rider arrives", () => {
    expect(view()).toMatchObject({
      headline: "Your rider is on the way",
      detail: "Arrives about 14:35, 12 min away",
      distance: "7.8 km to go",
      note: null,
      showMap: true,
      stale: false,
      target: "home",
    });
  });

  it("says where the time is for when the rider is going to the shop", () => {
    expect(view({ status: "en_route_to_pickup" })).toMatchObject({ detail: "Reaches the shop about 14:35, 12 min away", target: "shop" });
    expect(view({ status: "en_route_to_pickup" }, "seller").detail).toBe("Arrives about 14:35, 12 min away");
    expect(view({}, "seller").detail).toBe("Reaches the customer about 14:35, 12 min away");
    expect(view({ status: "returning_to_vendor" }, "seller")).toMatchObject({
      headline: "Coming back to your shop",
      detail: "Back at your shop about 14:35, 12 min away",
      target: "shop",
      showMap: true,
    });
  });

  it("says when the rider is nearby, and when they have arrived", () => {
    const close = { ...wire().rider, latitude: 5.634, longitude: -0.162 };
    expect(view({ rider: close, eta_minutes: 0 })).toMatchObject({ headline: "Your rider is nearby", detail: "Arriving now" });
    expect(view({ rider: close, status: "arrived_at_customer" })).toMatchObject({ headline: "Your rider has arrived", detail: null, distance: null });
  });

  it("swaps the arrival time for when the rider was last seen once the position is old", () => {
    const old = { ...wire().rider, updated_at: "2026-12-24T14:20:00Z" };
    expect(view({ rider: old, is_stale: true })).toMatchObject({ stale: true, detail: "Last seen 3 min ago", distance: null, showMap: true });
  });

  it("notices by itself when answers stop coming", () => {
    expect(view({}, "shopper", NOW + 4 * 60_000)).toMatchObject({ stale: true, detail: "Last seen 4 min ago" });
  });

  it("explains a missing map pin instead of guessing a time", () => {
    const track = { dropoff: { latitude: null, longitude: null }, route: null, eta_minutes: null, eta_at: null };
    expect(view(track)).toMatchObject({ showMap: true, detail: null, suggestPin: true });
    expect(view(track, "seller").suggestPin).toBe(false);
    expect(view({ ...track, status: "accepted" }).suggestPin).toBe(true);
    expect(view({ ...track, status: "returning_to_vendor" }).suggestPin).toBe(false);
    expect(view({ ...track, status: "arrived_at_customer" }).suggestPin).toBe(false);
    expect(view(track).note).toMatch(/^Your address has no map pin/);
    expect(view(track, "seller").note).toMatch(/^The customer's address has no map pin/);
  });

  it("keeps a missing time quiet once the rider has arrived or can't reach anyone", () => {
    for (const status of ["arrived_at_pickup", "arrived_at_customer", "customer_unavailable"]) {
      expect(view({ status, route: null, eta_minutes: null, eta_at: null })).toMatchObject({ detail: null, distance: null, showMap: true });
    }
  });

  it("never calls a straight line a road", () => {
    expect(view({ route: { ...wire().route, source: "straight" } }).distance).toBe("7.8 km to go, measured in a straight line");
  });

  it("waits in words while there is no position yet", () => {
    const rider = { ...wire().rider, latitude: null, longitude: null, updated_at: null };
    expect(view({ is_live: false, rider, status: "accepted" })).toMatchObject({
      showMap: false,
      detail: null,
      note: "Waiting for Kwame's location. The map appears when it arrives.",
    });
  });

  it("says what to do when the shopper couldn't be reached", () => {
    expect(view({ status: "customer_unavailable" })).toMatchObject({ headline: "Your rider couldn't reach you", detail: null });
    expect(view({ status: "customer_unavailable" }).note).toMatch(/call Kwame or report a problem/);
  });

  it("drops the map as soon as the delivery ends", () => {
    expect(view({ status: "delivered" })).toMatchObject({ headline: "Delivered", showMap: false, detail: null, note: null });
  });

  it("uses the order's own estimate until tracking answers", () => {
    const words = describeTrack({
      status: "en_route_to_customer",
      audience: "shopper",
      track: null,
      riderName: "Kwame",
      storeName: "Dimar",
      etaMinutes: 9,
      fetchedAt: 0,
      now: NOW,
    });
    expect(words).toMatchObject({ headline: "Your rider is on the way", detail: "About 9 min away", showMap: false, note: null });
  });

  it("counts the stops before the shopper, and explains why there is no map yet", () => {
    const words = (stops_before: number) => view({ is_live: false, stops_before, rider: { first_name: "Kwame" } });
    expect(words(2)).toMatchObject({ detail: "2 stops before you", showMap: false });
    expect(words(1).detail).toBe("1 stop before you");
    expect(words(0).detail).toBe("You're the next stop");
    expect(words(2).note).toBe("The map appears once Kwame sets off to you.");
    expect(view({ is_live: false, stops_before: 2 }, "seller").detail).not.toBe("2 stops before you");
  });
});
