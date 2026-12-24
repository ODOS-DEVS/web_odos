import { defineConfig } from "@playwright/test";
import { browserChoice, SHOP_URL } from "./support/env";

/**
 * Mobile/layout sweep: every route × every width, reporting overflow, console errors and small tap
 * targets, with a full-page screenshot each.
 *
 *   pnpm e2e:sweep                                       # all widths, all areas (needs ODOS_E2E_PASSWORD for logged-in areas)
 *   SWEEP_WIDTHS=360,1280 SWEEP_AREAS=public pnpm e2e:sweep
 *   SWEEP_OUT=/some/dir pnpm e2e:sweep                   # default e2e/.sweep (gitignored)
 *
 * Report: <SWEEP_OUT>/report.md and report.json (written by support/sweep-report.ts).
 */
const browser = browserChoice();
const ALL_WIDTHS = [360, 390, 768, 1280];
const widths = (process.env.SWEEP_WIDTHS ?? ALL_WIDTHS.join(","))
  .split(",")
  .map((w) => Number(w.trim()))
  .filter((w) => w > 0);

export default defineConfig({
  testDir: ".",
  outputDir: "./.results-sweep",
  workers: 2,
  fullyParallel: true,
  retries: 0,
  timeout: 90_000,
  reporter: [["list"]],
  globalSetup: "./support/sweep-setup.ts",
  globalTeardown: "./support/sweep-report.ts",
  use: {
    baseURL: SHOP_URL,
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
    ...browser,
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts$/ },
    ...widths.map((width) => ({
      name: `sweep-${width}`,
      testMatch: /sweep\.e2e\.ts$/,
      dependencies: ["setup"],
      metadata: { width },
      use: {
        viewport: { width, height: width < 768 ? 800 : width < 1024 ? 1024 : 800 },
        isMobile: width < 768,
        hasTouch: width < 1024,
        deviceScaleFactor: width < 768 ? 2 : 1,
      },
    })),
  ],
});
