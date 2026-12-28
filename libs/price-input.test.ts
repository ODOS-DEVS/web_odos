import { describe, expect, it } from "vitest";
import { cedisWire, editCedis, parseCedis } from "./price-input";

/** Types `text` key by key the way the field does, returning what it ends up holding. */
function typeKeys(text: string, allowPesewas = true) {
  let value = "";
  let notice: string | null = null;
  for (const ch of text) {
    const edit = editCedis(value, value + ch, allowPesewas);
    value = edit.value;
    notice = edit.notice ?? notice;
  }
  return { value, notice, parsed: parseCedis(value, allowPesewas) };
}

describe("typing a price key by key (UX-013 reopen, D20)", () => {
  it('"1,500" is fifteen hundred, never 1.50', () => {
    const typed = typeKeys("1,500");
    expect(typed.value).toBe("1,500");
    expect(typed.parsed).toEqual({ amount: 1500, canonical: "1500", problem: null });
  });

  it('"1,500.50" keeps its pesewas', () => {
    expect(typeKeys("1,500.50").parsed).toEqual({ amount: 1500.5, canonical: "1500.5", problem: null });
    expect(typeKeys("12,000,000.05").parsed.amount).toBe(12000000.05);
  });

  it('"150." and ".5" are amounts', () => {
    expect(typeKeys("150.").parsed).toMatchObject({ amount: 150, canonical: "150" });
    expect(typeKeys(".5").parsed).toMatchObject({ amount: 0.5, canonical: "0.5" });
  });

  it("refuses non-ASCII digits instead of reading them", () => {
    const typed = typeKeys("١٥٠");
    expect(typed.value).toBe("");
    expect(typed.notice).toMatch(/Numbers only/);
    expect(parseCedis("١٥٠")).toMatchObject({ amount: null, problem: expect.stringMatching(/Numbers only/) });
  });

  it("never reads a comma as a decimal point", () => {
    expect(parseCedis("9,99")).toMatchObject({ amount: null, canonical: "", problem: expect.stringMatching(/point for pesewas, e\.g\. 9\.99/) });
    expect(parseCedis("1,50")).toMatchObject({ amount: null, canonical: "" });
    expect(parseCedis("1,5000")).toMatchObject({ amount: null, problem: expect.stringMatching(/thousands/) });
    expect(parseCedis("12,34,567").amount).toBeNull();
  });

  it("is mid-typing, not an amount, between the comma and the third digit", () => {
    expect(parseCedis("1,").amount).toBeNull();
    expect(parseCedis("1,5").amount).toBeNull();
    expect(parseCedis("1,500").amount).toBe(1500);
  });

  it("refuses keystrokes that can never become an amount", () => {
    expect(editCedis("150.50", "150.505")).toMatchObject({ value: "150.50", notice: expect.stringMatching(/two decimal/) });
    expect(editCedis("1.5", "1.5.")).toMatchObject({ value: "1.5", notice: expect.stringMatching(/one decimal point/) });
    expect(editCedis("1.5", "1.5,")).toMatchObject({ value: "1.5", notice: expect.stringMatching(/before the decimal/) });
    expect(editCedis("1", "1a")).toMatchObject({ value: "1", notice: expect.stringMatching(/Numbers only/) });
    expect(editCedis("", "GH₵150").value).toBe("");
    expect(editCedis("", "1e3").value).toBe("");
    expect(editCedis("", "-5").value).toBe("");
  });

  it("accepts clearing the field", () => {
    expect(editCedis("150", "")).toEqual({ value: "", notice: null });
    expect(parseCedis("")).toEqual({ amount: null, canonical: "", problem: null });
  });

  it("refuses pesewas only where a deployment's API can't store them", () => {
    expect(editCedis("150", "150.5", false)).toMatchObject({ value: "150", notice: expect.stringMatching(/Whole cedis only.*150 or 151/) });
    expect(typeKeys("1,500", false).parsed.amount).toBe(1500);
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
