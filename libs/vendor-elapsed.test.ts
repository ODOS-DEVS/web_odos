import { describe, expect, it } from "vitest";
import { formatElapsed, formatElapsedSince, minutesSince } from "./vendor-elapsed";

describe("formatElapsed", () => {
  it("says under a minute for nothing, fractions and nonsense", () => {
    expect(formatElapsed(0)).toBe("under a minute");
    expect(formatElapsed(0.6)).toBe("under a minute");
    expect(formatElapsed(-5)).toBe("under a minute");
    expect(formatElapsed(Number.NaN)).toBe("under a minute");
  });

  it("counts minutes inside the first hour", () => {
    expect(formatElapsed(1)).toBe("1 minute");
    expect(formatElapsed(40)).toBe("40 minutes");
    expect(formatElapsed(59.9)).toBe("59 minutes");
  });

  it("keeps the minutes for the first few hours", () => {
    expect(formatElapsed(60)).toBe("1 hour");
    expect(formatElapsed(70)).toBe("1 hour 10 minutes");
    expect(formatElapsed(121)).toBe("2 hours 1 minute");
  });

  it("drops minutes from three hours to a day", () => {
    expect(formatElapsed(180)).toBe("3 hours");
    expect(formatElapsed(5 * 60 + 42)).toBe("5 hours");
    expect(formatElapsed(23 * 60 + 59)).toBe("23 hours");
  });

  it("gives days and hours inside the first week", () => {
    expect(formatElapsed(24 * 60)).toBe("1 day");
    expect(formatElapsed(2 * 24 * 60 + 3 * 60 + 20)).toBe("2 days 3 hours");
    expect(formatElapsed(25 * 60)).toBe("1 day 1 hour");
  });

  it("gives whole days after a week — the banner's 387h 39m case", () => {
    expect(formatElapsed(387 * 60 + 39)).toBe("16 days");
    expect(formatElapsed(7 * 24 * 60)).toBe("7 days");
  });

  it("switches to months after sixty days", () => {
    expect(formatElapsed(59 * 24 * 60)).toBe("59 days");
    expect(formatElapsed(95 * 24 * 60)).toBe("3 months");
  });
});

describe("minutesSince / formatElapsedSince", () => {
  const now = Date.parse("2026-06-17T12:00:00Z");

  it("measures from a timestamp", () => {
    expect(minutesSince("2026-06-17T11:20:00Z", now)).toBe(40);
    expect(formatElapsedSince("2026-06-01T08:21:00Z", now)).toBe("16 days");
  });

  it("never goes negative and tolerates missing dates", () => {
    expect(minutesSince("2026-06-18T00:00:00Z", now)).toBe(0);
    expect(minutesSince(null, now)).toBeNull();
    expect(minutesSince("not a date", now)).toBeNull();
    expect(formatElapsedSince(undefined, now)).toBe("");
  });
});

describe("vendor UI wait labels use the same wording", () => {
  it("banner: describeWait", async () => {
    const { describeWait } = await import("./vendor-delayed-orders");
    expect(describeWait(387 * 60 + 39)).toBe("16 days");
    expect(describeWait(40)).toBe("40 minutes");
  });

  it("order rows: formatVendorOrderWaitLabel", async () => {
    const { formatVendorOrderWaitLabel } = await import("./vendor-orders");
    const now = Date.parse("2026-06-17T12:00:00Z");
    const order = { status: "pending", placedAt: "2026-06-15T09:00:00Z", paidAt: null } as unknown as Parameters<
      typeof formatVendorOrderWaitLabel
    >[0];
    expect(formatVendorOrderWaitLabel(order, now)).toBe("2 days 3 hours waiting");
  });
});
