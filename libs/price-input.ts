/**
 * Parsing a cedi amount as the seller types it (UX-013).
 *
 * The price fields used to strip every non-digit on each keystroke, so
 * "150.50" became 15050 and "9.99" became 999. The product went to review
 * at a hundred times its price and nothing said so. A keystroke the field
 * can't take is now refused: the value stays as it was and the field says why.
 * The digits typed are never changed into a different number.
 *
 * Since D9 (Agent 4, 9bdc46d) the API stores prices as NUMERIC(12,2), so up
 * to two decimal places are accepted. Set PESEWAS_SUPPORTED back to false
 * only if a deployment's API predates that.
 */
export const PESEWAS_SUPPORTED = true;

export type PriceEdit = {
  /** What the field should now hold. */
  value: string;
  /** Why the keystroke was refused, or null if it was accepted. */
  notice: string | null;
};

export function editCedis(previous: string, raw: string, allowPesewas: boolean = PESEWAS_SUPPORTED): PriceEdit {
  const typed = raw.trim();
  if (typed === "") return { value: "", notice: null };
  if (/^\d+$/.test(typed)) return { value: typed, notice: null };

  const decimal = /^\d*[.,]\d*$/.test(typed);
  if (decimal && allowPesewas) {
    const normalised = typed.replace(",", ".");
    if (/^\d*\.\d{0,2}$/.test(normalised)) return { value: normalised, notice: null };
    return { value: previous, notice: "Use at most two decimal places, e.g. 150.50." };
  }
  if (decimal) {
    const whole = typed.split(/[.,]/)[0] || "0";
    return {
      value: previous,
      notice: `Whole cedis only for now, so pesewas can't be saved yet. Enter ${whole} or ${Number(whole) + 1}.`,
    };
  }
  return { value: previous, notice: "Numbers only. For GH₵1,500, type 1500." };
}

/**
 * A cedi amount as the API takes it: at most 2 decimal places, sent as text
 * (UX-013 / D9). This replaces Math.round, which turned 150.50 into 151.
 */
export function cedisWire(value: number): string {
  return String(Math.round(value * 100) / 100);
}
