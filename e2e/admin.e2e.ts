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
    const hide = page.getByRole("button", { name: "Hide review" }).first();
    await expect(hide.or(page.getByText(/no reviews/i)).first()).toBeVisible();
    if (!MUTATE || !(await hide.isVisible())) return;

    const row = page.getByRole("row").filter({ has: hide });
    const rowText = (await row.innerText()).slice(0, 80);
    await hide.click();
    await page.getByRole("dialog").getByRole("button", { name: "Hide review" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    const sameRow = page.getByRole("row").filter({ hasText: rowText.split("\n")[0] }).first();
    await sameRow.getByRole("button", { name: "Restore review" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Restore review" }).click();
    await expect(sameRow.getByRole("button", { name: "Hide review" })).toBeVisible();
  });

  test("resources library", async ({ page }) => {
    await go(page, "/resources/library");
    await expect(page.getByRole("heading").first()).toBeVisible();
  });

  test("orders directory", async ({ page }) => {
    await go(page, "/orders/full");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await expect(page.getByRole("row").nth(1).or(page.getByText(/no orders/i)).first()).toBeVisible();
  });
});
