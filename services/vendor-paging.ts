import { apiFetch } from "./http";

/** The vendor list endpoints' maximum page. Asking for more is clamped, not honoured. */
export const VENDOR_MAX_PAGE = 100;

/**
 * 2,000 rows. Past that, loading a whole list at once stops being reasonable
 * and the screen needs paging of its own.
 */
const PAGE_BUDGET = 20;

/**
 * Every row of a `limit`/`offset` vendor list, not only the first page.
 *
 * `/vendor/orders`, `/vendor/customers` and `/vendor/reviews` default to 30 rows
 * when no limit is sent. Asking once meant a shop with a busy month saw its
 * thirty newest orders and counted "new orders" off those alone.
 */
export async function fetchAllVendorPages<T>(path: string, query: Record<string, string | number | undefined> = {}) {
  const collected: T[] = [];
  for (let page = 0; page < PAGE_BUDGET; page += 1) {
    const rows = await apiFetch<T[]>(path, {
      query: { ...query, limit: VENDOR_MAX_PAGE, offset: page * VENDOR_MAX_PAGE },
      revalidate: false,
    });
    collected.push(...rows);
    if (rows.length < VENDOR_MAX_PAGE) break;
    if (page === PAGE_BUDGET - 1) {
      console.warn(`[vendor] Stopped after ${PAGE_BUDGET * VENDOR_MAX_PAGE} rows of ${path}; the list is incomplete.`);
    }
  }
  return collected;
}
