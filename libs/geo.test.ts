import { describe, expect, it } from "vitest";
import { distanceKm, formatDistance, isPoint } from "./geo";

/**
 * Real ODOS store pins, so the numbers below are the ones the home page
 * actually computes rather than invented coordinates.
 */
const ACCRA_CENTRE = { latitude: 5.6037, longitude: -0.187 };
const NUNYA_NATURALS = { latitude: 5.6021344, longitude: -0.2331636 }; // Tesano
const DIMAR_BEAUTY = { latitude: 5.576730745362795, longitude: -0.2865205828705939 }; // Mallam
const RETRO_AND_THRIVE = { latitude: 6.880854, longitude: -1.167594 }; // Ashanti, despite its city reading "Accra"

describe("distanceKm", () => {
  it("is zero for a point against itself", () => {
    expect(distanceKm(ACCRA_CENTRE, ACCRA_CENTRE)).toBe(0);
  });

  it("measures across Accra in single-figure kilometres", () => {
    const km = distanceKm(ACCRA_CENTRE, NUNYA_NATURALS);
    expect(km).toBeGreaterThan(4);
    expect(km).toBeLessThan(6);
  });

  it("is symmetric", () => {
    expect(distanceKm(ACCRA_CENTRE, DIMAR_BEAUTY)).toBeCloseTo(distanceKm(DIMAR_BEAUTY, ACCRA_CENTRE), 9);
  });

  it("orders nearer before further, which is the whole point of the section", () => {
    expect(distanceKm(ACCRA_CENTRE, NUNYA_NATURALS)).toBeLessThan(distanceKm(ACCRA_CENTRE, DIMAR_BEAUTY));
    expect(distanceKm(ACCRA_CENTRE, DIMAR_BEAUTY)).toBeLessThan(distanceKm(ACCRA_CENTRE, RETRO_AND_THRIVE));
  });

  it("does not flatten a cross-country gap", () => {
    // Accra to Ashanti is ~150-220km. A planar approximation of degrees would
    // under-report this badly, which is the reason for haversine.
    const km = distanceKm(ACCRA_CENTRE, RETRO_AND_THRIVE);
    expect(km).toBeGreaterThan(150);
    expect(km).toBeLessThan(220);
  });
});

describe("formatDistance", () => {
  it("uses metres below a kilometre, rounded to 50", () => {
    expect(formatDistance(0.42)).toBe("400 m away");
    expect(formatDistance(0.93)).toBe("950 m away");
  });

  it("never claims to be on top of a shop", () => {
    // A browser fix is good to tens of metres at best, and a store's pin is a
    // building, so "10 m away" would be a precision neither side has.
    expect(formatDistance(0)).toBe("50 m away");
    expect(formatDistance(0.004)).toBe("50 m away");
  });

  it("uses one decimal in the single-figure range", () => {
    expect(formatDistance(3.24)).toBe("3.2 km away");
  });

  it("drops the decimal once it stops meaning anything", () => {
    expect(formatDistance(37.6)).toBe("38 km away");
    expect(formatDistance(203.4)).toBe("203 km away");
  });
});

describe("isPoint", () => {
  it("rejects a half-known position", () => {
    expect(isPoint({ latitude: 5.6, longitude: null })).toBe(false);
    expect(isPoint({ latitude: null, longitude: -0.2 })).toBe(false);
    expect(isPoint({ latitude: null, longitude: null })).toBe(false);
  });

  it("rejects values that are not finite numbers", () => {
    expect(isPoint({ latitude: Number.NaN, longitude: -0.2 })).toBe(false);
    expect(isPoint({ latitude: Number.POSITIVE_INFINITY, longitude: -0.2 })).toBe(false);
  });

  it("accepts a real pin, including one at the origin", () => {
    expect(isPoint(NUNYA_NATURALS)).toBe(true);
    // 0 is a coordinate, not a missing value — Ghana sits on the prime
    // meridian, so a falsy check here would discard genuine longitudes.
    expect(isPoint({ latitude: 5.6, longitude: 0 })).toBe(true);
  });

  it("keeps the rest of the object it narrowed", () => {
    const store = { id: "store-1", name: "Nunya Naturals", ...NUNYA_NATURALS };
    if (!isPoint(store)) throw new Error("expected a point");
    // Reads only because the guard is additive rather than replacing the type.
    expect(store.name).toBe("Nunya Naturals");
  });
});
