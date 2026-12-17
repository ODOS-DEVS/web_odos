"use client";

import { useCallback, useEffect } from "react";
import { create } from "zustand";
import { useAddresses } from "./use-addresses";
import { isPoint, type Point } from "@/libs/geo";

export type LocationSource = "address" | "device";
export type LocationStatus = "unknown" | "locating" | "ready" | "denied" | "unavailable";

type State = {
  point: Point | null;
  status: LocationStatus;
  begin: () => void;
  resolve: (point: Point) => void;
  fail: (status: "denied" | "unavailable") => void;
};

/**
 * The device position, held for this tab only.
 *
 * Deliberately not persisted. Where someone is standing is the most sensitive
 * thing this site handles, it changes, and nothing here is worth writing it to
 * disk for — the browser already remembers the *permission*, so a shopper who
 * has said yes is not asked again, and the position itself is re-read fresh.
 */
const useDeviceLocation = create<State>()((set) => ({
  point: null,
  status: "unknown",
  begin: () => set({ status: "locating" }),
  resolve: (point) => set({ point, status: "ready" }),
  fail: (status) => set({ status }),
}));

/**
 * Where the shopper is, if they have told us — and only if they have.
 *
 * Two sources, in this order:
 *
 *  1. **Their default delivery address.** For a signed-in shopper this is the
 *     better answer and costs no prompt: they typed it in themselves, pinned
 *     it on a map, and it is where they actually want things to arrive. A
 *     position they volunteered for delivery is a position they have already
 *     consented to ODOS holding.
 *  2. **The device**, and only when they ask for it. The browser is never
 *     queried on page load. If permission was granted earlier in this browser
 *     the position is read without a prompt — the shopper has already answered
 *     that question and re-asking is not more consent, it is nagging — but a
 *     first-time visitor sees nothing until they press the button.
 *
 * Everything degrades to `point: null`, which callers must read as "say
 * nothing about distance" rather than "show an arbitrary order and call it
 * near".
 */
export function useShopperLocation() {
  const { addresses } = useAddresses();
  const { point: devicePoint, status, begin, resolve, fail } = useDeviceLocation();

  const addressPoint = (() => {
    const candidates = [...addresses].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
    const withPin = candidates.find(isPoint);
    return withPin ? { latitude: withPin.latitude, longitude: withPin.longitude } : null;
  })();

  const read = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      fail("unavailable");
      return;
    }
    begin();
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      (error) => fail(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable"),
      // A rough fix is plenty for "which shops are closest", and asking for a
      // precise one spins the radio and the battery for no visible gain.
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 },
    );
  }, [begin, resolve, fail]);

  /**
   * Picks up a permission granted on an earlier visit, without prompting.
   *
   * `navigator.permissions` answers this without touching the geolocation API,
   * so a shopper who has never been asked is still never asked. Skipped
   * entirely when a delivery address already answers the question.
   */
  useEffect(() => {
    if (addressPoint || status !== "unknown") return;
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return;

    let cancelled = false;
    navigator.permissions
      .query({ name: "geolocation" as PermissionName })
      .then((permission) => {
        if (!cancelled && permission.state === "granted") read();
      })
      .catch(() => {
        // Some browsers refuse to describe this permission. Not knowing is the
        // same as not having it: the button is still there.
      });
    return () => {
      cancelled = true;
    };
  }, [addressPoint, status, read]);

  const point = addressPoint ?? devicePoint;

  return {
    point,
    source: (addressPoint ? "address" : devicePoint ? "device" : null) as LocationSource | null,
    /** True while the device is being asked. An address answers instantly. */
    isLocating: !addressPoint && status === "locating",
    /** Whether offering the button is still useful. */
    canAsk: !addressPoint && (status === "unknown" || status === "denied" || status === "unavailable"),
    wasDenied: !addressPoint && status === "denied",
    request: read,
  };
}
