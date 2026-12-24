import { test as base, expect, type Page } from "@playwright/test";
import { hasState, stateFile, type Role } from "./env";

/**
 * `as(role)` returns a `test` whose browser context is logged in as that role (storageState written by
 * auth.setup.ts). When the state file is missing (no password) every test skips instead of failing.
 */
export function as(role: Role) {
  return base.extend({
    storageState: async ({}, provide, testInfo) => {
      testInfo.skip(!hasState(role), `no ${role} session — set ODOS_E2E_PASSWORD`);
      await provide(stateFile(role));
    },
  });
}

export const test = base;
export { expect };

/** Console errors worth failing on (ignores third-party noise and expected 401/404 resource logs). */
export function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (/Failed to load resource|favicon|google|gsi|ERR_BLOCKED|third-party|Download the React DevTools/i.test(text)) return;
    errors.push(text);
  });
  return errors;
}

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;

/** Waits for the page to settle: load + a short network-idle window that never hangs on long-polls. */
export async function settle(page: Page, ms = 8_000) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForLoadState("networkidle", { timeout: ms }).catch(() => {});
}
