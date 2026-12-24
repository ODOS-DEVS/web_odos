"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Loader2, Minus } from "lucide-react";
import { cn } from "@/libs/cn";
import { formatChange, relativeChange, WEEKDAY_SHORT } from "@/libs/vendor-insights";
import { VENDOR_ORDER_STATUS_LABELS } from "@/libs/vendor-orders";
import type { VendorOrderStatus } from "@/types/vendor";

/* ---------- Change vs the previous window ---------- */

/**
 * "+12% vs previous 30 days". Hidden when there was nothing to compare against,
 * because a percentage change from zero is not a number anyone can use.
 * `invert` is for figures where down is good (cancellations, waiting time).
 */
export function DeltaChip({
  current,
  previous,
  invert = false,
  className,
}: {
  current: number | null | undefined;
  previous: number | null | undefined;
  invert?: boolean;
  className?: string;
}) {
  if (current == null || previous == null) return null;
  const change = relativeChange(current, previous);
  if (change === null) return null;
  const flat = Math.round(change * 100) === 0;
  const good = flat ? null : invert ? change < 0 : change > 0;
  const Icon = flat ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
        good === null ? "text-muted" : good ? "text-success" : "text-danger",
        className,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {formatChange(change)}
    </span>
  );
}

/* ---------- Sparkline ---------- */

/** A tiny one-series line. Draws nothing for an all-zero series rather than a flat line on the floor. */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2 || !values.some((v) => v > 0)) return null;
  const W = 120;
  const H = 32;
  const max = Math.max(...values);
  const step = W / (values.length - 1);
  const pts = values.map((v, i) => [i * step, H - 2 - (v / max) * (H - 4)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={cn("h-8 w-full", className)} aria-hidden>
      <path d={line} fill="none" stroke="var(--chart-1)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- KPI tile ---------- */

/**
 * A headline figure with its change and, when there is a series, a sparkline.
 * `stale` dims it while the next window loads: the old number stays readable
 * and in place, so nothing on the page jumps.
 */
export function KpiTile({
  label,
  value,
  icon,
  delta,
  hint,
  spark,
  stale = false,
  tone = "default",
  href,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  delta?: ReactNode;
  hint?: ReactNode;
  spark?: number[];
  stale?: boolean;
  tone?: "default" | "success" | "warning" | "danger" | "accent";
  href?: string;
}) {
  const valueTone = {
    default: "text-foreground",
    accent: "text-accent",
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
  }[tone];
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[13px] font-medium text-muted">{label}</p>
        {icon && <span className="shrink-0 text-muted/70">{icon}</span>}
      </div>
      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <p className={cn("min-w-0 text-xl font-semibold tracking-tight break-words tabular-nums sm:text-2xl", valueTone)}>{value}</p>
        {delta}
      </div>
      {hint && <p className="mt-1 line-clamp-2 text-xs text-muted sm:line-clamp-1">{hint}</p>}
      {spark && <Sparkline values={spark} className="mt-3" />}
    </>
  );
  const shell = cn(
    "relative block min-w-0 rounded-xl border border-line bg-surface p-4 transition-opacity duration-200 sm:p-5",
    stale && "opacity-60",
    href && "press hover:border-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  );
  return href ? (
    <Link href={href} className={shell} aria-busy={stale || undefined}>
      {body}
    </Link>
  ) : (
    <div className={shell} aria-busy={stale || undefined}>
      {body}
    </div>
  );
}

export function KpiGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-32 animate-pulse rounded-xl bg-surface-muted" />
      ))}
    </div>
  );
}

/** "Updating…" beside a period switch, so a dimmed card reads as loading, not broken. */
export function UpdatingHint({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs text-muted transition-opacity duration-200",
        active ? "opacity-100" : "pointer-events-none opacity-0",
      )}
      aria-live="polite"
    >
      <Loader2 className={cn("size-3.5", active && "animate-spin")} aria-hidden />
      {active ? "Updating…" : ""}
    </span>
  );
}

/** Dims a block while it shows the previous window's data. */
export function StaleArea({ stale, className, children }: { stale: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={cn("transition-opacity duration-200", stale && "opacity-60", className)} aria-busy={stale || undefined}>
      {children}
    </div>
  );
}

/* ---------- Order pipeline ---------- */

const PIPELINE: { status: VendorOrderStatus; bar: string; dot: string }[] = [
  { status: "pending", bar: "bg-warning", dot: "bg-warning" },
  { status: "confirmed", bar: "bg-accent/50", dot: "bg-accent/50" },
  { status: "processing", bar: "bg-accent/70", dot: "bg-accent/70" },
  { status: "ready", bar: "bg-accent", dot: "bg-accent" },
  { status: "out_for_delivery", bar: "bg-chart-1", dot: "bg-chart-1" },
  { status: "delivered", bar: "bg-success", dot: "bg-success" },
  { status: "cancelled", bar: "bg-danger", dot: "bg-danger" },
];

/** Where orders stand, as one stacked bar and a labelled list. Shows nothing for an empty window. */
export function StatusPipeline({ breakdown, emptyLabel }: { breakdown: Record<string, number>; emptyLabel: string }) {
  const rows = PIPELINE.map((step) => ({ ...step, count: breakdown[step.status] ?? 0 }));
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (total === 0) return <p className="py-6 text-center text-sm text-muted">{emptyLabel}</p>;
  return (
    <div>
      {/* 2px surface gaps between segments so neighbouring statuses never blur together. */}
      <div className="flex h-2 w-full gap-[2px]" role="img" aria-label="Orders by status">
        {rows
          .filter((row) => row.count > 0)
          .map((row) => (
            <span
              key={row.status}
              className={cn("h-full min-w-[3px] first:rounded-l-[3px] last:rounded-r-[3px]", row.bar)}
              style={{ flexGrow: row.count, flexBasis: 0 }}
            />
          ))}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
        {rows.map((row) => (
          <div key={row.status} className={cn("flex items-center gap-2 text-sm", row.count === 0 && "opacity-50")}>
            <span className={cn("size-2 shrink-0 rounded-[2px]", row.dot)} aria-hidden />
            <dt className="min-w-0 flex-1 truncate text-muted">{VENDOR_ORDER_STATUS_LABELS[row.status]}</dt>
            <dd className="font-medium tabular-nums">{row.count}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ---------- Ranked bars ---------- */

/** Label, bar and figure per row — top cities, top products by share. */
export function RankedBars({
  rows,
  format,
}: {
  rows: { key: string; label: ReactNode; value: number; detail?: ReactNode }[];
  format: (value: number) => string;
}) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{row.label}</span>
            <span className="shrink-0 font-medium tabular-nums">{format(row.value)}</span>
          </div>
          <div className="mt-1.5 h-1 w-full">
            <span className="block h-full rounded-r-[2px] bg-chart-1" style={{ width: max > 0 ? `${(row.value / max) * 100}%` : "0%" }} />
          </div>
          {row.detail && <p className="mt-1 text-xs text-muted">{row.detail}</p>}
        </li>
      ))}
    </ul>
  );
}

/* ---------- Weekday bars ---------- */

/** Sales per weekday across the window, the best day picked out. */
export function WeekdayBars({
  points,
  format,
}: {
  points: { weekday: number; sales: number; orders: number }[];
  format: (value: number) => string;
}) {
  const max = Math.max(...points.map((p) => p.sales), 0);
  if (max === 0) return <p className="py-6 text-center text-sm text-muted">No sales in this window yet.</p>;
  const sorted = [...points].sort((a, b) => a.weekday - b.weekday);
  // The figures are in the accessible name, since hover-only labels never reach a screen reader or a finger.
  const summary = sorted.map((p) => `${WEEKDAY_SHORT[p.weekday]} ${format(p.sales)}`).join(", ");
  return (
    <div className="flex h-40 items-end gap-1 sm:gap-2" role="img" aria-label={`Sales by day of the week: ${summary}`}>
      {sorted.map((point) => {
          const best = point.sales === max;
          return (
            <div key={point.weekday} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              {/* The best day's figure is always shown (phones have no hover); the rest appear on hover. */}
              <span
                className={cn(
                  "text-[10px] font-medium whitespace-nowrap text-muted tabular-nums transition-opacity",
                  best ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                )}
              >
                {format(point.sales)}
              </span>
              <span
                className={cn("w-full max-w-9 rounded-t-[4px]", best ? "bg-chart-1" : "bg-chart-1/35")}
                style={{ height: `${Math.max(4, (point.sales / max) * 100)}%` }}
                title={`${WEEKDAY_SHORT[point.weekday]}: ${format(point.sales)} from ${point.orders} order${point.orders === 1 ? "" : "s"}`}
              />
              <span className={cn("text-xs", best ? "font-semibold text-foreground" : "text-muted")}>
                {WEEKDAY_SHORT[point.weekday]}
              </span>
            </div>
          );
        })}
    </div>
  );
}

/* ---------- Two-part split ---------- */

/** New vs returning, or any two-way split, as one bar with both shares labelled. */
export function SplitBar({
  left,
  right,
}: {
  left: { label: string; value: number };
  right: { label: string; value: number };
}) {
  const total = left.value + right.value;
  if (total === 0) return null;
  const leftShare = (left.value / total) * 100;
  return (
    <div>
      <div className="flex h-2 w-full gap-[2px]">
        {left.value > 0 && <span className="h-full rounded-l-[3px] bg-chart-1" style={{ flexGrow: leftShare, flexBasis: 0 }} />}
        {right.value > 0 && <span className="h-full rounded-r-[3px] bg-chart-1/35" style={{ flexGrow: 100 - leftShare, flexBasis: 0 }} />}
      </div>
      <div className="mt-2.5 flex justify-between gap-3 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-[2px] bg-chart-1" aria-hidden />
          <span className="text-muted">{left.label}</span>
          <span className="font-medium tabular-nums">{left.value}</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-[2px] bg-chart-1/35" aria-hidden />
          <span className="text-muted">{right.label}</span>
          <span className="font-medium tabular-nums">{right.value}</span>
        </span>
      </div>
    </div>
  );
}
