import { describe, expect, it } from "vitest";
import { returnStatusCopy } from "./return-status";

describe("returnStatusCopy (UX-032)", () => {
  it("names a fresh request instead of showing an empty pill", () => {
    expect(returnStatusCopy("requested")).toMatchObject({ label: "Requested", tone: "warning" });
  });

  it("covers every status the API can move a request through", () => {
    for (const s of ["requested", "under_review", "approved", "awaiting_return", "received", "refunded", "exchanged", "rejected"]) {
      expect(returnStatusCopy(s).label).not.toBe("");
      expect(returnStatusCopy(s).tone).not.toBe("neutral");
    }
  });

  it("shows an unknown status as words", () => {
    expect(returnStatusCopy("on_hold")).toMatchObject({ label: "On hold", tone: "neutral" });
    expect(returnStatusCopy("")).toMatchObject({ label: "Submitted" });
  });
});
