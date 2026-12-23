/**
 * How many cards a home-page row shows: a full shelf of eight, or one tidy
 * row of four.
 *
 * Product grids are four across on a desktop. Six or seven cards leave a
 * ragged second row, so a section with fewer than eight shows its first four
 * and lets the "see all" link carry the rest. Fewer than four are shown as
 * they are; padding a row with filler is worse than a short one.
 *
 * `limit` is an administrator's cap from the homepage layout. It can lower the
 * shelf, never raise it past eight.
 */
export const FULL_SHELF = 8;
export const ONE_ROW = 4;

export function shelfCount(available: number, limit?: number | null): number {
  const cap = Math.min(available, limit && limit > 0 ? limit : FULL_SHELF, FULL_SHELF);
  if (cap >= FULL_SHELF) return FULL_SHELF;
  return Math.min(cap, ONE_ROW);
}

export function shelf<T>(items: readonly T[], limit?: number | null): T[] {
  return items.slice(0, shelfCount(items.length, limit));
}

/** Market tiles: one row of five at most. */
export const MARKETS_SHOWN = 5;

/**
 * The services the home page asks for; it shows four or eight of them. Shared
 * by the server prefetch and the section so both read one cache entry.
 */
export const HOME_SERVICES_QUERY = { limit: 8 };
