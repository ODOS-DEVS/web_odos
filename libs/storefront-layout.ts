import type { Store } from "@/types/catalog";

export type StorefrontLayoutInput = {
  offerings: Store["offerings"];
  productCount: number;
  serviceCount: number;
  productsPending: boolean;
};

export type StorefrontLayout = {
  /** The products block (grid, skeleton or "hasn't listed any products yet"). */
  showProducts: boolean;
  /** Products / Services tab bar — only when there is genuinely something on both sides. */
  showTabs: boolean;
  /** Delivery card and delivery offer: about goods, meaningless for a services-only provider. */
  showDelivery: boolean;
  /** No goods to show: the page is a provider profile, so copy talks about bookings, not "also". */
  servicesOnly: boolean;
};

/**
 * What a storefront shows, from what the business offers and what it has listed.
 *
 * A services-only provider used to get the shop layout: an empty "hasn't listed
 * any products yet" grid under its services and a "Delivered by …" card for a
 * business that delivers nothing. A product shop with nothing listed keeps the
 * empty state — that is the honest answer for a shop.
 */
export function storefrontLayout({
  offerings,
  productCount,
  serviceCount,
  productsPending,
}: StorefrontLayoutInput): StorefrontLayout {
  const sellsGoods = offerings.includes("products") || productCount > 0;
  const hasServices = serviceCount > 0;
  const showProducts =
    productCount > 0 || (sellsGoods && (productsPending || !hasServices));
  const servicesOnly = !showProducts && (hasServices || offerings.includes("services"));
  return {
    showProducts,
    showTabs: productCount > 0 && hasServices,
    showDelivery: sellsGoods && !servicesOnly,
    servicesOnly,
  };
}
