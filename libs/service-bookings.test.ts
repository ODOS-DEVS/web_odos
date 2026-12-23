import { describe, expect, it } from "vitest";
import { completionOpensAt, missingBookingField } from "./service-bookings";

/**
 * The panel used to check its requirements inline, one `if` per rule, and two
 * rules were simply absent: nothing collected `hours`, so every hourly
 * listing 400'd on `POST /quote` and showed "Service — Total —"; nothing
 * collected `location_mode`, so `POST /bookings` refused every booking of
 * every kind with "Choose where the service should happen."
 *
 * Neither failure was visible before clicking Book. These tests hold the
 * requirements in one place, worded as the API words them.
 */

const hourly = {
  pricingModel: "hourly",
  bookingType: "instant",
  durationMinutes: 60,
  locationModes: ["customer", "remote"],
};

const fixed = {
  pricingModel: "fixed",
  bookingType: "request",
  durationMinutes: 120,
  locationModes: ["customer"],
};

const complete = {
  hours: 1,
  locationMode: "customer",
  locationAddress: "12 Oyibi Road",
  startAt: "2026-12-23T08:00:00Z",
};

describe("missingBookingField", () => {
  it("accepts a complete draft", () => {
    expect(missingBookingField(hourly, complete)).toBeNull();
  });

  it("asks for hours on an hourly listing", () => {
    expect(missingBookingField(hourly, { ...complete, hours: null })).toBe(
      "Tell us how many hours you need.",
    );
  });

  it("holds hours to half-hour steps, as the pricing engine does", () => {
    expect(missingBookingField(hourly, { ...complete, hours: 1.25 })).toBe(
      "Hours must be given in half-hour steps.",
    );
    expect(missingBookingField(hourly, { ...complete, hours: 1.5 })).toBeNull();
  });

  it("does not ask for hours when a package was chosen", () => {
    // A chosen package is what was chosen, whatever the model says.
    expect(
      missingBookingField(
        { ...hourly, packages: [{ isActive: true }] },
        { ...complete, hours: null, packageId: "pkg-1" },
      ),
    ).toBeNull();
  });

  it("asks where the work happens", () => {
    expect(missingBookingField(hourly, { ...complete, locationMode: null })).toBe(
      "Choose where the service should happen.",
    );
  });

  it("refuses a mode the provider does not offer", () => {
    expect(missingBookingField(hourly, { ...complete, locationMode: "provider" })).toBe(
      "This provider does not offer that location option.",
    );
  });

  it("asks for an address only when someone is travelling to it", () => {
    expect(missingBookingField(hourly, { ...complete, locationAddress: "  " })).toBe(
      "Add the address the provider should come to.",
    );
    expect(
      missingBookingField(hourly, {
        ...complete,
        locationMode: "remote",
        locationAddress: null,
      }),
    ).toBeNull();
  });

  it("asks for a package before anything else when the listing sells tiers", () => {
    expect(
      missingBookingField({ ...fixed, packages: [{ isActive: true }] }, complete),
    ).toBe("Choose a package to continue.");
  });

  it("ignores a retired tier when deciding whether a package is needed", () => {
    expect(
      missingBookingField({ ...fixed, packages: [{ isActive: false }] }, complete),
    ).toBeNull();
  });

  it("needs a slot whenever the listing has an appointment length", () => {
    // By-request included: the server asks for one either way.
    expect(missingBookingField(fixed, { ...complete, startAt: null })).toBe(
      "Choose a date and time.",
    );
  });

  it("falls back to a preferred day when there is no appointment length", () => {
    const openEnded = { ...fixed, durationMinutes: null };
    expect(missingBookingField(openEnded, { ...complete, startAt: null })).toBe(
      "Pick the day you'd like it done.",
    );
    expect(
      missingBookingField(openEnded, {
        ...complete,
        startAt: null,
        preferredDate: "2026-12-23",
      }),
    ).toBeNull();
  });
});

describe("completionOpensAt (BIZ-011)", () => {
  const now = Date.parse("2026-12-23T10:00:00Z");
  it("blocks completion until the scheduled start", () => {
    expect(completionOpensAt("2026-12-24T09:00:00Z", now)?.toISOString()).toBe("2026-12-24T09:00:00.000Z");
  });
  it("allows it once the start has passed, or when there is no start time", () => {
    expect(completionOpensAt("2026-12-23T09:00:00Z", now)).toBeNull();
    expect(completionOpensAt(null, now)).toBeNull();
  });
});
