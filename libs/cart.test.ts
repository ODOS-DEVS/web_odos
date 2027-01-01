import { describe, expect, it } from "vitest";
import type { CartLine } from "@/types/cart";
import type { Product } from "@/types/catalog";
import { groupLines, refreshLines } from "./cart";

const line: CartLine = {
  key: "p1||",
  productId: "p1",
  storeId: "s1",
  name: "Kente Stole",
  price: 100,
  imageUrl: null,
  quantity: 3,
  size: null,
  color: null,
  stock: 5,
};
const product = (price: number, stock: number) => ({ id: "p1", price, stock }) as Product;

describe("refreshLines", () => {
  it("leaves an unchanged cart as it is", () => {
    const lines = [line];
    expect(refreshLines(lines, [product(100, 5)])).toEqual({ lines, notes: {} });
    expect(refreshLines(lines, []).lines).toBe(lines);
  });

  it("takes the new price and says so", () => {
    const { lines, notes } = refreshLines([line], [product(120, 5)]);
    expect(lines[0]).toMatchObject({ price: 120, quantity: 3 });
    expect(notes[line.key]).toMatch(/^Price changed from .*100.* to .*120/);
  });

  it("lowers the quantity to what is left", () => {
    const { lines, notes } = refreshLines([line], [product(100, 2)]);
    expect(lines[0]).toMatchObject({ stock: 2, quantity: 2 });
    expect(notes[line.key]).toBe("Only 2 left, so we changed the quantity.");
  });

  it("says nothing about the list price of a line with an agreed price", () => {
    const { lines, notes } = refreshLines([{ ...line, negotiatedUnitPrice: 80 }], [product(120, 5)]);
    expect(lines[0]).toMatchObject({ price: 120, negotiatedUnitPrice: 80 });
    expect(notes).toEqual({});
  });
});

describe("groupLines", () => {
  it("adds up a shop's part at the agreed price", () => {
    expect(groupLines([{ ...line, negotiatedUnitPrice: 80 }], new Map())[0].subtotal).toBe(240);
  });
});
