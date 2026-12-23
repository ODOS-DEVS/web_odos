import { describe, expect, it } from "vitest";
import { bestWeekday, formatAge, formatChange, formatMinutes, lastDays, relativeChange } from "./vendor-insights";

describe("vendor insights helpers", () => {
  it("has no change to report without a previous figure", () => {
    expect(relativeChange(100, 0)).toBeNull();
    expect(relativeChange(150, 100)).toBeCloseTo(0.5);
    expect(relativeChange(50, 100)).toBeCloseTo(-0.5);
  });

  it("formats change with a sign", () => {
    expect(formatChange(0.123)).toBe("+12%");
    expect(formatChange(-0.08)).toBe("−8%");
    expect(formatChange(0.001)).toBe("0%");
  });

  it("speaks durations the way people do", () => {
    expect(formatMinutes(0.4)).toBe("Under a minute");
    expect(formatMinutes(18.2)).toBe("18 min");
    expect(formatMinutes(90)).toBe("1.5 h");
    expect(formatMinutes(60 * 30)).toBe("30 h");
    expect(formatMinutes(60 * 72)).toBe("3 days");
  });

  it("finds the best weekday, or none when nothing sold", () => {
    expect(bestWeekday([{ weekday: 0, sales: 0, orders: 0 }])).toBeNull();
    expect(
      bestWeekday([
        { weekday: 0, sales: 10, orders: 1 },
        { weekday: 4, sales: 40, orders: 2 },
      ])?.name,
    ).toBe("Friday");
  });

  it("sums the tail of a daily series", () => {
    const points = [1, 2, 3, 4].map((n) => ({ date: `d${n}`, sales: n * 10, orders: n }));
    expect(lastDays(points, 2)).toEqual({ sales: 70, orders: 7 });
  });

  it("formats age compactly", () => {
    const now = Date.parse("2026-06-17T12:00:00Z");
    expect(formatAge("2026-06-17T11:30:00Z", now)).toBe("30m");
    expect(formatAge("2026-06-17T09:00:00Z", now)).toBe("3h");
    expect(formatAge("2026-06-14T12:00:00Z", now)).toBe("3d");
  });
});

describe("formatChange for big jumps", () => {
  it("shows ten times or more as a multiple", () => {
    expect(formatChange(354.4)).toBe("×355");
    expect(formatChange(9)).toBe("×10");
    expect(formatChange(8.5)).toBe("+850%");
  });
});
