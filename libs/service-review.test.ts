import { describe, expect, it } from "vitest";
import { editTriggersReview, photoTriggersReview } from "./service-review";

const base = { title: "Deep clean", summary: "Whole house", description: "", categoryId: "c1" };

describe("editTriggersReview", () => {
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
