import { describe, expect, it } from "vitest";
import { describeCheckoutProblem, type ProblemLine } from "./checkout-errors";

const rice: ProblemLine = { key: "a", productId: "vendor-product-a9043c796616", name: "Jasmine Rice 5kg", quantity: 5 };
const shoes: ProblemLine = { key: "b", productId: "vendor-product-d9a9acfb1651", name: "Leather Sandals", quantity: 2 };
const lines = [rice, shoes];

describe("describeCheckoutProblem", () => {
  it("offers to lower the quantity to what is left", () => {
    expect(describeCheckoutProblem("Only 3 left in stock for Jasmine Rice 5kg.", lines)).toEqual({
      message: "Only 3 left in stock for Jasmine Rice 5kg.",
      lineKey: "a",
      fix: { kind: "setQuantity", quantity: 3 },
    });
  });

  it("never offers more than the cart lets one line hold", () => {
    const big = { ...rice, quantity: 60 };
    expect(describeCheckoutProblem("Only 50 left in stock for Jasmine Rice 5kg.", [big])).toMatchObject({
      fix: { kind: "setQuantity", quantity: 20 },
    });
  });

  it("offers to remove an out-of-stock line", () => {
    expect(describeCheckoutProblem("Leather Sandals is out of stock.", lines)).toMatchObject({ lineKey: "b", fix: { kind: "remove" } });
  });

  it("caps a flash line at the per-customer allowance", () => {
    const p = describeCheckoutProblem(
      "The flash sale price for Jasmine Rice 5kg is limited to 2 per customer; you can add 1 more.",
      lines,
    );
    expect(p).toMatchObject({ lineKey: "a", fix: { kind: "setQuantity", quantity: 1 } });
  });

  it("removes a flash line when the allowance is used up", () => {
    const p = describeCheckoutProblem("The flash sale price for Leather Sandals is limited to 1 per customer; you have reached it.", lines);
    expect(p).toMatchObject({ lineKey: "b", fix: { kind: "remove" } });
  });

  it("replaces a raw product id with the product's name", () => {
    const p = describeCheckoutProblem("Product vendor-product-d9a9acfb1651 is no longer available for checkout.", lines);
    expect(p.message).toBe("Leather Sandals is no longer available.");
    expect(p).toMatchObject({ lineKey: "b", fix: { kind: "remove" } });
  });

  it("never shows an id it cannot map", () => {
    const p = describeCheckoutProblem("Product vendor-product-ffff0000 is no longer available for checkout.", lines);
    expect(p.message).not.toMatch(/vendor-product-/);
    expect(p.fix).toBeUndefined();
  });

  it("offers to drop a voucher that hit its limit", () => {
    const p = describeCheckoutProblem("The promo code SAVE10 is no longer valid for this order. Remove it and check the total before paying.", lines);
    expect(p.fix).toEqual({ kind: "removeVoucher" });
  });

  it("passes other refusals through unchanged", () => {
    expect(describeCheckoutProblem("Some item prices changed. Refresh your cart and try again.", lines)).toEqual({
      message: "Some item prices changed. Refresh your cart and try again.",
    });
  });
});
