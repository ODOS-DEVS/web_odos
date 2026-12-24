import { describe, expect, it } from "vitest";
import {
  describeFilters,
  filtersFromParams,
  findSavedSearch,
  isSavable,
  normaliseQuery,
  savedSearchHref,
  savedSearchKey,
  savedSearchTitle,
} from "./saved-search";
import type { SavedSearch } from "@/types/shopper-alerts";

const money = (n: number) => `GH₵${n}`;

const saved = (over: Partial<SavedSearch> = {}): SavedSearch => ({
  id: "s1",
  name: null,
  query: "earbuds",
  scope: "products",
  filters: {},
  alertsEnabled: true,
  lastNotifiedAt: null,
  createdAt: "2026-12-01T00:00:00Z",
  ...over,
});

describe("filtersFromParams", () => {
  it("keeps only the saved-search keys, trimmed and sorted", () => {
    const params = new URLSearchParams("q=buds&page=3&max_price=300&category=%20electronics%20&store=");
    expect(filtersFromParams(params)).toEqual({ category: "electronics", max_price: "300" });
    expect(Object.keys(filtersFromParams(params))).toEqual(["category", "max_price"]);
  });

  it("reads a Next searchParams record and the services keys", () => {
    expect(filtersFromParams({ city: ["Accra", "Tema"], category: "x" }, "services")).toEqual({ city: "Accra" });
  });
});

describe("saved search identity", () => {
  it("matches the API's de-duplication: case, spacing and filter order do not matter", () => {
    expect(savedSearchKey("products", "  Wireless   Earbuds ", { b: "2", a: "1" })).toBe(
      savedSearchKey("products", "wireless earbuds", { a: "1", b: "2" }),
    );
    expect(savedSearchKey("products", "x", {})).not.toBe(savedSearchKey("services", "x", {}));
  });

  it("finds an existing save", () => {
    const rows = [saved({ filters: { max_price: "300" } })];
    expect(findSavedSearch(rows, "products", "Earbuds", { max_price: "300" })?.id).toBe("s1");
    expect(findSavedSearch(rows, "products", "earbuds", {})).toBeUndefined();
    expect(findSavedSearch(undefined, "products", "earbuds", {})).toBeUndefined();
  });

  it("needs a query or a filter", () => {
    expect(isSavable("  ", {})).toBe(false);
    expect(isSavable("", { category: "x" })).toBe(true);
    expect(normaliseQuery("  a   b ")).toBe("a b");
  });
});

describe("savedSearchHref", () => {
  it("rebuilds the results URL, dropping unknown keys", () => {
    expect(savedSearchHref(saved({ filters: { category: "audio", evil: "1" } }))).toBe("/products?q=earbuds&category=audio");
    expect(savedSearchHref(saved({ scope: "services", query: "", filters: { city: "Accra" } }))).toBe("/services?city=Accra");
    expect(savedSearchHref(saved({ query: "", filters: {} }))).toBe("/products");
  });
});

describe("describing a saved search", () => {
  it("turns filters into short phrases", () => {
    expect(
      describeFilters({ category: "home-audio", max_price: "300", free: "1", sort: "price_low", tag: "new" }, money),
    ).toEqual(["Category: Home audio", "Up to GH₵300", "Free delivery", "Sorted by price, low to high", "New arrivals"]);
    expect(describeFilters({ max_price: "abc", unknown: "x" }, money)).toEqual([]);
  });

  it("titles by name, then query, then scope", () => {
    expect(savedSearchTitle(saved({ name: "Buds" }))).toBe("Buds");
    expect(savedSearchTitle(saved())).toBe("“earbuds”");
    expect(savedSearchTitle(saved({ query: "", scope: "services" }))).toBe("All services");
  });
});
