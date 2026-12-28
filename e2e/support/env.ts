import fs from "node:fs";
import path from "node:path";
import type { LaunchOptions } from "@playwright/test";

/** Where everything points. Defaults are STAGING — never production. */
export const SHOP_URL = (process.env.E2E_BASE_URL ?? "https://staging.odos.market").replace(/\/$/, "");
export const API_URL = (process.env.E2E_API_URL ?? "https://appbe-staging.odos.market/api").replace(/\/$/, "");
export const ADMIN_URL = (process.env.E2E_ADMIN_URL ?? "https://admin-staging.odos.market").replace(/\/$/, "");

/** Shared password for staging test users. Read from the environment ONLY — never write it anywhere. */
export const PASSWORD = process.env.ODOS_E2E_PASSWORD ?? "";
export const HAS_PASSWORD = PASSWORD.length > 0;

export const USERS = {
  admin: process.env.E2E_ADMIN_EMAIL ?? "user1@staging.odos.market",
  vendor: process.env.E2E_VENDOR_EMAIL ?? "user10@staging.odos.market",
  shopper: process.env.E2E_SHOPPER_EMAIL ?? "user2@staging.odos.market",
} as const;
export type Role = keyof typeof USERS;

export const E2E_DIR = path.resolve(__dirname, "..");
export const AUTH_DIR = path.join(E2E_DIR, ".auth");
export const stateFile = (role: Role) => path.join(AUTH_DIR, `${role}.json`);
export const hasState = (role: Role) => fs.existsSync(stateFile(role));

export const PLACE_ORDER = process.env.E2E_PLACE_ORDER === "1";
export const MUTATE = process.env.E2E_MUTATE === "1";

/**
 * Browser selection.
 *  - CI: Playwright's bundled Chromium (installed by the workflow).
 *  - E2E_CHROME_PATH set: that binary (any Chromium-based browser).
 *  - Google Chrome installed: channel "chrome".
 *  - otherwise: Brave, which is what this dev machine has.
 * Playwright always launches its own throwaway profile, so a browser you have open is not touched.
 */
const CHROME_APP = "/Applications/Google Chrome.app";
const BRAVE = "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";

export function browserChoice(): { channel?: string; launchOptions?: LaunchOptions } {
  if (process.env.CI) return {};
  if (process.env.E2E_CHROME_PATH) return { launchOptions: { executablePath: process.env.E2E_CHROME_PATH } };
  if (fs.existsSync(CHROME_APP)) return { channel: "chrome" };
  if (fs.existsSync(BRAVE)) return { launchOptions: { executablePath: BRAVE } };
  return {};
}
