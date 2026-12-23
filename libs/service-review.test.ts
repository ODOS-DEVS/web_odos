import { describe, expect, it } from "vitest";
import { editTriggersReview, menuEditTriggersReview, photoTriggersReview } from "./service-review";

const base = { title: "Deep clean", summary: "Whole house", description: "", categoryId: "c1", serviceAreas: "Accra" };

describe("editTriggersReview", () => {
  it("flags a service-area change (D24)", () => {
    expect(editTriggersReview("active", base, { ...base, serviceAreas: "Accra, PAY CASH ONLY" })).toBe(true);
  });

  it("flags a wording or category change on a live listing", () => {
    expect(editTriggersReview("active", base, { ...base, title: "Deep clean + windows" })).toBe(true);
    expect(editTriggersReview("paused", base, { ...base, categoryId: "c2" })).toBe(true);
  });

  it("ignores whitespace-only edits and unchanged forms", () => {
    expect(editTriggersReview("active", base, { ...base, title: " Deep clean " })).toBe(false);
    expect(editTriggersReview("active", base, base)).toBe(false);
  });

  it("does not warn for a draft or a listing already in review", () => {
    expect(editTriggersReview("pending_review", base, { ...base, title: "New" })).toBe(false);
    expect(editTriggersReview("draft", base, { ...base, title: "New" })).toBe(false);
  });
});

describe("photoTriggersReview", () => {
  it("is true only for live or paused listings", () => {
    expect(photoTriggersReview("active")).toBe(true);
    expect(photoTriggersReview("pending_review")).toBe(false);
  });
});

describe("menuEditTriggersReview (D18)", () => {
  const pkg = { name: "Knotless — medium", inclusions: ["Hair included", "Wash"] };
  it("flags a new package or add-on on a live listing", () => {
    expect(menuEditTriggersReview("active", null, pkg)).toBe(true);
    expect(menuEditTriggersReview("paused", null, { name: "Hair treatment" })).toBe(true);
  });
  it("flags name or inclusion changes, not price-only saves", () => {
    expect(menuEditTriggersReview("active", pkg, { ...pkg, inclusions: ["Hair included", "Wash", "Edges"] })).toBe(true);
    expect(menuEditTriggersReview("active", pkg, { ...pkg, name: "Knotless — long" })).toBe(true);
    expect(menuEditTriggersReview("active", pkg, { ...pkg, inclusions: ["Hair included ", "Wash", ""] })).toBe(false);
  });
  it("never flags a listing that isn't live", () => {
    expect(menuEditTriggersReview("draft", null, pkg)).toBe(false);
    expect(menuEditTriggersReview("pending_review", pkg, { ...pkg, name: "x" })).toBe(false);
  });
});
