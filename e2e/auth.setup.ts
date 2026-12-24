import fs from "node:fs";
import { expect, test as setup, type Page } from "@playwright/test";
import { ADMIN_URL, AUTH_DIR, HAS_PASSWORD, PASSWORD, SHOP_URL, USERS, stateFile, type Role } from "./support/env";

/**
 * Logs each role in ONCE through the real UI and saves its storageState under e2e/.auth/ (gitignored).
 * Without ODOS_E2E_PASSWORD these are skipped and every logged-in test skips with them.
 */

fs.mkdirSync(AUTH_DIR, { recursive: true });

async function shopLogin(page: Page, role: Role) {
  await page.goto(`${SHOP_URL}/login`);
  await page.locator("#email").fill(USERS[role]);
  await page.locator("#password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("odos-session")), { timeout: 30_000, message: `${role} did not get a session` })
    .not.toBeNull();
  await page.context().storageState({ path: stateFile(role) });
}

setup.describe("login", () => {
  setup.skip(!HAS_PASSWORD, "ODOS_E2E_PASSWORD not set — logged-in suites will skip");

  setup("shopper", async ({ page }) => shopLogin(page, "shopper"));
  setup("vendor", async ({ page }) => shopLogin(page, "vendor"));

  setup("admin", async ({ page }) => {
    await page.goto(`${ADMIN_URL}/login`);
    await page.locator("#login-email").fill(USERS.admin);
    await page.locator("#login-password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => localStorage.getItem("odos_admin_token"))).not.toBeNull();
    await page.context().storageState({ path: stateFile("admin") });
  });
});
