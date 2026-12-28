import { describe, expect, it } from "vitest";
import { VENDOR_NAV, vendorNavItemFor, visibleVendorNav } from "./vendor-nav";

/**
 * The seller centre hides what a business does not do, and `VendorSectionGuard`
 * refuses the pages behind it. Both are wanted. Together they produced a trap:
 * the guard's refusal screen offers "Start offering services", which points at
 * `/seller/services` -- a page the guard was itself refusing. The button
 * returned you to the button, and the panel that actually switches services on
 * never rendered. The opt-in existed and no vendor could reach it.
 */

const PRODUCTS_ONLY = ["products"] as const;
const SERVICES_ONLY = ["services"] as const;

function hrefs(offerings: readonly string[]) {
  return visibleVendorNav(offerings as never).flatMap((g) => g.items.map((i) => i.href));
}

describe("what the sidebar shows", () => {
  it("hides the services pages from a shop that only sells products", () => {
    const visible = hrefs(PRODUCTS_ONLY);
    expect(visible).not.toContain("/seller/services");
    expect(visible).not.toContain("/seller/bookings");
    expect(visible).toContain("/seller/products");
  });

  it("hides the product pages from a shop that only offers services", () => {
    const visible = hrefs(SERVICES_ONLY);
    expect(visible).not.toContain("/seller/products");
    expect(visible).toContain("/seller/services");
  });

  it("treats a store that never answered as products-only", () => {
    // Every shop predating business types has `{products}`, by design: no
    // existing shop was silently turned into a service provider.
    expect(hrefs([])).toEqual(hrefs(PRODUCTS_ONLY));
  });
});

describe("the escape hatch out of a refusal", () => {
  /**
   * The guard renders "Start offering services" linking to `/seller/services`.
   * If that destination is itself guarded, the link is a loop.
   */
  const ESCAPE_HATCH = "/seller/services";

  it("sends a refused vendor to a page the guard will actually let them see", () => {
    const destination = vendorNavItemFor(ESCAPE_HATCH);
    expect(destination).toBeDefined();
    expect(destination?.selfGuards).toBe(true);
  });

  it("keeps the pages that genuinely have nothing to show behind the guard", () => {
    // These are not opt-in surfaces -- a shop without services has no bookings
    // and no team, and showing empty tables would read as an answer.
    expect(vendorNavItemFor("/seller/bookings")?.selfGuards).toBeFalsy();
    expect(vendorNavItemFor("/seller/team")?.selfGuards).toBeFalsy();
  });

  it("exempts a page only where the page can answer for itself", () => {
    // A blanket exemption would defeat the guard. Exactly one page opts out,
    // and it is the one that owns the switch.
    const exempt = VENDOR_NAV.flatMap((g) => g.items).filter((i) => i.selfGuards);
    expect(exempt.map((i) => i.href)).toEqual([ESCAPE_HATCH]);
  });

  it("only exempts a page that is gated in the first place", () => {
    // `selfGuards` on an ungated page would be meaningless, and would hide a
    // mistake in the nav data rather than fail here.
    for (const item of VENDOR_NAV.flatMap((g) => g.items).filter((i) => i.selfGuards)) {
      expect(item.requires).toBeDefined();
    }
  });
});
