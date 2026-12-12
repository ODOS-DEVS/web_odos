import { describe, expect, it } from "vitest";
import { normaliseVendorStatus, vendorStatusCopy, type VendorStatus } from "./vendor-status";

const ALL: VendorStatus[] = ["not_applied", "pending", "approved", "rejected", "suspended"];

describe("normaliseVendorStatus", () => {
  it("maps every status the API can send", () => {
    expect(normaliseVendorStatus("none")).toBe("not_applied");
    expect(normaliseVendorStatus("pending")).toBe("pending");
    expect(normaliseVendorStatus("under_review")).toBe("pending");
    expect(normaliseVendorStatus("approved")).toBe("approved");
    expect(normaliseVendorStatus("rejected")).toBe("rejected");
    expect(normaliseVendorStatus("suspended")).toBe("suspended");
  });

  it("keeps suspended distinct from never-applied", () => {
    // The bug this module exists for: a four-state model collapsed `suspended`
    // into `none`, so a suspended vendor was shown "Not Applied" and a blank form.
    expect(normaliseVendorStatus("suspended")).not.toBe(normaliseVendorStatus("none"));
  });

  it("is forgiving about casing and padding, since this crosses the wire", () => {
    expect(normaliseVendorStatus(" SUSPENDED ")).toBe("suspended");
  });

  it("grants nothing for a status it has never heard of", () => {
    for (const unknown of ["", null, undefined, "banana", "under-review"]) {
      expect(normaliseVendorStatus(unknown)).toBe("not_applied");
    }
    expect(vendorStatusCopy(normaliseVendorStatus("banana")).action?.href).not.toBe("/seller");
  });
});

describe("vendorStatusCopy", () => {
  it("covers every status with real copy", () => {
    for (const status of ALL) {
      const copy = vendorStatusCopy(status);
      expect(copy.heading.length, status).toBeGreaterThan(0);
      expect(copy.body.length, status).toBeGreaterThan(0);
      expect(copy.label.length, status).toBeGreaterThan(0);
    }
  });

  it("never heads one thing while the body says another", () => {
    // The reported bug verbatim: "still being reviewed" over a body about suspension.
    const suspended = vendorStatusCopy("suspended");
    expect(suspended.heading.toLowerCase()).toContain("suspended");
    expect(suspended.heading.toLowerCase()).not.toContain("review");
    expect(vendorStatusCopy("pending").heading.toLowerCase()).toContain("review");
  });

  it("only lets an approved vendor into the Seller Center", () => {
    for (const status of ALL) {
      const href = vendorStatusCopy(status).action?.href;
      expect(href === "/seller", status).toBe(status === "approved");
    }
  });

  it("sends a suspended vendor to support, not back to the form", () => {
    const copy = vendorStatusCopy("suspended");
    expect(copy.action).toEqual({ href: "/help", label: "Contact support" });
    expect(copy.canApply).toBe(false);
  });

  it("offers the form only where applying is the next step", () => {
    expect(vendorStatusCopy("not_applied").canApply).toBe(true);
    expect(vendorStatusCopy("rejected").canApply).toBe(true);
    expect(vendorStatusCopy("pending").canApply).toBe(false);
    expect(vendorStatusCopy("approved").canApply).toBe(false);
    expect(vendorStatusCopy("suspended").canApply).toBe(false);
  });

  it("shows a submitted application back to anyone who has one", () => {
    expect(vendorStatusCopy("not_applied").hasApplication).toBe(false);
    for (const status of ["pending", "approved", "rejected", "suspended"] as VendorStatus[]) {
      expect(vendorStatusCopy(status).hasApplication, status).toBe(true);
    }
  });

  it("tells a waiting applicant when they applied", () => {
    const copy = vendorStatusCopy("pending", { submittedAt: "2026-11-03T09:30:00Z" });
    expect(copy.body).toContain("3 November 2026");
  });

  it("does not print a broken date when the timestamp is unusable", () => {
    for (const bad of [null, undefined, "", "not-a-date"]) {
      const body = vendorStatusCopy("pending", { submittedAt: bad }).body;
      expect(body).toContain("We have your application");
      expect(body).not.toContain("Invalid Date");
      expect(body).not.toContain("NaN");
    }
  });

  it("uses an admin's note when there is one", () => {
    const copy = vendorStatusCopy("rejected", { reason: "Your certificate was unreadable." });
    expect(copy.body).toContain("Your certificate was unreadable.");
  });

  it("never claims a reason exists when none was left", () => {
    // Suspension stores no reason anywhere in the backend, so this is the path
    // a real suspended vendor always takes. It must not imply a note is waiting.
    for (const blank of [null, undefined, "", "   "]) {
      const body = vendorStatusCopy("suspended", { reason: blank }).body;
      expect(body).not.toMatch(/\bnull\b|\bundefined\b/);
      expect(body.toLowerCase()).toContain("contact support");
    }
    expect(vendorStatusCopy("rejected", { reason: "  " }).body).toContain("did not leave a note");
  });
});
