import { describe, expect, it } from "vitest";
import { shelf, shelfCount } from "./home-rows";

describe("shelfCount", () => {
  it("shows all eight when there are eight or more", () => {
    expect(shelfCount(8)).toBe(8);
    expect(shelfCount(20)).toBe(8);
  });

  it("shows one row of four when there are fewer than eight", () => {
    expect(shelfCount(7)).toBe(4);
    expect(shelfCount(5)).toBe(4);
    expect(shelfCount(4)).toBe(4);
  });

  it("shows what exists below four rather than padding", () => {
    expect(shelfCount(3)).toBe(3);
    expect(shelfCount(0)).toBe(0);
  });

  it("lets an administrator's limit lower the shelf, never raise it", () => {
    expect(shelfCount(20, 6)).toBe(4);
    expect(shelfCount(20, 2)).toBe(2);
    expect(shelfCount(20, 12)).toBe(8);
  });

  it("slices the items it counts", () => {
    expect(shelf([1, 2, 3, 4, 5, 6])).toEqual([1, 2, 3, 4]);
  });
});
