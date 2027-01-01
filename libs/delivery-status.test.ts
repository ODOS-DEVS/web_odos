import { describe, expect, it } from "vitest";
import {
  attemptsLeftFor,
  attemptsLeftNote,
  codeDigits,
  deliveryIsActive,
  orderPollMs,
  deliveryStep,
  etaLabel,
  riderIsComingToShop,
  riderIsComingToShopper,
  spokenCode,
} from "./delivery-status";

describe("deliveryStep", () => {
  it("speaks to the shopper about their rider", () => {
    expect(deliveryStep("offered", "shopper")).toBe("Finding a rider for your package");
    expect(deliveryStep("en_route_to_customer", "shopper")).toBe("Your rider is on the way");
    expect(deliveryStep("arrived_at_customer", "shopper")).toBe("Your rider has arrived");
    expect(deliveryStep("delivered", "shopper")).toBe("Delivered");
  });

  it("speaks to the seller about their shop", () => {
    expect(deliveryStep("arrived_at_pickup", "seller")).toBe("Rider is at your shop");
    expect(deliveryStep("picked_up", "seller")).toBe("On the way to the customer");
  });

  it("falls back to the server's words, then the raw status", () => {
    expect(deliveryStep("held_at_hub", "shopper", "Waiting at the hub")).toBe("Waiting at the hub");
    expect(deliveryStep("held_at_hub", "shopper", "  ")).toBe("Held at hub");
    expect(deliveryStep("held_at_hub", "seller")).toBe("Held at hub");
  });
});

describe("deliveryIsActive", () => {
  it("keeps polling while the delivery can still move", () => {
    expect(deliveryIsActive("pending_assignment")).toBe(true);
    expect(deliveryIsActive("en_route_to_customer")).toBe(true);
    expect(deliveryIsActive("customer_unavailable")).toBe(true);
  });

  it("stops once it has finished or there is none", () => {
    for (const status of ["delivered", "cancelled", "returned", "delivery_failed", "disputed"]) {
      expect(deliveryIsActive(status)).toBe(false);
    }
    expect(deliveryIsActive(null)).toBe(false);
    expect(deliveryIsActive(undefined)).toBe(false);
    expect(deliveryIsActive("")).toBe(false);
  });
});

describe("who the rider is heading to", () => {
  it("separates the trip to the shop from the trip to the shopper", () => {
    expect(riderIsComingToShop("pickup_verification")).toBe(true);
    expect(riderIsComingToShop("picked_up")).toBe(false);
    expect(riderIsComingToShopper("picked_up")).toBe(true);
    expect(riderIsComingToShopper("delivery_verification")).toBe(true);
    expect(riderIsComingToShopper("delivered")).toBe(false);
  });
});

describe("codes", () => {
  it("splits a code into digits and ignores anything else", () => {
    expect(codeDigits("4719")).toEqual(["4", "7", "1", "9"]);
    expect(codeDigits(" 47-19 ")).toEqual(["4", "7", "1", "9"]);
    expect(codeDigits("")).toBeNull();
    expect(codeDigits(null)).toBeNull();
  });

  it("reads the code out digit by digit", () => {
    expect(spokenCode("Your drop-off code", "0471")).toBe("Your drop-off code: 0, 4, 7, 1");
    expect(spokenCode("Pickup code", null)).toBe("Pickup code");
  });
});

describe("attempts", () => {
  it("reads a bare number or the pickup/dropoff pair", () => {
    expect(attemptsLeftFor(3, "pickup")).toBe(3);
    expect(attemptsLeftFor({ pickup: 2, dropoff: 5 }, "pickup")).toBe(2);
    expect(attemptsLeftFor({ dropoff: 5 }, "pickup")).toBeNull();
    expect(attemptsLeftFor(null, "dropoff")).toBeNull();
    expect(attemptsLeftFor(Number.NaN, "pickup")).toBeNull();
  });

  it("only warns when few tries are left", () => {
    expect(attemptsLeftNote(5)).toBeNull();
    expect(attemptsLeftNote(3)).toBeNull();
    expect(attemptsLeftNote(null)).toBeNull();
    expect(attemptsLeftNote(2)).toBe("The rider has 2 tries left. Check they're typing the code shown here.");
    expect(attemptsLeftNote(1)).toBe("The rider has 1 try left. Check they're typing the code shown here.");
    expect(attemptsLeftNote(0)).toMatch(/locked/);
  });
});

describe("etaLabel", () => {
  it("says roughly how far away the rider is", () => {
    expect(etaLabel(12.4)).toBe("About 12 min away");
    expect(etaLabel(0)).toBe("About 1 min away");
    expect(etaLabel(60)).toBe("About 1 h away");
    expect(etaLabel(75)).toBe("About 1 h 15 min away");
    expect(etaLabel(null)).toBeNull();
    expect(etaLabel(-3)).toBeNull();
  });
});

describe("orderPollMs", () => {
  it("keeps asking while an order is open, so a rider found later shows up", () => {
    expect(orderPollMs([null], true)).toBe(30_000);
    expect(orderPollMs(["cancelled"], true)).toBe(30_000);
  });
  it("asks more often while a rider is moving, and stops at the end", () => {
    expect(orderPollMs([null, "accepted"], true)).toBe(20_000);
    expect(orderPollMs(["delivered"], false)).toBe(false);
  });
});
