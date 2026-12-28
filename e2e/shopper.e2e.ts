import { as, collectConsoleErrors, expect, settle, test as base } from "./support/fixtures";
import { HAS_PASSWORD, PASSWORD, PLACE_ORDER } from "./support/env";
import { cardAction, openSimpleProduct, titleStart } from "./support/shop";

/** Signed-in shopper (user2 by default; E2E_SHOPPER_EMAIL to change). */
const test = as("shopper");

test.describe("shopper", () => {
  test("product → cart → checkout shows steps and summary", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    const name = await openSimpleProduct(page);
    await page.getByRole("button", { name: "Add to cart", exact: true }).first().click();
    await page.goto("/cart");
    await settle(page);
    await expect(page.getByText(new RegExp(titleStart(name))).first()).toBeVisible();
    await page.getByRole("link", { name: /^(Go to checkout|Checkout)$/ }).first().click();
    await page.waitForURL(/\/checkout$/);
    await settle(page);
    for (const step of ["Delivery address", "Delivery speed", "Payment"]) {
      await expect(page.getByRole("heading", { level: 2, name: step })).toBeVisible();
    }
    await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
    // Phones also have a sticky Pay bar; either visible Pay button will do.
    await expect(page.getByRole("button", { name: /^Pay/ }).filter({ visible: true }).first()).toBeVisible();
    expect(errors).toEqual([]);

    if (!PLACE_ORDER) {
      // Leave the cart as we found it: remove the line we added.
      await page.goto("/cart");
      await page.getByRole("button", { name: new RegExp(`^Remove( ${titleStart(name)})?`) }).first().click();
      return;
    }

    // ---- Opt-in (E2E_PLACE_ORDER=1): pay with the ODOS wallet if it covers this tiny order. ----
    const wallet = page.getByRole("radio", { name: /ODOS Wallet/ });
    test.skip(!(await wallet.isVisible()) || (await wallet.isDisabled()), "ODOS wallet missing or short — not paying");
    await wallet.check();
    const pay = page.getByRole("button", { name: /^Pay from wallet/ }).filter({ visible: true }).first();
    await expect(pay).toBeEnabled({ timeout: 20_000 });
    const label = await pay.innerText();
    const amount = Number(label.replace(/[^0-9.]/g, ""));
    test.skip(!(amount > 0 && amount <= 100), `refusing to pay ${label} — keep test orders tiny`);
    await pay.click();
    await page.waitForURL(/\/(checkout\/success|orders\/)/, { timeout: 60_000 });
    await page.goto("/orders");
    await settle(page);
    await expect(page.locator('a[href^="/orders/"]').first()).toBeVisible();
  });

  test("orders list and an order", async ({ page }) => {
    await page.goto("/orders");
    await settle(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const order = page.locator('main a[href^="/orders/"]').first();
    test.skip(!(await order.isVisible()), "this shopper has no orders yet");
    await order.click();
    await page.waitForURL(/\/orders\/[^/]+$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("account, notifications and wishlist pages load", async ({ page }) => {
    for (const path of ["/account", "/account?tab=wallet", "/notifications", "/wishlist", "/returns"]) {
      await page.goto(path);
      await settle(page);
      expect(new URL(page.url()).pathname, `${path} should not bounce to login`).not.toBe("/login");
      await expect(page.locator("main")).toBeVisible();
    }
  });

  test("wishlist toggle (server wishlist)", async ({ page }) => {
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
});

/** Fresh login → logout with a separate account, so the saved shopper session stays valid. */
base.describe("shopper auth", () => {
  base.skip(!HAS_PASSWORD, "ODOS_E2E_PASSWORD not set");
  base("login and logout", async ({ page }) => {
    const email = process.env.E2E_LOGOUT_EMAIL ?? "user3@staging.odos.market";
    await page.goto("/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(PASSWORD);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("odos-session"))).not.toBeNull();
    await page.goto("/");
    await page.locator("summary[aria-label^='Account menu']").first().click();
    await page.getByRole("button", { name: "Log out" }).first().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Log out" }).click();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("odos-session"))).toBeNull();
  });
});
