import type { CartGroup, CartLine } from "@/types/cart";
import type { Product, Store } from "@/types/catalog";
import { formatMoney } from "./format";

export const MAX_LINE_QUANTITY = 20;

export const lineKey = (productId: string, size?: string | null, color?: string | null) =>
  [productId, size ?? "", color ?? ""].join("|");

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
/**
 * What a line actually costs the shopper: the privately agreed price when
 * there is one, otherwise the list price. The server recomputes this from the
 * agreement itself at checkout — this exists so the cart does not quote a
 * figure the shopper will not be charged.
 */
export const lineUnitPrice = (line: CartLine) => line.negotiatedUnitPrice ?? line.price;

export const cartSubtotal = (lines: CartLine[]) =>
  lines.reduce((sum, l) => sum + lineUnitPrice(l) * l.quantity, 0);
export const maxQuantity = (line: CartLine) => Math.max(1, Math.min(line.stock || MAX_LINE_QUANTITY, MAX_LINE_QUANTITY));

/**
 * The cart with today's prices and stock. `notes` says what changed, by line key. An agreed price
 * stands whatever the list price does, so a change to the list price isn't worth a note there.
 */
export function refreshLines(lines: CartLine[], products: Product[]): { lines: CartLine[]; notes: Record<string, string> } {
  const byId = new Map(products.map((p) => [p.id, p]));
  const notes: Record<string, string> = {};
  let changed = false;
  const next = lines.map((line) => {
    const product = byId.get(line.productId);
    if (!product || (product.price === line.price && product.stock === line.stock)) return line;
    changed = true;
    const fresh = { ...line, price: product.price, stock: product.stock };
    fresh.quantity = Math.min(line.quantity, maxQuantity(fresh));
    const note = [
      line.negotiatedUnitPrice == null &&
        product.price !== line.price &&
        `Price changed from ${formatMoney(line.price)} to ${formatMoney(product.price)}.`,
      fresh.quantity < line.quantity && `Only ${fresh.quantity} left, so we changed the quantity.`,
    ]
      .filter(Boolean)
      .join(" ");
    if (note) notes[line.key] = note;
    return fresh;
  });
  return { lines: changed ? next : lines, notes };
}

/** Groups lines by vendor. Each group is delivered (and paid out) separately. */
export function groupLines(
  lines: CartLine[],
  stores: Map<string, Store>,
  { storesLoaded = false }: { storesLoaded?: boolean } = {},
): CartGroup[] {
  const groups = new Map<string, CartGroup>();
  for (const line of lines) {
    const id = line.storeId ?? "unknown";
    const store = line.storeId ? stores.get(line.storeId) : undefined;
    /**
     * The shop is gone: suspended, closed, or on holiday.
     *
     * `/catalog/stores` only lists shops that can sell, so a line whose store
     * is not in that map is a line nobody can fulfil. A cart is a local
     * snapshot -- price and stock are whatever they were when the item was
     * added -- so this was invisible until checkout refused the order, after
     * the shopper had entered an address and picked a payment method.
     *
     * Only trusted once the store list has actually arrived. Before that every
     * line looks unresolvable, and flagging them would condemn a healthy cart
     * for the duration of a page load.
     */
    const unavailable = storesLoaded && Boolean(line.storeId) && !store;
    const group = groups.get(id) ?? {
      storeId: line.storeId,
      store,
      name: store?.name ?? "Vendor",
      lines: [],
      subtotal: 0,
      unavailable,
    };
    group.lines.push(line);
    group.subtotal += lineUnitPrice(line) * line.quantity;
    groups.set(id, group);
  }
  return [...groups.values()];
}
