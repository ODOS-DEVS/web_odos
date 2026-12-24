import { defineConfig, devices } from "@playwright/test";
import { browserChoice, SHOP_URL } from "./support/env";

/**
 * Functional end-to-end suite against STAGING (override with E2E_BASE_URL / E2E_API_URL / E2E_ADMIN_URL).
 *
 *   ODOS_E2E_PASSWORD=… pnpm e2e            # everything
 *   pnpm e2e --project=desktop -g public    # public pages only, no password needed
 *
 * The mobile/layout sweep has its own config: e2e/sweep.config.ts (pnpm e2e:sweep).
 */
const browser = browserChoice();

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.e2e\.ts$/,
  testIgnore: /sweep\.e2e\.ts$/,
  outputDir: "./.results",
  // 8 GB dev machines: keep parallelism low.
  workers: 2,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI
    ? [["list"], ["html", { outputFolder: "./.report", open: "never" }], ["github"]]
    : [["list"], ["html", { outputFolder: "./.report", open: "never" }]],
  use: {
    baseURL: SHOP_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
    ...browser,
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts$/, use: { ...devices["Desktop Chrome"], ...browser } },
    {
      name: "desktop",
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], ...browser, viewport: { width: 1280, height: 800 } },
    },
    {
      name: "phone",
      dependencies: ["setup"],
      use: {
        ...devices["Pixel 7"],
        ...browser,
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
