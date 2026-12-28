import { expect, type Locator, type Page } from "@playwright/test";
import { settle } from "./fixtures";

/** Product cards whose quick "Add … to cart" action exists — i.e. in stock and no size/colour to pick. */
export async function openSimpleProduct(page: Page): Promise<string> {
  await page.goto("/products");
  await settle(page);
  const card = page
    .locator("article")
    .filter({ has: page.getByRole("button", { name: /^Add .+ to cart$/ }) })
    .first();
  await expect(card, "a simple in-stock product on /products").toBeVisible();
  const link = card.getByRole("heading", { level: 3 }).getByRole("link");
  const name = (await link.innerText()).trim();
  await link.click();
  await page.waitForURL(/\/products\/[^/]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  return name;
}

/** Card-level button that might sit behind the phone "Quick actions" speed dial. */
export async function cardAction(card: Locator, name: RegExp | string) {
  const button = card.getByRole("button", { name });
  const hidden = await button.evaluate((el) => Boolean(el.closest("[inert]")) || el.getBoundingClientRect().width === 0);
  if (hidden) {
    await card.hover().catch(() => {});
    await card.getByRole("button", { name: "Quick actions", exact: true }).click();
    await expect(card.getByRole("button", { name: "Close quick actions" })).toBeVisible();
  }
  await button.click();
}

/** Prefix match on a product title, tolerant of the "…" truncation used in headings. */
export const titleStart = (name: string) => name.slice(0, 24).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
