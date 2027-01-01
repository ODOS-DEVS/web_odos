import fs from "node:fs";
import path from "node:path";
import { test as base, expect, type Page } from "@playwright/test";
import { ADMIN_URL } from "./support/env";
import { as } from "./support/fixtures";
import { discoverAdmin, discoverPublic, discoverShopper, discoverVendor, type Ids } from "./support/discover";
import { AREA_ROLE, ROUTES, resolvePath, routeSlug, type Area } from "./support/routes";
import { RESULTS_DIR, SWEEP_OUT } from "./support/sweep-paths";

/**
 * Layout sweep. One test per (width project × route). Findings are written as JSON per page and merged
 * into report.md / report.json by support/sweep-report.ts. Overflow and console errors are soft
 * failures (the run continues); small tap targets are reported only.
 */

const AREAS = (process.env.SWEEP_AREAS ?? "public,shopper,seller,admin").split(",").map((a) => a.trim()) as Area[];

// Ids are discovered once per worker (cheap read-only GETs).
let idsPromise: Promise<Ids> | null = null;
const ids = () =>
  (idsPromise ??= Promise.all([discoverPublic(), discoverShopper(), discoverVendor(), discoverAdmin()]).then((all) =>
    Object.assign({}, ...all),
  ));

type Offender = { selector: string; text: string; left: number; right: number; width: number };
type TapTarget = { selector: string; text: string; w: number; h: number };
type Audit = {
  scrollWidth: number;
  innerWidth: number;
  overflow: boolean;
  offenders: Offender[];
  smallTapTargets: number;
  tapSamples: TapTarget[];
};

/** Runs in the page. Kept dependency-free (stringified by Playwright). */
function audit({ phone, vw }: { phone: boolean; vw: number }): Audit {
  // NOT window.innerWidth: with mobile emulation the layout viewport grows to fit overflowing content,
  // which would hide exactly the bug we're looking for. Compare against the device width instead.
  const describe = (el: Element) => {
    const id = el.id ? `#${el.id}` : "";
    const cls =
      typeof el.className === "string" && el.className.trim()
        ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".")
        : "";
    const parent = el.parentElement;
    const p = parent ? `${parent.tagName.toLowerCase()}${parent.id ? "#" + parent.id : ""} > ` : "";
    return `${p}${el.tagName.toLowerCase()}${id}${cls}`.slice(0, 160);
  };
  const textOf = (el: Element) =>
    ((el as HTMLElement).innerText || el.getAttribute("aria-label") || el.getAttribute("alt") || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60);

  // Is el clipped by a scrolling/hidden-overflow ancestor (i.e. intentionally scrollable, like a carousel)?
  const clipped = (el: Element) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (/(auto|scroll|hidden|clip)/.test(s.overflowX) || /(auto|scroll|hidden|clip)/.test(s.overflow)) {
        const r = a.getBoundingClientRect();
        if (r.right <= vw + 1 && r.left >= -1) return true;
      }
    }
    return false;
  };

  const offenders: Offender[] = [];
  const all = Array.from(document.body.querySelectorAll("*"));
  const sticking = new Set<Element>();
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const s = getComputedStyle(el);
    if (s.visibility === "hidden" || s.display === "none" || s.opacity === "0") continue;
    if (s.position === "fixed" && r.left >= vw) continue; // off-canvas drawer parked off-screen
    // Content of a closed <details>, inert or aria-hidden subtrees isn't on screen.
    if (el.closest("[inert], [aria-hidden='true']")) continue;
    const details = el.closest("details");
    if (details && !details.open && !el.closest("summary")) continue;
    if (r.right > vw + 1 || r.left < -1) {
      if (clipped(el)) continue;
      sticking.add(el);
    }
  }
  // Report outermost offenders only (a wide parent drags its whole subtree along).
  for (const el of sticking) {
    if (el.parentElement && sticking.has(el.parentElement)) continue;
    const r = el.getBoundingClientRect();
    offenders.push({ selector: describe(el), text: textOf(el), left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) });
    if (offenders.length >= 15) break;
  }

  let smallTapTargets = 0;
  const tapSamples: TapTarget[] = [];
  if (phone) {
    const targets = document.querySelectorAll<HTMLElement>(
      "a[href], button, [role=button], [role=tab], input[type=checkbox], input[type=radio], select, summary",
    );
    for (const el of targets) {
      const r = el.getBoundingClientRect();
      // <=2px: visually-hidden (sr-only) controls such as the skip link — not tap targets.
      if (r.width <= 2 || r.height <= 2) continue;
      const s = getComputedStyle(el);
      if (s.visibility === "hidden" || s.pointerEvents === "none" || el.closest("[inert], [aria-hidden='true']")) continue;
      const box = el.closest("details");
      if (box && !box.open && !el.closest("summary")) continue;
      // Inline text links inside a paragraph are exempt (WCAG 2.5.8 inline exception).
      if (el.tagName === "A" && s.display === "inline" && el.closest("p, li")) continue;
      if (r.width < 32 || r.height < 32) {
        smallTapTargets++;
        if (tapSamples.length < 12)
          tapSamples.push({ selector: describe(el), text: textOf(el), w: Math.round(r.width), h: Math.round(r.height) });
      }
    }
  }

  const scrollWidth = document.documentElement.scrollWidth;
  return { scrollWidth, innerWidth: vw, overflow: scrollWidth > vw + 1, offenders, smallTapTargets, tapSamples };
}

const IGNORED_CONSOLE = /favicon|Download the React DevTools|accounts\.google|gsi\/|\[GSI_LOGGER\]|ERR_BLOCKED_BY_CLIENT|ERR_ABORTED/i;

async function settle(page: Page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  // Let skeletons resolve and lazy images lay out.
  // Wait for skeletons to give way to content, so the measurements and the
  // screenshot are of the real page rather than its loading state.
  await page
    .waitForFunction(
      () => ![...document.querySelectorAll(".animate-pulse, [aria-busy='true']")].some((el) => (el as HTMLElement).offsetParent !== null),
      undefined,
      { timeout: 10_000 },
    )
    .catch(() => {});
  await page.waitForTimeout(800);
}

for (const area of AREAS) {
  const role = AREA_ROLE[area];
  const test = role ? as(role) : base;

  test.describe(area, () => {
    for (const route of ROUTES.filter((r) => r.area === area)) {
      test(`${area} ${route.origin === ADMIN_URL ? "[admin] " : ""}${route.path}`, async ({ page }, testInfo) => {
        const width = (testInfo.project.metadata as { width: number }).width;
        const slug = routeSlug(route);
        const resolved = resolvePath(route.path, await ids());
        const record: Record<string, unknown> = { width, area, route: route.path, origin: route.origin, slug };
        const write = () =>
          fs.writeFileSync(path.join(RESULTS_DIR, `${width}__${area}__${slug}.json`), JSON.stringify(record, null, 2));

        if (!resolved) {
          record.skipped = "no id discovered";
          write();
          testInfo.skip(true, "no id discovered");
          return;
        }

        const consoleErrors: string[] = [];
        page.on("pageerror", (err) => consoleErrors.push(`pageerror: ${err.message}`.slice(0, 300)));
        page.on("console", (msg) => {
          const text = msg.text();
          // Broken sub-resources are captured with their URL below instead of as an anonymous console line.
          if (msg.type() === "error" && !IGNORED_CONSOLE.test(text) && !/^Failed to load resource/.test(text))
            consoleErrors.push(text.slice(0, 300));
        });
        const brokenResources: string[] = [];
        page.on("requestfailed", (req) => {
          const why = req.failure()?.errorText ?? "failed";
          if (!IGNORED_CONSOLE.test(why) && !IGNORED_CONSOLE.test(req.url())) brokenResources.push(`${why} ${req.url()}`.slice(0, 220));
        });
        const failedRequests: string[] = [];
        page.on("response", (res) => {
          const url = res.url();
          if (IGNORED_CONSOLE.test(url)) return;
          if (res.status() >= 500) failedRequests.push(`${res.status()} ${url}`.slice(0, 200));
          else if (res.status() >= 400 && ["image", "font", "script", "stylesheet", "media"].includes(res.request().resourceType()))
            brokenResources.push(`${res.status()} ${url}`.slice(0, 220));
        });

        const url = route.origin + resolved;
        record.url = url;
        let status: number | null = null;
        try {
          const response = await page.goto(url, { waitUntil: "domcontentloaded" });
          status = response?.status() ?? null;
          await settle(page);
        } catch (err) {
          record.navigationError = String(err).slice(0, 300);
        }
        record.status = status;
        record.finalUrl = page.url();
        record.redirectedToLogin = new URL(page.url()).pathname === "/login" && !route.path.startsWith("/login");

        const result = await page.evaluate(audit, { phone: width < 768, vw: width }).catch((err) => ({ error: String(err) }));
        Object.assign(record, result);
        record.consoleErrors = consoleErrors;
        record.serverErrors = failedRequests;
        record.brokenResources = [...new Set(brokenResources)].slice(0, 20);

        const shot = path.join(SWEEP_OUT, String(width), `${area}-${slug}.png`);
        fs.mkdirSync(path.dirname(shot), { recursive: true });
        await page.screenshot({ path: shot, fullPage: true, timeout: 30_000 }).catch(async () => {
          await page.screenshot({ path: shot, timeout: 15_000 }).catch(() => {});
        });
        record.screenshot = shot;
        write();

        const audited = result as Partial<Audit>;
        expect.soft(record.navigationError ?? null, "navigation").toBeNull();
        expect.soft(status === null || status < 500, `HTTP ${status}`).toBe(true);
        expect.soft(audited.overflow ?? false, `horizontal overflow ${audited.scrollWidth} > ${audited.innerWidth}`).toBe(false);
        expect.soft(consoleErrors, "console errors").toEqual([]);
      });
    }
  });
}
