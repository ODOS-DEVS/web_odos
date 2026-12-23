/**
 * Size and colour choice (UX-016).
 *
 * Both used to be preselected to the first option, and the card's quick-add
 * added sizes[0]/colors[0], so a shopper got size S in Gold without choosing
 * either, and a wrong-size order turned into a return. An option is now
 * preselected only when it is the only one.
 */
type Options = { sizes: string[]; colors: string[] };

export function initialOption(options: string[]): string | null {
  return options.length === 1 ? options[0] : null;
}

/** What still has to be chosen before this can go in the cart, as a button label, or null. */
export function missingChoice(product: Options, size: string | null, color: string | null): string | null {
  if (product.sizes.length > 0 && !size) return "Select a size";
  if (product.colors.length > 0 && !color) return "Select a colour";
  return null;
}

/** A quick add from a card can only work when there is nothing to choose. */
export function needsChoosing(product: Options): boolean {
  return product.sizes.length > 1 || product.colors.length > 1;
}
