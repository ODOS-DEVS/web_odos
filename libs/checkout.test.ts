import { describe, expect, it } from "vitest";
import { toOrderItems } from "./checkout";

// Mirrors the required fields of the API's `OrderItemCreate`
// (ODOS_MOBILE_BACKEND/app/schemas/order.py), which both POST /orders and
// POST /vouchers/preview validate their items against.
const REQUIRED = ["product_id", "title", "quantity", "unit_price"] as const;

const line = {
  key: "p1|M|Red",
  productId: "vendor-product-1",
  storeId: "store-1",
  name: "Kente Stole",
  price: 150.5,
  imageUrl: null,
  quantity: 2,
  size: "M",
  color: "Red",
  stock: 5,
};

describe("toOrderItems", () => {
  it("sends every field the API requires, so voucher previews validate", () => {
    const [item] = toOrderItems([line]);
    for (const key of REQUIRED) expect(item[key]).toBeDefined();
    expect(item.title.length).toBeGreaterThan(0);
    expect(item).toMatchObject({ selected_size: "M", selected_color: "Red", unit_price: 150.5 });
  });

  it("uses the agreed price where the shopper negotiated one", () => {
    const [item] = toOrderItems([{ ...line, negotiatedUnitPrice: 120 }]);
    expect(item.unit_price).toBe(120);
  });
});
