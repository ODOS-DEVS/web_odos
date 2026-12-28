import { describe, expect, it } from "vitest";
import { DURATION_CHOICES, formatDuration, HOUR, WORKING_DAY } from "./service-duration";

/**
 * The provider picks from a list and the customer reads the result. If the
 * two drifted, a braider could choose "half a day" and have her listing tell
 * customers something else.
 */

describe("formatDuration", () => {
  it("uses the provider's own words for every choice they can make", () => {
    for (const choice of DURATION_CHOICES) {
      expect(formatDuration(choice.minutes)).toBe(choice.label);
    }
  });

  it("says what it means when there is no fixed length", () => {
    expect(formatDuration(null)).toBe("Depends on the job");
    expect(formatDuration(undefined)).toBe("Depends on the job");
    // Zero is not a duration, and "0 minutes" reads as instant.
    expect(formatDuration(0)).toBe("Depends on the job");
  });

  it("rounds older entries into the same vocabulary", () => {
    // Durations typed as raw minutes before the chips existed still have to
    // read as something a person would say.
    expect(formatDuration(90)).toBe("About 2 hours");
    expect(formatDuration(45)).toBe("About 45 minutes");
    expect(formatDuration(300)).toBe("About 5 hours");
  });

  it("counts long jobs in working days, not hours", () => {
    // "About 24 hours" for a three-day job implies someone works through
    // the night.
    expect(formatDuration(1440)).toBe("About 3 days");
  });

  it("never returns a bare number of minutes", () => {
    for (const minutes of [1, 29, 61, 239, 481, 2000]) {
      expect(formatDuration(minutes)).not.toMatch(/^\d+ min/);
    }
  });
});

/**
 * The quote form collects a number and a unit and multiplies before sending.
 * It used a 1440-minute day while this file has always used 480, so a
 * provider entering "5 days" had it stored as 7200 and read back to both
 * sides as "About 15 days". These pin the two definitions together.
 */
describe("the units a quote is entered in", () => {
  it("treats a day as a working day, not a calendar day", () => {
    expect(WORKING_DAY).toBe(480);
  });

  it("round-trips 5 days without inflating it", () => {
    expect(formatDuration(5 * WORKING_DAY)).toBe("About 5 days");
  });

  it("round-trips 1 day as a full day", () => {
    expect(formatDuration(1 * WORKING_DAY)).toBe("A full day");
  });

  it("round-trips 2 days", () => {
    expect(formatDuration(2 * WORKING_DAY)).toBe("Two days");
  });

  it("round-trips hours", () => {
    expect(formatDuration(3 * HOUR)).toBe("About 3 hours");
    expect(formatDuration(1 * HOUR)).toBe("About an hour");
  });

  it("does not read a calendar day as five working days", () => {
    // The exact shape of the bug: 5 x 1440 came back as "About 15 days".
    expect(formatDuration(5 * 1440)).not.toBe("About 5 days");
    expect(formatDuration(5 * WORKING_DAY)).toBe("About 5 days");
  });
});
