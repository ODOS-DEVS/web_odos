import { describe, expect, it } from "vitest";
import { GHANA_REGIONS } from "./ghana-locations";
import { TOWN_CENTRES } from "./ghana-towns";
import { distanceMetres } from "./map-motion";
import { canAddPin, isInGhana, mapStart, movePin, pinAdvice } from "./map-pin";

const accra = { latitude: 5.604, longitude: -0.187 };

describe("a delivery pin", () => {
  it("opens every region's map inside Ghana", () => {
    for (const region of GHANA_REGIONS) {
      const [longitude, latitude] = mapStart(region);
      expect(isInGhana({ latitude, longitude }), region).toBe(true);
    }
    expect(mapStart("Somewhere else")).toEqual(mapStart("Greater Accra"));
  });

  it("opens on the chosen town, or its region when the town isn't known", () => {
    expect(mapStart("Ashanti", "Obuasi")).toEqual(TOWN_CENTRES.obuasi);
    expect(mapStart("Ashanti", " Obuasi Municipal ")).toEqual(TOWN_CENTRES.obuasi);
    expect(mapStart("Ashanti", "A village")).toEqual(mapStart("Ashanti"));
    for (const [town, [longitude, latitude]] of Object.entries(TOWN_CENTRES)) {
      expect(isInGhana({ latitude, longitude }), town).toBe(true);
    }
  });

  it("refuses a pin abroad", () => {
    expect(isInGhana(accra)).toBe(true);
    expect(isInGhana({ latitude: 51.5, longitude: -0.12 })).toBe(false);
    expect(isInGhana({ latitude: Number.NaN, longitude: -0.12 })).toBe(false);
  });

  it("says how unsure the device is only when that matters", () => {
    expect(pinAdvice(accra)).toMatch(/^Not quite right/);
    expect(pinAdvice({ ...accra, accuracy: 12 })).toMatch(/^Not quite right/);
    expect(pinAdvice({ ...accra, accuracy: 130 })).toContain("within 150 m");
    expect(pinAdvice({ ...accra, accuracy: 4200 })).toContain("within 4 km");
  });

  it("moves by metres and forgets the device's accuracy", () => {
    const moved = movePin({ ...accra, accuracy: 500 }, 30, 40);
    expect(distanceMetres([accra.longitude, accra.latitude], [moved.longitude, moved.latitude])).toBeCloseTo(50, 0);
    expect(moved.accuracy).toBeUndefined();
  });

  it("is offered on a paid order until it arrives or already has one", () => {
    const order = { hasMapPin: false, deliveryMethod: "economy", status: "preparing", paymentStatus: "paid", paidAt: null } as const;
    expect(canAddPin(order)).toBe(true);
    expect(canAddPin({ ...order, hasMapPin: true })).toBe(false);
    expect(canAddPin({ ...order, deliveryMethod: "collect" })).toBe(false);
    expect(canAddPin({ ...order, paymentStatus: "pending" })).toBe(false);
    expect(canAddPin({ ...order, status: "delivered" })).toBe(false);
    expect(canAddPin({ ...order, status: "cancelled" })).toBe(false);
  });
});
