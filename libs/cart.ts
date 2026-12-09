import type { CartGroup, CartLine } from "@/types/cart";
import type { Store } from "@/types/catalog";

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
    group.subtotal += line.price * line.quantity;
    groups.set(id, group);
  }
  return [...groups.values()];
}
