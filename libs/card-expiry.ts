/**
 * Is a saved card past its expiry date?
 *
 * ODOS stores `expiry` as the user typed it — "MM/YY" — because the card is
 * never charged from here: checkout hands off to the provider's hosted page.
 * So this is a display concern, not a payment one, and it belongs on the
 * client rather than in a migration.
 *
 * Shown because a card that expired two years ago is noise in a list someone
 * is choosing from, and silently listing it is worse than saying so.
 */

export type ExpiryState = "unknown" | "valid" | "expiring" | "expired";

/** `MM/YY`, tolerating spaces, a dash, or a four-digit year. */
const SHAPE = /^(\d{1,2})\s*[/-]\s*(\d{2}|\d{4})$/;

export function cardExpiryState(expiry: string | null | undefined, now = new Date()): ExpiryState {
  if (!expiry) return "unknown";
  const match = SHAPE.exec(expiry.trim());
  if (!match) return "unknown";

  const month = Number(match[1]);
  if (month < 1 || month > 12) return "unknown";

  const rawYear = Number(match[2]);
  const year = match[2].length === 2 ? 2000 + rawYear : rawYear;

  // A card is valid through the *end* of its expiry month, so compare against
  // the first day of the following month. Treating the 1st as already expired
  // would wrongly retire a card with up to 30 days left on it.
  const expiresAfter = new Date(Date.UTC(year, month, 1));
  const soon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2, 1));

  if (now >= expiresAfter) return "expired";
  if (expiresAfter <= soon) return "expiring";
  return "valid";
}
