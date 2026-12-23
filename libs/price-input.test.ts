import { describe, expect, it } from "vitest";
import { cedisWire, editCedis } from "./price-input";

describe("editCedis (UX-013)", () => {
  it("accepts whole cedis and clearing the field", () => {
    expect(editCedis("15", "150")).toEqual({ value: "150", notice: null });
    expect(editCedis("150", "")).toEqual({ value: "", notice: null });
  });

  it("never turns 150.50 into 15050 while pesewas are unsupported", () => {
    const edit = editCedis("150", "150.", false);
    expect(edit.value).toBe("150");
    expect(edit.notice).toMatch(/Whole cedis only.*150 or 151/);
    expect(editCedis("150", "150.5", false).value).toBe("150");
  });

  it("refuses letters and thousands separators without rewriting", () => {
    expect(editCedis("1", "1a", false)).toEqual({ value: "1", notice: expect.stringMatching(/Numbers only/) });
    expect(editCedis("1", "1,500", false).value).toBe("1");
  });

  it("accepts up to two decimal places once pesewas are supported", () => {
    expect(editCedis("150", "150.5", true)).toEqual({ value: "150.5", notice: null });
    expect(editCedis("150.5", "150.50", true)).toEqual({ value: "150.50", notice: null });
    expect(editCedis("9", "9,99", true).value).toBe("9.99");
    expect(editCedis("150.50", "150.505", true)).toMatchObject({ value: "150.50", notice: expect.any(String) });
  });
});

describe("cedisWire (D9)", () => {
  it("keeps pesewas instead of rounding them away", () => {
    expect(cedisWire(150.5)).toBe("150.5");
    expect(cedisWire(9.99)).toBe("9.99");
    expect(cedisWire(150)).toBe("150");
    expect(cedisWire(0.1 + 0.2)).toBe("0.3");
  });
});
