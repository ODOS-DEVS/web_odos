"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatMoney } from "@/libs/format";
import type { VendorDailyPoint } from "@/types/vendor";

type Metric = "sales" | "orders";

/** Width used before the chart has measured itself (server render, first paint). */
const DEFAULT_W = 720;
const VIEW_H = 220;
const PAD = { top: 16, right: 16, bottom: 28, left: 44 };

/** Clean axis ceiling: 0 / 500 / 1,000 rather than 0 / 487 / 974. */
function niceCeiling(max: number) {
  if (max <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const steps = [1, 2, 2.5, 5, 10];
  for (const step of steps) {
    const candidate = step * magnitude;
    if (candidate >= max) return candidate;
  }
  return 10 * magnitude;
}

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** "2.5K" rather than "2,500", so the money axis fits a phone-width left margin. */
const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });

/** How many date labels fit along the bottom at this width without colliding. */
function xTickCount(width: number) {
  if (width < 420) return 2;
  if (width < 640) return 3;
  return 5;
}

/**
 * One metric over time, drawn as a 2px line over a flat 8% area fill.
 *
 * Deliberately one series per chart: revenue and order count have incomparable scales, and
 * plotting them on two y-axes would invent a correlation the data does not contain. The caller
 * switches metric instead.
 *
 * The SVG is drawn at the width it is given (measured), not scaled down from a fixed canvas,
 * so labels stay 11px on a phone. Touch: a horizontal drag scrubs the values while a vertical
 * swipe still scrolls the page; arrow keys do the same from the keyboard.
 */
export function TrendChart({ points, metric }: { points: VendorDailyPoint[]; metric: Metric }) {
  const [hover, setHover] = useState<number | null>(null);
  const [width, setWidth] = useState(DEFAULT_W);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = frameRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect.width ?? 0);
      if (next > 0) setWidth(next);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const { path, area, coords, ceiling, ticks, plotW } = useMemo(() => {
    const values = points.map((p) => (metric === "sales" ? p.sales : p.orders));
    const ceil = niceCeiling(Math.max(...values, 0));
    const plotW = Math.max(1, width - PAD.left - PAD.right);
    const plotH = VIEW_H - PAD.top - PAD.bottom;
    const stepX = points.length > 1 ? plotW / (points.length - 1) : 0;

    const pts = values.map((value, i) => ({
      x: PAD.left + i * stepX,
      y: PAD.top + plotH - (value / ceil) * plotH,
      value,
      date: points[i].date,
    }));

    const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
    const base = PAD.top + plotH;
    const fill = pts.length
      ? `${line} L${pts[pts.length - 1].x.toFixed(2)},${base} L${pts[0].x.toFixed(2)},${base} Z`
      : "";

    return {
      path: line,
      area: fill,
      coords: pts,
      ceiling: ceil,
      plotW,
      ticks: [0, 0.5, 1].map((t) => ({ value: ceil * t, y: base - t * plotH })),
    };
  }, [points, metric, width]);

  // A series that is entirely zero is not a trend — a flat line pinned to the axis reads as a
  // chart that failed to load. Say there were no sales instead. (The live store is in exactly
  // this state: 30 daily points, all zero.)
  const hasAnyValue = points.some((p) => (metric === "sales" ? p.sales : p.orders) > 0);
  if (!points.length || !hasAnyValue) {
    return (
      <p className="grid h-48 place-items-center text-center text-sm text-muted">
        No {metric === "sales" ? "sales" : "orders"} recorded in this period yet.
      </p>
    );
  }

  const format = (value: number) =>
    metric === "sales" ? formatMoney(value) : `${value} order${value === 1 ? "" : "s"}`;
  const formatTick = (value: number) => (metric === "sales" ? compact.format(Math.round(value)) : String(Math.round(value)));

  const safeHover = hover !== null && hover < coords.length ? hover : null;
  const active = safeHover === null ? null : coords[safeHover];
  const last = coords[coords.length - 1];
  const peakIndex = coords.reduce((best, p, i) => (p.value > coords[best].value ? i : best), 0);
  const peak = coords[peakIndex];

  // Evenly spaced date labels; first and last always, more as the chart widens.
  const tickCount = Math.min(xTickCount(width), coords.length);
  const xTicks =
    tickCount <= 1
      ? [0]
      : Array.from({ length: tickCount }, (_, k) => Math.round((k * (coords.length - 1)) / (tickCount - 1)));

  const indexAt = (clientX: number, target: SVGSVGElement) => {
    const rect = target.getBoundingClientRect();
    const x = clientX - rect.left;
    if (coords.length < 2) return 0;
    const ratio = (x - PAD.left) / plotW;
    return Math.max(0, Math.min(coords.length - 1, Math.round(ratio * (coords.length - 1))));
  };

  const onPointer = (event: PointerEvent<SVGSVGElement>) => setHover(indexAt(event.clientX, event.currentTarget));

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const current = safeHover ?? coords.length - 1;
    let next: number | null = null;
    if (event.key === "ArrowLeft") next = Math.max(0, current - 1);
    else if (event.key === "ArrowRight") next = Math.min(coords.length - 1, current + 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = coords.length - 1;
    else if (event.key === "Escape") return setHover(null);
    if (next === null) return;
    event.preventDefault();
    setHover(next);
  };

  return (
    <figure className="m-0">
      <div ref={frameRef} className="w-full">
        <svg
          width={width}
          height={VIEW_H}
          viewBox={`0 0 ${width} ${VIEW_H}`}
          className="block w-full touch-pan-y rounded-lg select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          role="img"
          tabIndex={0}
          aria-label={`${metric === "sales" ? "Sales" : "Orders"} per day. Peak ${format(peak.value)} on ${shortDate(peak.date)}. Use the arrow keys to read each day.`}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={(event) => {
            // A finger lifting off should leave the last reading on screen; a mouse leaving clears it.
            if (event.pointerType === "mouse") setHover(null);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setHover(null)}
        >
          {/* Hairline, solid, recessive — never dashed. */}
          {ticks.map((tick) => (
            <g key={tick.y}>
              <line x1={PAD.left} y1={tick.y} x2={width - PAD.right} y2={tick.y} stroke="var(--chart-grid)" strokeWidth="1" />
              <text x={PAD.left - 8} y={tick.y + 4} textAnchor="end" className="fill-muted text-[11px] tabular-nums">
                {formatTick(tick.value)}
              </text>
            </g>
          ))}

          <path d={area} fill="var(--chart-1)" fillOpacity="0.08" />
          <path d={path} fill="none" stroke="var(--chart-1)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

          {/* End marker, ringed in the surface colour so it stays legible over the line. */}
          <circle cx={last.x} cy={last.y} r="4.5" fill="var(--chart-1)" stroke="var(--surface)" strokeWidth="2" />

          {active && (
            <g>
              <line x1={active.x} y1={PAD.top} x2={active.x} y2={VIEW_H - PAD.bottom} stroke="var(--chart-grid)" strokeWidth="1" />
              <circle cx={active.x} cy={active.y} r="5" fill="var(--chart-1)" stroke="var(--surface)" strokeWidth="2" />
            </g>
          )}

          {/* A few dates only: a tick per day collides on a 90-day window, and on a phone more than two do. */}
          {xTicks.map((index, k) => {
            const p = coords[index];
            const anchor = k === 0 ? "start" : k === xTicks.length - 1 ? "end" : "middle";
            const x = k === 0 ? PAD.left : k === xTicks.length - 1 ? width - PAD.right : p.x;
            return (
              <text key={`${index}-${k}`} x={x} y={VIEW_H - 8} textAnchor={anchor} className="fill-muted text-[11px]">
                {shortDate(p.date)}
              </text>
            );
          })}
        </svg>
      </div>

      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted">
        <span aria-live="polite">
          {active ? (
            <>
              <span className="font-medium text-foreground">{format(active.value)}</span> on {shortDate(active.date)}
            </>
          ) : (
            <>
              Peak <span className="font-medium text-foreground">{format(peak.value)}</span> on {shortDate(peak.date)}
            </>
          )}
        </span>
        <span className="tabular-nums">Scale 0–{metric === "sales" ? Math.round(ceiling).toLocaleString() : Math.round(ceiling)}</span>
      </figcaption>
    </figure>
  );
}
