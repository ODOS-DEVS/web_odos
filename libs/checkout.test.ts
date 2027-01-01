import { describe, expect, it } from "vitest";
import type { DeliveryQuote } from "@/types/delivery";
import { toOrderDelivery, toOrderItems } from "./checkout";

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

describe("toOrderDelivery", () => {
  const quote = { selected: "economy", shippingAmount: 20 } as DeliveryQuote;
  const address = { street: " 4 Ring Road ", landmark: "opposite Shell", gpsCode: "GA-143-2301", city: "Accra", region: "Greater Accra" };
  const pin = { latitude: 5.6, longitude: -0.18 };
  const shop = { address: "12 Oxford St", city: "Osu", region: "Greater Accra Region" };

  it("sends the quote's own price and choice, priced by distance to the pin", () => {
    expect(toOrderDelivery(quote, address, pin, shop)).toEqual({
      shipping_amount: 20,
      delivery_method: "economy",
      delivery_pricing: "distance",
      address_street: "4 Ring Road",
      address_city: "Accra",
      address_region: "Greater Accra",
      address_landmark: "Opposite Shell",
      address_house_number: null,
      address_area: null,
      address_gps_code: "GA-143-2301",
      address_latitude: 5.6,
      address_longitude: -0.18,
    });
  });

  it("lets the landmark stand in for a street", () => {
    expect(toOrderDelivery(quote, { ...address, street: "", landmark: "Behind Melcom" }, pin, shop)).toMatchObject({
      address_street: "Behind Melcom",
      address_landmark: "Behind Melcom",
    });
  });

  it("carries the shop's address, and no pin, when the shopper collects", () => {
    const collect = { ...quote, selected: "collect", shippingAmount: 0 } as DeliveryQuote;
    expect(toOrderDelivery(collect, { street: "", city: "", region: "" }, pin, shop)).toMatchObject({
      delivery_method: "collect",
      delivery_pricing: "distance",
      address_street: "12 Oxford St",
      address_city: "Osu",
      address_region: "Greater Accra",
      address_latitude: null,
      address_longitude: null,
    });
    // The API refuses an empty address, so a shop we know nothing about still gets one.
    const unknown = toOrderDelivery(collect, { street: "", city: "", region: "" }, null, undefined);
    expect([unknown.address_street, unknown.address_city, unknown.address_region].every(Boolean)).toBe(true);
  });
});
