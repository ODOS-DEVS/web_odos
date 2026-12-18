import { describe, expect, it } from "vitest";
import { DURATION_CHOICES, formatDuration } from "./service-duration";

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
