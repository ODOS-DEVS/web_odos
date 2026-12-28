/**
 * Small, pure helpers for the seller centre's figures. No data is invented
 * here: when a comparison has nothing to compare against, they return `null`
 * and the caller leaves the figure out.
 */

/** Fractional change from `previous` to `current`; `null` when there was nothing before. */
export function relativeChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) return null;
  return (current - previous) / previous;
}

/**
 * "+12%", "−8%", "0%" — rounded, with a real minus sign. Growth of ten times
 * or more reads as a multiple ("×355"): a five-digit percentage off a tiny
 * previous window is noise nobody can picture.
 */
export function formatChange(change: number): string {
  if (change >= 9) return `×${Math.round(change + 1)}`;
  const pct = Math.round(change * 100);
  if (pct === 0) return "0%";
  return `${pct > 0 ? "+" : "−"}${Math.abs(pct)}%`;
}

/** "45%" from 0.45. */
export function formatShare(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`;
}

/** Minutes as a reader would say them: "under a minute", "18 min", "3.5 h", "2.1 days". */
export function formatMinutes(minutes: number): string {
  if (minutes < 1) return "Under a minute";
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = minutes / 60;
  if (hours < 48) return `${hours < 10 ? hours.toFixed(1).replace(/\.0$/, "") : Math.round(hours)} h`;
  const days = hours / 24;
  return `${days.toFixed(1).replace(/\.0$/, "")} days`;
}

export const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const WEEKDAY_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** The weekday with the most sales, or `null` when nothing sold. */
export function bestWeekday(points: { weekday: number; sales: number; orders: number }[]) {
  const best = points.reduce<(typeof points)[number] | null>(
    (top, point) => (point.sales > 0 && (!top || point.sales > top.sales) ? point : top),
    null,
  );
  return best ? { ...best, name: WEEKDAY_LONG[best.weekday] ?? "" } : null;
}

/** Sum of the last `days` daily points — for "today" / "this week" sparklines and tallies. */
export function lastDays<T extends { sales: number; orders: number }>(points: T[], days: number) {
  const window = points.slice(-days);
  return {
    sales: window.reduce((sum, p) => sum + p.sales, 0),
    orders: window.reduce((sum, p) => sum + p.orders, 0),
  };
}

/** How long ago, compactly: "12m", "3h", "2d", "5w". */
export function formatAge(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return days < 14 ? `${days}d` : `${Math.floor(days / 7)}w`;
}
