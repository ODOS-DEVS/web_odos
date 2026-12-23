import { describe, expect, it } from "vitest";
import { initialOption, missingChoice, needsChoosing } from "./variant-choice";

describe("variant choice (UX-016)", () => {
  it("preselects only a sole option", () => {
    expect(initialOption(["One size"])).toBe("One size");
    expect(initialOption(["S", "M"])).toBeNull();
    expect(initialOption([])).toBeNull();
  });

  it("asks for the size, then the colour, before adding", () => {
    const shirt = { sizes: ["S", "M"], colors: ["Gold", "Blue"] };
    expect(missingChoice(shirt, null, null)).toBe("Select a size");
    expect(missingChoice(shirt, "M", null)).toBe("Select a colour");
    expect(missingChoice(shirt, "M", "Blue")).toBeNull();
    expect(missingChoice({ sizes: [], colors: [] }, null, null)).toBeNull();
  });

  it("sends multi-option products from the card to the product page", () => {
    expect(needsChoosing({ sizes: ["S", "M"], colors: [] })).toBe(true);
    expect(needsChoosing({ sizes: ["One size"], colors: ["Black"] })).toBe(false);
  });
});
