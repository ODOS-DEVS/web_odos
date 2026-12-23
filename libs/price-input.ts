/**
 * Parsing a cedi amount as the seller types it (UX-013, D20).
 *
 * Round 1: the price fields stripped every non-digit on each keystroke, so
 * "150.50" became 15050. Round 2 (reopen): the comma was then read as a
 * decimal point, so "1,500" typed the way Ghana writes it saved as 1.50, and
 * the only warning vanished on blur.
 *
 * The rule now (D20):
 * - the field keeps exactly what the seller typed: digits, thousands commas
 *   and one decimal point;
 * - a comma is only ever a thousands separator ("1,500.50" → 1500.50), never
 *   a decimal point;
 * - text that is not yet a clear amount ("1,50", "9,99") gives no amount at
 *   all, and the field says why until it is fixed;
 * - a keystroke that can never become an amount (letters, a third decimal,
 *   a second point, non-ASCII digits) is refused and the field says why.
 *
 * Since D9 the API stores prices as NUMERIC(12,2), so up to two decimal
 * places are accepted. Set PESEWAS_SUPPORTED back to false only if a
 * deployment's API predates that.
 */
export const PESEWAS_SUPPORTED = true;

export type PriceEdit = {
  /** What the field should now hold. */
  value: string;
  /** Why the keystroke was refused, or null if it was accepted. */
  notice: string | null;
};

/** What the text in a price field amounts to. */
export type ParsedCedis = {
  /** The amount, or null if the field is empty or not a clear amount. */
  amount: number | null;
  /** The amount as plain text for the form ("1500.50"), or "" when there is none. */
  canonical: string;
  /** Why the text is not an amount, or null if it is one (or empty). */
  problem: string | null;
};

const PLAIN = /^\d*\.?\d*$/;
const GROUPED = /^\d{1,3}(,\d{3})+(\.\d*)?$/;

/** Reads the field's text. Never guesses: anything ambiguous gives no amount. */
export function parseCedis(text: string, allowPesewas: boolean = PESEWAS_SUPPORTED): ParsedCedis {
  const typed = text.trim();
  const none = (problem: string | null): ParsedCedis => ({ amount: null, canonical: "", problem });
  if (typed === "") return none(null);

  let plain: string;
  if (PLAIN.test(typed)) plain = typed;
  else if (GROUPED.test(typed)) plain = typed.replace(/,/g, "");
  else if (/^\d+,\d{1,2}$/.test(typed)) {
    return none(`Use a point for pesewas, e.g. ${typed.replace(",", ".")}. Commas only separate thousands, as in 1,500.`);
  } else if (/^[\d.,]+$/.test(typed)) {
    return none("Commas only separate thousands, as in 1,500 or 12,000.50.");
  } else return none("Numbers only, e.g. 1,500 or 1500.50.");

  if (plain === "." ) return none("Enter an amount, e.g. 150 or 150.50.");
  const [whole, decimals = ""] = plain.split(".");
  if (decimals.length > 2) return none("Use at most two decimal places, e.g. 150.50.");
  if (!allowPesewas && /[1-9]/.test(decimals)) {
    const cedis = Number(whole || "0");
    return none(`Whole cedis only for now. Enter ${cedis} or ${cedis + 1}.`);
  }
  const amount = Number(plain);
  if (!Number.isFinite(amount)) return none("Enter an amount, e.g. 150 or 150.50.");
  return { amount, canonical: String(Math.round(amount * 100) / 100), problem: null };
}

/**
 * Filters one change to the field. The text is kept as typed — commas
 * included — unless it can never become an amount, in which case the field
 * keeps its previous text and the notice says why.
 */
export function editCedis(previous: string, raw: string, allowPesewas: boolean = PESEWAS_SUPPORTED): PriceEdit {
  const typed = raw.trim();
  if (typed === "") return { value: "", notice: null };
  if (!/^[\d.,]+$/.test(typed)) return { value: previous, notice: "Numbers only, e.g. 1,500 or 1500.50." };
  if ((typed.match(/\./g) ?? []).length > 1) return { value: previous, notice: "Only one decimal point, e.g. 1500.50." };
  const decimals = typed.includes(".") ? typed.slice(typed.indexOf(".") + 1) : "";
  if (decimals.includes(",")) return { value: previous, notice: "Commas go before the decimal point, as in 1,500.50." };
  if (decimals.length > 2) return { value: previous, notice: "Use at most two decimal places, e.g. 150.50." };
  if (!allowPesewas && typed.includes(".")) {
    const whole = Number(typed.split(".")[0].replace(/,/g, "") || "0");
    return { value: previous, notice: `Whole cedis only for now. Enter ${whole} or ${whole + 1}.` };
  }
  return { value: raw, notice: null };
}

/**
 * A cedi amount as the API takes it: at most 2 decimal places, sent as text
 * (UX-013 / D9). This replaces Math.round, which turned 150.50 into 151.
 */
export function cedisWire(value: number): string {
  return String(Math.round(value * 100) / 100);
}
