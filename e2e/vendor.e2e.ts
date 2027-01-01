import { as, collectConsoleErrors, expect, settle } from "./support/fixtures";

/** Seller Center as user10 (owns "Dimar Beauty Hub"). */
const test = as("vendor");

test.describe("vendor", () => {
  test("dashboard KPIs; switching period does not reload the page", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto("/seller");
    await settle(page);
    expect(new URL(page.url()).pathname).toBe("/seller");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const period = page.getByRole("tablist", { name: "Period" });
    await expect(period).toBeVisible();
    await page.evaluate(() => ((window as unknown as { __e2e: number }).__e2e = 1));
    for (const label of ["7 days", "90 days", "30 days"]) {
      await period.getByRole("tab", { name: label }).click();
      await expect(period.getByRole("tab", { name: label })).toHaveAttribute("aria-selected", "true");
    }
    expect(await page.evaluate(() => (window as unknown as { __e2e?: number }).__e2e)).toBe(1);
    expect(errors).toEqual([]);
  });

  test("orders: queue filters, search, open an order", async ({ page }) => {
    await page.goto("/seller/orders");
    await settle(page);
    const queue = page.getByRole("tablist", { name: "Order queue" });
    await expect(queue).toBeVisible();
    const tabs = queue.getByRole("tab");
    const count = await tabs.count();
    for (let i = 0; i < count; i++) {
      await tabs.nth(i).click();
      await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
    }
    await tabs.first().click();
    await settle(page, 4_000);
    const order = page.locator('main a[href^="/seller/orders/"]').first();
    test.skip(!(await order.isVisible()), "store has no orders");
    await order.click();
    await page.waitForURL(/\/seller\/orders\/[^/]+$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.goto("/seller/orders");
    await page.getByRole("searchbox", { name: "Search orders" }).or(page.getByLabel("Search orders")).first().fill("zzzz-no-match");
    await settle(page, 4_000);
  });

  test("products list", async ({ page }) => {
    await page.goto("/seller/products");
    await settle(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('main a[href^="/seller/products/"]').first()).toBeVisible();
  });
});
