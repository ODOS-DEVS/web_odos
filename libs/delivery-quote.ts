/** What a delivery quote means for the shopper: the choices, the price, and which shops arrive together. */

import type { DeliveryQuoteRead } from "@/types/api";
import type { DeliveryQuote, PackageQuote } from "@/types/delivery";
import { titleFromSlugLike } from "./format";

export function toDeliveryQuote(q: DeliveryQuoteRead): DeliveryQuote {
  return {
    options: q.options.map((o) => ({
      id: o.id,
      title: o.title,
      subtitle: o.subtitle,
      eta: o.eta,
      amount: o.amount,
      badge: o.badge ?? null,
      available: o.available,
      unavailableReason: o.unavailable_reason ?? null,
    })),
    selected: q.selected_method,
    shippingAmount: q.shipping_amount,
    byDistance: q.pricing === "distance",
    needsPin: q.needs_pin ?? false,
    packages: (q.packages ?? []).map((p) => ({
      storeId: p.store_id ?? null,
      storeName: p.store_name ?? null,
      itemsSubtotal: p.items_subtotal,
      deliveryFee: p.delivery_fee,
      feeWaived: Boolean(p.fee_waived),
      freeThreshold: p.free_threshold ?? 0,
      amountToFreeDelivery: p.amount_to_free_delivery ?? null,
      trip: p.trip ?? null,
    })),
  };
}

/** The price isn't known yet: it depends on the address, which isn't on the map. Collecting needs no address. */
export const awaitsPin = (quote: Pick<DeliveryQuote, "needsPin" | "selected">) =>
  quote.needsPin && quote.selected !== "collect";

/** What delivery costs, or null while it can't be said. */
export const quotedShipping = (quote: DeliveryQuote | undefined): number | null =>
  !quote || awaitsPin(quote) ? null : quote.shippingAmount;

/** Packages in the order they came, with those that arrive together side by side. */
export function groupByVisit<T>(packages: readonly T[], tripOf: (pkg: T) => number | null): T[][] {
  const trips = new Map<number, T[]>();
  const visits: T[][] = [];
  for (const pkg of packages) {
    const trip = tripOf(pkg);
    const together = trip === null ? undefined : trips.get(trip);
    if (together) {
      together.push(pkg);
      continue;
    }
    const visit = [pkg];
    visits.push(visit);
    if (trip !== null) trips.set(trip, visit);
  }
  return visits;
}

export const quoteVisits = (quote: DeliveryQuote): PackageQuote[][] => groupByVisit(quote.packages, (pkg) => pkg.trip);

/** "Adom Fabrics, Kofi Shoes and Osu Bags" */
export function shopNames(packages: readonly { storeName: string | null }[]): string {
  return new Intl.ListFormat("en-GB").format(
    packages.map((pkg) => (pkg.storeName ? titleFromSlugLike(pkg.storeName) : "Shop")),
  );
}

/** How an order from several shops arrives; null when there is only one shop. */
export function visitsSentence(visits: readonly (readonly { storeName: string | null }[])[]): string | null {
  const shops = visits.flat();
  if (shops.length < 2) return null;
  if (visits.length === 1) return `${shopNames(shops)} arrive together, in one visit.`;
  return `Your order arrives in ${visits.length} visits.`;
}

/** The small line under "Delivery" in an order summary. */
export function visitsNote(shops: number, visits: number): string {
  if (shops < 2) return "From 1 shop";
  return `${shops} shops, ${visits === 1 ? "in one visit" : `${visits} visits`}`;
}
