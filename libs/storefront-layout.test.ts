import { describe, expect, it } from "vitest";
import { storefrontLayout } from "./storefront-layout";

describe("storefrontLayout", () => {
  it("shows a services-only provider its services, with no empty product grid or delivery card", () => {
    const layout = storefrontLayout({ offerings: ["services"], productCount: 0, serviceCount: 3, productsPending: false });
    expect(layout).toEqual({ showProducts: false, showTabs: false, showDelivery: false, servicesOnly: true });
  });

  it("does not flash a product skeleton for a services-only provider while products load", () => {
    const layout = storefrontLayout({ offerings: ["services"], productCount: 0, serviceCount: 0, productsPending: true });
    expect(layout.showProducts).toBe(false);
    expect(layout.servicesOnly).toBe(true);
  });

  it("keeps the honest empty state for a product shop with nothing listed", () => {
    const layout = storefrontLayout({ offerings: ["products"], productCount: 0, serviceCount: 0, productsPending: false });
    expect(layout.showProducts).toBe(true);
    expect(layout.showDelivery).toBe(true);
    expect(layout.servicesOnly).toBe(false);
  });

  it("offers tabs only when both sides have listings", () => {
    const both = storefrontLayout({ offerings: ["products", "services"], productCount: 4, serviceCount: 1, productsPending: false });
    expect(both.showTabs).toBe(true);
    expect(both.showProducts).toBe(true);
    expect(both.showDelivery).toBe(true);
  });

  it("leads with services when a hybrid business has listed no products yet", () => {
    const layout = storefrontLayout({ offerings: ["products", "services"], productCount: 0, serviceCount: 1, productsPending: false });
    expect(layout.showProducts).toBe(false);
    expect(layout.servicesOnly).toBe(true);
  });
});
