import { describe, expect, it } from "vitest";
import { monogram } from "./seed";

describe("monogram (UX-003)", () => {
  it("skips words with no letter, so '&' never becomes an initial", () => {
    expect(monogram("Groceries & Food")).toBe("GF");
    expect(monogram("Phones & Electronics")).toBe("PE");
    expect(monogram("Green Basket")).toBe("GB");
    expect(monogram("(Kente) — Weaves")).toBe("KW");
    expect(monogram("")).toBe("?");
  });
});
