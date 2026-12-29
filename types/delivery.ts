/** `collect` is the shopper fetching it from the shop, so nothing is delivered. */
export type DeliverySpeed = "economy" | "express" | "same_day" | "collect";

export type DeliveryOption = {
  id: DeliverySpeed;
  title: string;
  subtitle: string;
  eta: string;
  amount: number;
  badge: string | null;
  available: boolean;
  unavailableReason: string | null;
};

/** One shop's part of a quote. */
export type PackageQuote = {
  storeId: string | null;
  storeName: string | null;
  itemsSubtotal: number;
  deliveryFee: number;
  feeWaived: boolean;
  freeThreshold: number;
  amountToFreeDelivery: number | null;
  /** Packages with the same number arrive together, with one rider. Null: the shop sends its own. */
  trip: number | null;
};

export type DeliveryQuote = {
  options: DeliveryOption[];
  selected: DeliverySpeed;
  shippingAmount: number;
  /** Prices go by distance. While ODOS has that switched off, every quote is a flat fee. */
  byDistance: boolean;
  /** The delivery price depends on the address, and there is no map pin for it yet. */
  needsPin: boolean;
  packages: PackageQuote[];
};
