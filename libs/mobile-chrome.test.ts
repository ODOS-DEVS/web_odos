import { describe, expect, it } from "vitest";
import { activeMobileTab, showHelpLauncher, showMobileTabBar } from "./mobile-chrome";

describe("mobile chrome (UX-010)", () => {
  it("keeps the tab bar off checkout and payment, where Pay must not be covered", () => {
    expect(showMobileTabBar("/checkout")).toBe(false);
    expect(showMobileTabBar("/payment/return")).toBe(false);
    expect(showMobileTabBar("/products/x")).toBe(true);
  });

  it("keeps the tab bar off chat pages, so the message box is never under it (UX-030)", () => {
    expect(showMobileTabBar("/assistant")).toBe(false);
    expect(showMobileTabBar("/stores/kofi-gadgets/chat")).toBe(false);
    expect(showMobileTabBar("/help/chat")).toBe(false);
    expect(showMobileTabBar("/stores/kofi-gadgets")).toBe(true);
    expect(showMobileTabBar("/help")).toBe(true);
    expect(showHelpLauncher("/help/chat")).toBe(false);
  });

  it("hides Help on cart and checkout but keeps it on product pages", () => {
    expect(showHelpLauncher("/cart")).toBe(false);
    expect(showHelpLauncher("/checkout")).toBe(false);
    expect(showHelpLauncher("/stores/abc/chat")).toBe(false);
    expect(showHelpLauncher("/products/x")).toBe(true);
  });

  it("marks the tab for the section the shopper is in", () => {
    expect(activeMobileTab("/")).toBe("home");
    expect(activeMobileTab("/categories/fashion")).toBe("categories");
    expect(activeMobileTab("/cart")).toBe("cart");
    expect(activeMobileTab("/orders/1")).toBe("account");
    expect(activeMobileTab("/products/x")).toBeNull();
  });
});
