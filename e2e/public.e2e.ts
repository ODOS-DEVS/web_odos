import { collectConsoleErrors, expect, settle, test } from "./support/fixtures";
import { cardAction, openSimpleProduct, titleStart } from "./support/shop";
import { discoverPublic } from "./support/discover";

/** Logged-out shopper journeys. No password needed: `pnpm e2e -g public`. */
test.describe("public shopper", () => {
  test("home renders with header, search and products", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    const res = await page.goto("/");
    expect(res?.status()).toBeLessThan(400);
    await settle(page);
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.locator('a[href^="/products/"]').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("browse → product → add to cart → cart → checkout gate", async ({ page }) => {
    const name = await openSimpleProduct(page);
    await page.getByRole("button", { name: "Add to cart", exact: true }).first().click();
    await page.goto("/cart");
    await settle(page);
    await expect(page.getByText(new RegExp(titleStart(name))).first()).toBeVisible();
    // Guests are sent to log in before checkout; signed-in shoppers land on /checkout.
    const checkout = page.getByRole("link", { name: /^(Go to checkout|Checkout)$/ }).first();
    await expect(checkout).toBeVisible();
    await checkout.click();
    await page.waitForURL(/\/(login|checkout)/);
  });

  test("services: filter by trade, sort, open a service", async ({ page }) => {
    await page.goto("/services");
    await settle(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const trades = page.getByRole("navigation", { name: "Browse by trade" });
    const trade = trades.getByRole("button").nth(1);
    const tradeName = (await trade.innerText()).trim();
    await trade.click();
    await expect(page.getByRole("heading", { level: 2, name: tradeName })).toBeVisible();
    await trades.getByRole("button", { name: "All services" }).click();
    const sort = page.getByRole("combobox", { name: "Sort by" });
    await sort.selectOption({ label: "Best rated" });
    await expect(sort.locator("option:checked")).toHaveText("Best rated");
    const first = page.locator('main a[href^="/services/svc"]').first();
    await expect(first).toBeVisible();
    await first.click();
    await page.waitForURL(/\/services\/svc/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("resources: hub → article → search", async ({ page }) => {
    await page.goto("/resources");
    await settle(page);
    await expect(page.getByRole("heading", { level: 1, name: "Resources" })).toBeVisible();
    const article = page.getByRole("region", { name: "Start here" }).getByRole("link").first();
    await article.click();
    await page.waitForURL(/\/resources\/[^/?]+$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.goto("/resources");
    const search = page.getByRole("searchbox", { name: "Search resources" });
    await search.fill("order");
    await search.press("Enter");
    await page.waitForURL(/\/resources\/search\?q=order/);
    await settle(page);
    await expect(page.locator('main a[href^="/resources/"]').first()).toBeVisible();
  });

  test("wishlist toggle (guest, browser-local)", async ({ page }) => {
    await page.goto("/products");
    await settle(page);
    const firstSavable = page.locator("article").filter({ has: page.getByRole("button", { name: /^Save / }) }).first();
    const title = (await firstSavable.getByRole("heading", { level: 3 }).innerText()).trim();
    // Pin the card by its title: once saved it no longer matches the "has a Save button" filter.
    const card = page.locator("article").filter({ has: page.getByRole("heading", { level: 3, name: title, exact: true }) }).first();
    await cardAction(card, `Save ${title}`);
    await expect(card.getByRole("button", { name: `Remove ${title} from saved` })).toBeAttached();
    await page.goto("/wishlist");
    await settle(page);
    await expect(page.getByText(new RegExp(titleStart(title))).first()).toBeVisible();
    await page.goto("/products");
    await settle(page);
    const again = page.locator("article").filter({ has: page.getByRole("heading", { level: 3, name: title, exact: true }) }).first();
    await cardAction(again, `Remove ${title} from saved`);
    await expect(again.getByRole("button", { name: `Save ${title}` })).toBeAttached();
  });

  test("login and signup pages render", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  });

  test("dynamic detail pages resolve (product, store, category, service, resource)", async ({ page }) => {
    const ids = await discoverPublic();
    const paths = [
      ids.product && `/products/${ids.product}`,
      ids.store && `/stores/${ids.store}`,
      ids.category && `/categories/${ids.category}`,
      ids.service && `/services/${ids.service}`,
      ids.resource && `/resources/${ids.resource}`,
    ].filter(Boolean) as string[];
    expect(paths.length).toBeGreaterThanOrEqual(4);
    for (const path of paths) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBeLessThan(400);
      await expect(page.locator("main"), path).toBeVisible();
    }
  });
});
