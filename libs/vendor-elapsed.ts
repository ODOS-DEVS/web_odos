/**
 * How long something has been waiting, the way a person would say it.
 *
 * The delayed-orders banner used to print hours and minutes however long the
 * wait, so an order left over a fortnight read "unconfirmed for 387h 39m" —
 * accurate, and useless at a glance. Precision now falls away as the wait
 * grows: minutes matter in the first hours, nobody cares about them after a
 * day, and after a week the hours stop mattering too.
 *
 *   0–59 min   "40 minutes"
 *   1–3 h      "1 hour 10 minutes"
 *   3–24 h     "5 hours"
 *   1–7 days   "2 days 3 hours"
 *   7–60 days  "16 days"
 *   60+ days   "3 months"
 */
const HOUR = 60;
const DAY = 24 * HOUR;

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

export function formatElapsed(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 1) return "under a minute";
  const total = Math.floor(minutes);

  if (total < HOUR) return plural(total, "minute");

  if (total < 3 * HOUR) {
    const hours = Math.floor(total / HOUR);
    const rest = total % HOUR;
    return rest === 0 ? plural(hours, "hour") : `${plural(hours, "hour")} ${plural(rest, "minute")}`;
  }

  if (total < DAY) return plural(Math.floor(total / HOUR), "hour");

  const days = Math.floor(total / DAY);
  if (days < 7) {
    const hours = Math.floor((total % DAY) / HOUR);
    return hours === 0 ? plural(days, "day") : `${plural(days, "day")} ${plural(hours, "hour")}`;
  }

  if (days < 60) return plural(days, "day");
  return plural(Math.floor(days / 30), "month");
}

/** Minutes between an ISO timestamp and now, never negative; `null` for an unreadable date. */
export function minutesSince(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return null;
  return Math.max(0, Math.floor((now - at) / 60_000));
}

/** `formatElapsed` from a timestamp: "16 days", or "" when the date is unreadable. */
export function formatElapsedSince(iso: string | null | undefined, now = Date.now()): string {
  const minutes = minutesSince(iso, now);
  return minutes === null ? "" : formatElapsed(minutes);
}
