import { describe, expect, it } from "vitest";
import { heroCategorySlugs, pickHeroPhoto } from "./hero-photos";

const owned = (src: string) => src.startsWith("https://media.example/");

describe("pickHeroPhoto (UX-003)", () => {
  it("skips listings without a photo, and photos the site won't show", () => {
    expect(
      pickHeroPhoto(
        [
          { name: "No photo", images: [] },
          { name: "Stock photo", images: ["https://stock.example/a.jpg"] },
          { name: "Kente stole", images: ["https://stock.example/b.jpg", "https://media.example/kente.jpg"] },
        ],
        owned,
      ),
    ).toEqual({ src: "https://media.example/kente.jpg", alt: "Kente stole" });
  });

  it("gives null so the tile sets the category name in type, never initials", () => {
    expect(pickHeroPhoto([{ name: "x", images: [] }], owned)).toBeNull();
  });
});

describe("heroCategorySlugs", () => {
  it("matches the stocked-categories rule: counted need stock, unanswered probes count", () => {
    const cats = [
      { slug: "books", productCount: 0 },
      { slug: "fashion", productCount: 12 },
      { slug: "food", productCount: null },
      { slug: "tools", productCount: null },
      { slug: "phones", productCount: 3 },
    ];
    expect(heroCategorySlugs(cats, (slug) => (slug === "food" ? false : undefined))).toEqual(["fashion", "tools", "phones"]);
  });
});
