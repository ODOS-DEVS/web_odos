import { describe, expect, it } from "vitest";
import type { DeliveryQuoteRead } from "@/types/api";
import { awaitsPin, groupByVisit, quotedShipping, quoteVisits, toDeliveryQuote, visitsNote, visitsSentence } from "./delivery-quote";

const pkg = (name: string, trip: number | null, fee = 10) => ({
  store_id: name,
  store_name: name,
  items_subtotal: 100,
  delivery_fee: fee,
  fee_waived: false,
  free_threshold: 0,
  trip,
});

const wire = (over: Partial<DeliveryQuoteRead> = {}) =>
  ({
    options: [
      { id: "economy", title: "Day delivery", subtitle: "Brought to your door", eta: "Tomorrow, 2pm to 7pm", amount: 20, available: true },
      { id: "same_day", title: "Fast delivery", subtitle: "Heavy rain", eta: "", amount: 34, available: false, unavailable_reason: "Heavy rain" },
    ],
    selected_method: "economy",
    shipping_amount: 20,
    free_shipping_threshold: 0,
    amount_to_free_shipping: null,
    same_day_cutoff_passed: false,
    packages: [pkg("Adom_fabrics", 1), pkg("Kofi Shoes", 1)],
    pricing: "distance",
    needs_pin: false,
    ...over,
  }) as unknown as DeliveryQuoteRead;

describe("toDeliveryQuote", () => {
  it("keeps the server's words, prices and reasons", () => {
    const quote = toDeliveryQuote(wire());
    expect(quote).toMatchObject({ selected: "economy", shippingAmount: 20, byDistance: true, needsPin: false });
    expect(quote.options[0]).toMatchObject({ title: "Day delivery", eta: "Tomorrow, 2pm to 7pm", amount: 20, unavailableReason: null });
    expect(quote.options[1]).toMatchObject({ available: false, unavailableReason: "Heavy rain" });
  });

  it("reads an older answer as flat prices that need no pin", () => {
    const quote = toDeliveryQuote(wire({ pricing: undefined, needs_pin: undefined, packages: [{ ...pkg("A", null), trip: undefined }] }));
    expect(quote).toMatchObject({ byDistance: false, needsPin: false });
    expect(quote.packages[0].trip).toBeNull();
  });
});

describe("the delivery price", () => {
  it("is the quote's own, and unknown while the pin is missing", () => {
    expect(quotedShipping(undefined)).toBeNull();
    expect(quotedShipping(toDeliveryQuote(wire()))).toBe(20);
    expect(quotedShipping(toDeliveryQuote(wire({ needs_pin: true })))).toBeNull();
  });

  it("needs no pin when the shopper collects", () => {
    const quote = toDeliveryQuote(wire({ needs_pin: true, selected_method: "collect", shipping_amount: 0 }));
    expect(awaitsPin(quote)).toBe(false);
    expect(quotedShipping(quote)).toBe(0);
  });
});

describe("visits", () => {
  const visits = (...packages: ReturnType<typeof pkg>[]) => quoteVisits(toDeliveryQuote(wire({ packages })));

  it("puts packages of one trip together and leaves the others alone", () => {
    const grouped = groupByVisit(["a1", "b", "a2", "c"], (id) => (id.startsWith("a") ? 1 : null));
    expect(grouped).toEqual([["a1", "a2"], ["b"], ["c"]]);
  });

  it("names the shops that arrive together", () => {
    expect(visitsSentence(visits(pkg("Adom Fabrics", 1), pkg("Kofi Shoes", 1)))).toBe(
      "Adom Fabrics and Kofi Shoes arrive together, in one visit.",
    );
  });

  it("counts the visits when they don't", () => {
    expect(visitsSentence(visits(pkg("A", 1), pkg("B", 1), pkg("C", null)))).toBe("Your order arrives in 2 visits.");
    expect(visitsSentence(visits(pkg("A", null)))).toBeNull();
  });

  it("keeps the summary line short", () => {
    expect(visitsNote(1, 1)).toBe("From 1 shop");
    expect(visitsNote(2, 1)).toBe("2 shops, in one visit");
    expect(visitsNote(3, 2)).toBe("3 shops, 2 visits");
  });
});
