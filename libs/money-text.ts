/**
 * One money format (D20, UX-026): "GH₵1,500.50".
 *
 * The web formats its own figures with `formatMoney`, but some text arrives
 * already written by the server — notification bodies ("We're refunding
 * GHS 169.00"), voucher rewards ("GHS 25 OFF") and refusal messages. This
 * rewrites the amounts in such text with the same formatter, so a shopper
 * never sees two currency styles on one screen.
 *
 * Pure (the formatter is passed in) so it can be tested without app config.
 */
const SERVER_AMOUNT = /\b(?:GHS|GH¢|GHC|Ghc|GH₵)\s?(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?(?![\d.,]*\d)/g;

export function rewriteMoneyText(text: string, format: (value: number) => string): string;
export function rewriteMoneyText(text: string | null, format: (value: number) => string): string | null;
export function rewriteMoneyText(text: string | null, format: (value: number) => string) {
  if (!text) return text;
  return text.replace(SERVER_AMOUNT, (_, whole: string, decimals: string | undefined) => {
    const value = Number(whole.replace(/,/g, "") + (decimals ?? ""));
    const formatted = format(value);
    // "GHS 25 OFF" stays short ("GH₵25 OFF"); written pesewas stay written.
    return decimals ? formatted : formatted.replace(/\.00$/, "");
  });
}

/** "1 item" / "3 items". */
export const itemCount = (count: number) => `${count} ${count === 1 ? "item" : "items"}`;
