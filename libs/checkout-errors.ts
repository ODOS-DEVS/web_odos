import { MAX_LINE_QUANTITY } from "./cart";

/** The cart fields a checkout refusal is matched against. */
export type ProblemLine = { key: string; productId: string; name: string; quantity: number };

export type CheckoutFix =
  | { kind: "setQuantity"; quantity: number }
  | { kind: "remove" }
  | { kind: "removeVoucher" };

export type CheckoutProblem = {
  /** What to tell the shopper — the API's sentence, with any raw product id replaced by its name. */
  message: string;
  /** The cart line the refusal is about, when it names one. */
  lineKey?: string;
  /** The one-click repair, when the message says what would work. */
  fix?: CheckoutFix;
};

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Turn a refused checkout (400/409) into something the shopper can act on in place.
 *
 * Since the reservation model (BIZ-004) the API refuses a line before any
 * payment with a sentence naming it: "Only 3 left in stock for X.", "X is out
 * of stock.", "The flash sale price for X is limited to 1 per customer; you can
 * add 0 more.", a voucher that hit its limit. Those were shown in a toast that
 * disappeared, with the shopper left to find the line in their cart. Some
 * messages also carry a raw product id ("Product vendor-product-… is no longer
 * available for checkout.") — mapped back to the name in the cart here.
 */
export function describeCheckoutProblem(
  rawMessage: string,
  lines: ProblemLine[],
  /** The cart's own per-line cap: offering "Change to 50" when a line can hold 20 would not do what it says. */
  maxPerLine: number = MAX_LINE_QUANTITY,
): CheckoutProblem {
  let message = rawMessage.trim();

  // The line the refusal names: by id (then rewritten to the name), else by name.
  let line = lines.find((l) => l.productId && message.includes(l.productId));
  if (line) {
    message = message
      .replace(new RegExp(`Product ${escape(line.productId)} is no longer available for checkout\\.?`), `${line.name} is no longer available.`)
      .replace(new RegExp(escape(line.productId), "g"), line.name);
  } else {
    // Longest name first, so "Rice 5kg" doesn't claim a message about "Rice 5kg bag".
    line = [...lines].sort((a, b) => b.name.length - a.name.length).find((l) => l.name && message.includes(l.name));
  }
  // An id we can't map is still not something to show a shopper.
  message = message.replace(/\b(?:vendor|admin)-product-[0-9a-f]+\b/gi, "an item in your cart");

  if (/promo code|voucher/i.test(message) && !line) {
    return { message, fix: { kind: "removeVoucher" } };
  }
  if (!line) return { message };

  const onlyLeft = message.match(/Only (\d+) left/i);
  if (onlyLeft) {
    const left = Math.min(Number(onlyLeft[1]), maxPerLine);
    return { message, lineKey: line.key, fix: left > 0 && left < line.quantity ? { kind: "setQuantity", quantity: left } : { kind: "remove" } };
  }
  const canAdd = message.match(/you can add (\d+) more/i);
  if (canAdd) {
    const more = Math.min(Number(canAdd[1]), maxPerLine);
    return { message, lineKey: line.key, fix: more > 0 && more < line.quantity ? { kind: "setQuantity", quantity: more } : { kind: "remove" } };
  }
  if (/out of stock|no longer available|sold out|reached it/i.test(message)) {
    return { message, lineKey: line.key, fix: { kind: "remove" } };
  }
  return { message, lineKey: line.key };
}
