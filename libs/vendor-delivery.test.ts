import { describe, expect, it } from "vitest";
import {
  deliveryModeNote,
  deliveryModeOptions,
  fallbackMinutesProblem,
  riderInitials,
  riderInviteProblems,
  vehicleLabel,
} from "./vendor-delivery";

describe("deliveryModeOptions", () => {
  it("offers the three modes in order, with only own working without ODOS", () => {
    const options = deliveryModeOptions(10);
    expect(options.map((o) => o.value)).toEqual(["own", "odos", "hybrid"]);
    expect(options.filter((o) => !o.usesOdos).map((o) => o.value)).toEqual(["own"]);
  });

  it("puts the fallback minutes into the hybrid copy", () => {
    const hybrid = deliveryModeOptions(15).find((o) => o.value === "hybrid");
    expect(hybrid?.pickup).toContain("15 minutes");
  });

  it("never quotes a price", () => {
    for (const option of deliveryModeOptions(10)) {
      expect(`${option.pickup} ${option.pay}`).not.toMatch(/GH|₵|\d+\.\d{2}/);
    }
  });
});

describe("fallbackMinutesProblem", () => {
  it("accepts the bounds", () => {
    expect(fallbackMinutesProblem("2")).toBeNull();
    expect(fallbackMinutesProblem("120")).toBeNull();
    expect(fallbackMinutesProblem(" 10 ")).toBeNull();
  });

  it("rejects values outside 2 to 120", () => {
    expect(fallbackMinutesProblem("1")).toMatch(/between 2 and 120/);
    expect(fallbackMinutesProblem("121")).toMatch(/between 2 and 120/);
  });

  it("rejects empty and non-whole values", () => {
    expect(fallbackMinutesProblem("")).not.toBeNull();
    expect(fallbackMinutesProblem("7.5")).toMatch(/whole number/);
    expect(fallbackMinutesProblem("abc")).toMatch(/whole number/);
  });
});

describe("deliveryModeNote", () => {
  it("warns only when hybrid has no riders to offer first", () => {
    expect(deliveryModeNote("hybrid", 0)).toMatch(/no riders yet/);
    expect(deliveryModeNote("hybrid", 2)).toBeNull();
    expect(deliveryModeNote("own", 0)).toBeNull();
    expect(deliveryModeNote("odos", 0)).toBeNull();
  });
});

describe("riderInviteProblems", () => {
  it("accepts a name and a local Ghana number", () => {
    expect(riderInviteProblems({ fullName: "Ama Mensah", phone: "0541234567" })).toEqual({});
    expect(riderInviteProblems({ fullName: "Ama Mensah", phone: "054 123 4567" })).toEqual({});
  });

  it("requires both fields", () => {
    const problems = riderInviteProblems({ fullName: "  ", phone: "" });
    expect(problems.fullName).toBeDefined();
    expect(problems.phone).toMatch(/phone number/);
  });

  it("rejects numbers that are not 10 digits starting with 0", () => {
    expect(riderInviteProblems({ fullName: "Kofi", phone: "05412345" }).phone).toMatch(/10-digit/);
    expect(riderInviteProblems({ fullName: "Kofi", phone: "5541234567" }).phone).toMatch(/start with 0/);
  });
});

describe("vehicleLabel", () => {
  it("names the vehicles the rider app offers", () => {
    expect(vehicleLabel("motorbike")).toBe("Motorbike");
    expect(vehicleLabel("on_foot")).toBe("On foot");
    expect(vehicleLabel("bike")).toBe("Bicycle");
  });

  it("falls back gracefully", () => {
    expect(vehicleLabel(null)).toBe("Vehicle not set");
    expect(vehicleLabel("tuk_tuk")).toBe("Tuk tuk");
  });
});

describe("riderInitials", () => {
  it("uses first and last names", () => {
    expect(riderInitials("Ama Serwaa Mensah")).toBe("AM");
    expect(riderInitials("kofi")).toBe("K");
    expect(riderInitials("  ")).toBe("?");
  });
});
