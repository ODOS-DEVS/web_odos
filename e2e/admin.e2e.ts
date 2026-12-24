import { as, collectConsoleErrors, expect, settle } from "./support/fixtures";
import { ADMIN_URL, MUTATE } from "./support/env";

/** Admin console (separate origin) as user1. */
const test = as("admin");

const go = async (page: import("@playwright/test").Page, path: string) => {
  await page.goto(ADMIN_URL + path);
  await settle(page);
  expect(new URL(page.url()).pathname, `${path} should not bounce to login`).not.toBe("/login");
};

test.describe("admin", () => {
  test("dashboard", async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await go(page, "/dashboard");
    await expect(page.getByRole("heading").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("reviews list (hide → restore only with E2E_MUTATE=1)", async ({ page }) => {
    await go(page, "/reviews/full");
    // Desktop shows a table, phones a stacked list; either way each review
    // carries its visibility, and its actions live in the row menu.
    const rows = page.locator("table tbody tr, ul.stacked-rows > li").filter({ visible: true });
    await expect(rows.first().or(page.getByText(/no reviews/i)).first()).toBeVisible();
    if (!MUTATE || (await rows.count()) === 0) return;

    const row = rows.filter({ hasText: /Visible/ }).first();
    const marker = (await row.innerText()).split("\n")[0];
    await row.getByRole("button", { name: "Row actions" }).click();
    await page.getByRole("menuitem", { name: "Hide review" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Hide review" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    const same = rows.filter({ hasText: marker }).first();
    await expect(same).toContainText(/Hidden/);
    await same.getByRole("button", { name: "Row actions" }).click();
    await page.getByRole("menuitem", { name: "Restore review" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Restore review" }).click();
    await expect(same).toContainText(/Visible/);
  });

  test("resources library", async ({ page }) => {
    await go(page, "/resources/library");
    await expect(page.getByRole("heading").first()).toBeVisible();
  });

  test("orders directory", async ({ page }) => {
    await go(page, "/orders/full");
    await expect(page.getByRole("heading").first()).toBeVisible();
    const rows = page.locator("table tbody tr, ul.stacked-rows > li").filter({ visible: true });
    await expect(rows.first().or(page.getByText(/no orders/i)).first()).toBeVisible();
  });
});
