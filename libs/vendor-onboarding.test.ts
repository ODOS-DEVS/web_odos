import { describe, expect, it } from "vitest";
import { buildOnboarding, hasOpeningHours, hasStoreDescription, onboardingDismissKey, type OnboardingFacts } from "./vendor-onboarding";

const fresh: OnboardingFacts = {
  sellsProducts: true,
  offersServices: false,
  hasLogo: false,
  hasBanner: false,
  description: "",
  productCount: 0,
  serviceCount: undefined,
  payoutSet: false,
  businessHours: null,
  availabilitySet: undefined,
  fulfilledCount: 0,
};

const OPEN_MONDAY = { monday: { open: "08:00", close: "17:00", closed: false } };
const LONG_DESCRIPTION = "Handmade kente and batik fabric from our stall at Makola market, Accra.";

describe("buildOnboarding", () => {
  it("gives a product shop six items, nothing done", () => {
    const state = buildOnboarding(fresh);
    expect(state.ready).toBe(true);
    expect(state.items.map((item) => item.id)).toEqual([
      "branding",
      "description",
      "first-product",
      "payout",
      "opening-hours",
      "first-order",
    ]);
    expect(state.doneCount).toBe(0);
    expect(state.total).toBe(6);
    expect(state.complete).toBe(false);
  });

  it("gives a service business listings and availability instead of products and hours", () => {
    const state = buildOnboarding({
      ...fresh,
      sellsProducts: false,
      offersServices: true,
      productCount: undefined,
      serviceCount: 0,
    });
    const ids = state.items.map((item) => item.id);
    expect(ids).toContain("first-service");
    expect(ids).toContain("availability");
    expect(ids).not.toContain("first-product");
    expect(ids).not.toContain("opening-hours");
    expect(state.items.at(-1)?.title).toBe("Complete your first booking");
    expect(state.items.at(-1)?.href).toBe("/seller/bookings");
  });

  it("gives a hybrid shop both sets", () => {
    const ids = buildOnboarding({ ...fresh, offersServices: true, serviceCount: 1, availabilitySet: false }).items.map(
      (item) => item.id,
    );
    expect(ids).toEqual([
      "branding",
      "description",
      "first-product",
      "first-service",
      "payout",
      "opening-hours",
      "availability",
      "first-order",
    ]);
  });

  it("counts what the records show is done", () => {
    const state = buildOnboarding({
      ...fresh,
      hasLogo: true,
      hasBanner: true,
      description: LONG_DESCRIPTION,
      productCount: 3,
    });
    expect(state.doneCount).toBe(3);
    expect(state.items.find((item) => item.id === "branding")?.done).toBe(true);
  });

  it("needs both logo and banner, and says which one is missing", () => {
    const logoOnly = buildOnboarding({ ...fresh, hasLogo: true }).items[0];
    expect(logoOnly.done).toBe(false);
    expect(logoOnly.action).toBe("Add a banner");
    expect(buildOnboarding({ ...fresh, hasBanner: true }).items[0].action).toBe("Add a logo");
  });

  it("is complete once every required item is done, first order or not", () => {
    const state = buildOnboarding({
      ...fresh,
      hasLogo: true,
      hasBanner: true,
      description: LONG_DESCRIPTION,
      productCount: 1,
      payoutSet: true,
      businessHours: OPEN_MONDAY,
      fulfilledCount: 0,
    });
    expect(state.complete).toBe(true);
    expect(state.doneCount).toBe(5);
  });

  it("is not ready while any fact is still loading", () => {
    expect(buildOnboarding({ ...fresh, payoutSet: undefined }).ready).toBe(false);
    expect(buildOnboarding({ ...fresh, productCount: undefined }).ready).toBe(false);
    expect(buildOnboarding({ ...fresh, businessHours: undefined }).ready).toBe(false);
    expect(buildOnboarding({ ...fresh, fulfilledCount: undefined }).ready).toBe(false);
  });

  it("does not wait on availability for a provider with no listings to read it from", () => {
    const facts = { ...fresh, sellsProducts: false, offersServices: true, productCount: undefined, serviceCount: 0 };
    expect(buildOnboarding(facts).ready).toBe(true);
    expect(buildOnboarding({ ...facts, serviceCount: 2 }).ready).toBe(false);
    expect(buildOnboarding({ ...facts, serviceCount: 2, availabilitySet: true }).ready).toBe(true);
  });

  it("links every item to a page and a real Resources guide", () => {
    const state = buildOnboarding({ ...fresh, offersServices: true, serviceCount: 0 });
    for (const item of state.items) {
      expect(item.href).toMatch(/^\/seller\//);
      expect(item.guide.slug).toMatch(/^[a-z0-9-]+$/);
    }
  });
});

describe("hasOpeningHours", () => {
  it("needs at least one open day with times", () => {
    expect(hasOpeningHours(null)).toBe(false);
    expect(hasOpeningHours({})).toBe(false);
    expect(hasOpeningHours({ monday: { open: "08:00", close: "17:00", closed: true } })).toBe(false);
    expect(hasOpeningHours({ monday: { open: "", close: "", closed: false } })).toBe(false);
    expect(hasOpeningHours(OPEN_MONDAY)).toBe(true);
  });
});

describe("hasStoreDescription", () => {
  it("treats a placeholder as missing", () => {
    expect(hasStoreDescription(undefined)).toBe(false);
    expect(hasStoreDescription("   shop   ")).toBe(false);
    expect(hasStoreDescription(LONG_DESCRIPTION)).toBe(true);
  });
});

describe("onboardingDismissKey", () => {
  it("is one storage path per store, safe for dotted paths", () => {
    expect(onboardingDismissKey("kofi-fabrics")).toBe("seller.onboarding-dismissed.kofi-fabrics");
    expect(onboardingDismissKey("a.b")).toBe("seller.onboarding-dismissed.a_b");
  });
});
