import fs from "node:fs";
import path from "node:path";
import { ADMIN_URL } from "./env";
import { RESULTS_DIR, SWEEP_OUT } from "./sweep-paths";

type Rec = {
  width: number;
  area: string;
  route: string;
  origin: string;
  url?: string;
  finalUrl?: string;
  status?: number | null;
  skipped?: string;
  navigationError?: string;
  redirectedToLogin?: boolean;
  overflow?: boolean;
  scrollWidth?: number;
  innerWidth?: number;
  offenders?: { selector: string; text: string; left: number; right: number; width: number }[];
  smallTapTargets?: number;
  tapSamples?: { selector: string; text: string; w: number; h: number }[];
  consoleErrors?: string[];
  serverErrors?: string[];
  brokenResources?: string[];
  screenshot?: string;
  error?: string;
};

const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

/** Merges per-page JSON into report.json + report.md. Also runnable directly: `npx tsx e2e/support/sweep-report.ts`. */
export default function writeReport() {
  if (!fs.existsSync(RESULTS_DIR)) return;
  const recs: Rec[] = fs
    .readdirSync(RESULTS_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(RESULTS_DIR, f), "utf8")) as Rec)
    .sort((a, b) => a.area.localeCompare(b.area) || a.route.localeCompare(b.route) || a.width - b.width);
  if (recs.length === 0) return;

  const failing = (r: Rec) =>
    !r.skipped &&
    (r.overflow || (r.consoleErrors?.length ?? 0) > 0 || r.navigationError || (r.status ?? 0) >= 500 || r.redirectedToLogin || r.error || (r.serverErrors?.length ?? 0) > 0);

  fs.writeFileSync(path.join(SWEEP_OUT, "report.json"), JSON.stringify(recs, null, 2));

  const widths = [...new Set(recs.map((r) => r.width))].sort((a, b) => a - b);
  const visited = recs.filter((r) => !r.skipped);
  const fails = recs.filter(failing);
  const lines: string[] = [];
  lines.push(`# ODOS layout sweep`, "");
  lines.push(`Generated ${new Date().toISOString()} — widths ${widths.join(", ")}.`, "");
  lines.push(
    `- Pages visited: **${visited.length}** (skipped: ${recs.length - visited.length})`,
    `- Pages with findings: **${fails.length}**`,
    `- Horizontal overflow: **${visited.filter((r) => r.overflow).length}**`,
    `- Console errors: **${visited.filter((r) => r.consoleErrors?.length).length}**`,
    `- Server 5xx (page or XHR): **${visited.filter((r) => (r.status ?? 0) >= 500 || r.serverErrors?.length).length}**`,
    `- Redirected to login unexpectedly: **${visited.filter((r) => r.redirectedToLogin).length}**`,
    "",
  );

  // Summary table: route × width.
  lines.push(`## Matrix`, "", `| area | route | ${widths.join(" | ")} |`, `|---|---|${widths.map(() => "---").join("|")}|`);
  const keys = [...new Set(recs.map((r) => `${r.area}\u0000${r.origin}\u0000${r.route}`))];
  for (const key of keys) {
    const [area, origin, route] = key.split("\u0000");
    const cells = widths.map((w) => {
      const r = recs.find((x) => x.area === area && x.origin === origin && x.route === route && x.width === w);
      if (!r) return "–";
      if (r.skipped) return "skip";
      const flags: string[] = [];
      if (r.overflow) flags.push(`OVF+${(r.scrollWidth ?? 0) - (r.innerWidth ?? 0)}`);
      if (r.consoleErrors?.length) flags.push(`CON×${r.consoleErrors.length}`);
      if ((r.status ?? 0) >= 500 || r.serverErrors?.length) flags.push("5xx");
      if (r.redirectedToLogin) flags.push("LOGIN");
      if (r.navigationError || r.error) flags.push("ERR");
      if (r.smallTapTargets) flags.push(`tap:${r.smallTapTargets}`);
      return flags.length ? flags.join(" ") : "ok";
    });
    lines.push(`| ${area} | ${origin === ADMIN_URL ? "[admin] " : ""}${esc(route)} | ${cells.join(" | ")} |`);
  }
  lines.push("", "Legend: OVF+n = page scrolls sideways by n px; CON×n = console errors; tap:n = tap targets under 32px (report only).", "");

  lines.push(`## Failures by page`, "");
  if (fails.length === 0) lines.push("None. 🎉", "");
  for (const r of fails) {
    lines.push(`### ${r.area} ${esc(r.route)} @ ${r.width}px`, "");
    lines.push(`- URL: ${r.url}${r.finalUrl && r.finalUrl !== r.url ? ` → ${r.finalUrl}` : ""} (HTTP ${r.status ?? "?"})`);
    if (r.navigationError) lines.push(`- Navigation error: ${esc(r.navigationError)}`);
    if (r.error) lines.push(`- Audit error: ${esc(r.error)}`);
    if (r.redirectedToLogin) lines.push(`- Redirected to login (session missing/expired?)`);
    if (r.overflow) {
      lines.push(`- **Horizontal overflow**: scrollWidth ${r.scrollWidth} > viewport ${r.innerWidth}`);
      for (const o of r.offenders ?? [])
        lines.push(`  - \`${esc(o.selector)}\` [${o.left}…${o.right}, w=${o.width}] ${o.text ? `“${esc(o.text)}”` : ""}`);
    } else if (r.offenders?.length) {
      lines.push(`- Elements past the viewport edge (page itself doesn't scroll — likely clipped by body):`);
      for (const o of r.offenders) lines.push(`  - \`${esc(o.selector)}\` [${o.left}…${o.right}] ${o.text ? `“${esc(o.text)}”` : ""}`);
    }
    for (const c of r.consoleErrors ?? []) lines.push(`- Console: ${esc(c)}`);
    for (const s of r.serverErrors ?? []) lines.push(`- Server error: ${esc(s)}`);
    if (r.screenshot) lines.push(`- Screenshot: ${r.screenshot}`);
    lines.push("");
  }

  const taps = visited.filter((r) => r.smallTapTargets).sort((a, b) => (b.smallTapTargets ?? 0) - (a.smallTapTargets ?? 0));
  lines.push(`## Small tap targets (phone widths, <32px — report only)`, "");
  for (const r of taps.slice(0, 40)) {
    lines.push(`- ${r.area} ${esc(r.route)} @ ${r.width}px: **${r.smallTapTargets}** — e.g. ${(r.tapSamples ?? [])
      .slice(0, 4)
      .map((t) => `\`${esc(t.selector)}\` ${t.w}×${t.h}${t.text ? ` “${esc(t.text)}”` : ""}`)
      .join("; ")}`);
  }
  lines.push("");
  const broken = visited.filter((r) => r.brokenResources?.length);
  if (broken.length) {
    lines.push(`## Broken images/fonts/scripts (report only)`, "");
    const byUrl = new Map<string, string[]>();
    for (const r of broken)
      for (const b of r.brokenResources ?? []) byUrl.set(b, [...(byUrl.get(b) ?? []), `${r.route}@${r.width}`]);
    for (const [b, where] of byUrl) lines.push(`- ${esc(b)} — on ${[...new Set(where)].slice(0, 6).join(", ")}`);
    lines.push("");
  }
  const skipped = recs.filter((r) => r.skipped);
  if (skipped.length) {
    lines.push(`## Skipped`, "");
    for (const r of skipped) lines.push(`- ${r.area} ${esc(r.route)} @ ${r.width}px — ${r.skipped}`);
  }
  fs.writeFileSync(path.join(SWEEP_OUT, "report.md"), lines.join("\n") + "\n");
  console.log(`\nSweep report: ${path.join(SWEEP_OUT, "report.md")} (${fails.length} page(s) with findings)`);
}
