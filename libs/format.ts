import CONFIG from "@/utils/config";

const { CURRENCY, LOCALE } = CONFIG;

const money = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: CURRENCY,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const moneyWhole = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatMoney(value: number) {
  return money.format(value);
}

/** Drops the decimals when the amount is a whole number ("GH₵40" not "GH₵40.00"). */
export function formatMoneyCompact(value: number) {
  return Number.isInteger(value) ? moneyWhole.format(value) : money.format(value);
}

// Fixed time zone keeps server and client output identical (no hydration drift).
const date = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const dateTime = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
});

/**
 * `Intl.format` throws "Invalid time value" on an unparseable date, which takes down the whole
 * page it renders in — a missing or misnamed timestamp field should degrade to a dash, not a
 * crash. (It already did: a vendor order's timeline arrives on `occurred_at`, and reading the
 * wrong key here crashed the order detail page.)
 */
function safeFormat(formatter: Intl.DateTimeFormat, iso: string | null | undefined) {
  if (!iso) return "—";
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? "—" : formatter.format(parsed);
}

export function formatDate(iso: string | null | undefined) {
  return safeFormat(date, iso);
}

export function formatDateTime(iso: string | null | undefined) {
  return safeFormat(dateTime, iso);
}

const chatClockTime = new Intl.DateTimeFormat(LOCALE, { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
const chatWeekday = new Intl.DateTimeFormat(LOCALE, { weekday: "short", timeZone: "UTC" });
const chatShortDate = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", timeZone: "UTC" });

function utcStartOfDay(d: Date) {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Always a clock time ("9:49 AM") — for the timestamp inside a single chat bubble. */
export function formatChatTime(iso: string) {
  return chatClockTime.format(new Date(iso));
}

/** WhatsApp/iMessage-style relative stamp for a chat thread list: time today, "Yesterday", weekday within a week, else a short date. */
export function formatChatListTime(iso: string) {
  const target = new Date(iso);
  const diffDays = Math.round((utcStartOfDay(new Date()) - utcStartOfDay(target)) / 86_400_000);
  if (diffDays <= 0) return chatClockTime.format(target);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return chatWeekday.format(target);
  return chatShortDate.format(target);
}

/** The sticky day divider ("Today" / "Yesterday" / "13 Oct") shown between message groups in a thread. */
export function formatChatDayDivider(iso: string) {
  const target = new Date(iso);
  const diffDays = Math.round((utcStartOfDay(new Date()) - utcStartOfDay(target)) / 86_400_000);
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return chatShortDate.format(target);
}

export function formatCount(value: number) {
  return new Intl.NumberFormat(LOCALE, { notation: "compact" }).format(value);
}

/**
 * The largest saving ODOS will advertise on a badge.
 *
 * The audit found "-99%" live on the homepage, on a product reduced from
 * GH₵100 to GH₵1. Whether or not that was a real price, a badge that extreme
 * reads as a mistake or a trick, and it sits next to every honest reduction on
 * the page.
 *
 * Above this the badge is withheld and the struck-through price is simply not
 * shown -- the product still sells at its price. This is a display rule, not a
 * pricing rule: a vendor's own numbers are not altered.
 */
export const MAX_ADVERTISED_DISCOUNT = 90;

export function discountPercent(price: number, compareAt?: number | null) {
  if (!compareAt || compareAt <= price) return 0;
  const off = Math.round(((compareAt - price) / compareAt) * 100);
  // Reported as no discount rather than clamped to 90: clamping would show a
  // "-90%" badge on something that is not 90% off, which trades one wrong
  // number for a different wrong number.
  return off > MAX_ADVERTISED_DISCOUNT ? 0 : off;
}

/**
 * Turns a snake_cased name into something presentable ("dimar_beauty_hub" → "Dimar Beauty Hub").
 *
 * Some store and chat-counterpart titles arrive underscored. This is a display-side patch over
 * that data, not a fix: the stored title is what should change. Names without an underscore are
 * passed through untouched, so a deliberately lowercased brand is left alone.
 */
export function titleFromSlugLike(value: string): string {
  if (!value.includes("_")) return value;
  return value
    .replace(/_+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase())
    .trim();
}
