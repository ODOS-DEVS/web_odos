import { describe, expect, it } from "vitest";
import { itemCount, rewriteMoneyText } from "./money-text";

const ghs = new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const format = (v: number) => ghs.format(v);

describe("rewriteMoneyText (D20)", () => {
  it("rewrites server-written amounts in the web's format", () => {
    expect(rewriteMoneyText("We're refunding GHS 169.00 to you.", format)).toBe(`We're refunding ${format(169)} to you.`);
    expect(rewriteMoneyText("A refund of GHS 1500.5 is on its way", format)).toBe(`A refund of ${format(1500.5)} is on its way`);
    expect(rewriteMoneyText("GHS 1,500.50 available", format)).toBe(`${format(1500.5)} available`);
  });

  it("keeps whole amounts short in reward text", () => {
    expect(rewriteMoneyText("GHS 25 OFF", format)).toBe(`${format(25).replace(/\.00$/, "")} OFF`);
  });

  it("leaves text without an amount alone", () => {
    expect(rewriteMoneyText("10% OFF", format)).toBe("10% OFF");
    expect(rewriteMoneyText("Prices in GHS", format)).toBe("Prices in GHS");
    expect(rewriteMoneyText(null, format)).toBeNull();
  });
});

describe("itemCount", () => {
  it("says 1 item, not 1 items", () => {
    expect(itemCount(1)).toBe("1 item");
    expect(itemCount(3)).toBe("3 items");
  });
});
