import { describe, expect, it } from "vitest";
import type { TrackingEvent } from "@/types/order";
import { stepEvidence } from "./orders";

const event = (status: string, packageId: string | null, at: string): TrackingEvent => ({ at, label: status, status, actorRole: "vendor", packageId });
const pkg = { id: "a", dispatchedAt: null, deliveredAt: null };

describe("a package's steps", () => {
  it("counts only what happened to that package", () => {
    const events = [event("confirmed", "b", "2026-12-29T08:00:00Z"), event("confirmed", "a", "2026-12-29T09:00:00Z"), event("processing", "b", "2026-12-29T10:00:00Z")];
    expect(stepEvidence(pkg, events, { packageCount: 2 }).map((step) => step?.at ?? null)).toEqual(["2026-12-29T09:00:00Z", null, null, null]);
  });

  it("gives an entry that names no package to the only one there is", () => {
    const events = [event("confirmed", null, "2026-12-29T09:00:00Z")];
    expect(stepEvidence(pkg, events, { packageCount: 1 })[0]?.at).toBe("2026-12-29T09:00:00Z");
    expect(stepEvidence(pkg, events, { packageCount: 2 })[0]).toBeNull();
  });
});
