import type { BusinessHours } from "@/types/vendor";

/**
 * The "get your store ready" checklist on the Seller Center dashboard.
 *
 * Every item is read off the store's real records — the profile, the catalogue,
 * the wallet, the service schedule — never off a flag the vendor ticks, so it
 * cannot claim a step is done when shoppers would still see a gap. A product
 * shop and a service business get different lists: a plumber has no products to
 * add and no opening hours to set, but does need a listing and a schedule.
 */

export type OnboardingFacts = {
  sellsProducts: boolean;
  offersServices: boolean;
  hasLogo: boolean;
  hasBanner: boolean;
  description: string | null | undefined;
  /** `undefined` while the count is still loading. */
  productCount: number | undefined;
  serviceCount: number | undefined;
  payoutSet: boolean | undefined;
  businessHours: BusinessHours | null | undefined;
  /** Whether any listing has at least one active weekly availability rule. */
  availabilitySet: boolean | undefined;
  /** Completed product orders plus completed bookings. */
  fulfilledCount: number | undefined;
};

export type OnboardingItemId =
  | "branding"
  | "description"
  | "first-product"
  | "first-service"
  | "payout"
  | "opening-hours"
  | "availability"
  | "first-order";

export type OnboardingItem = {
  id: OnboardingItemId;
  title: string;
  /** One line on why it matters, shown under the title while it is still to do. */
  detail: string;
  done: boolean;
  optional: boolean;
  /** Where the vendor goes to do it. */
  href: string;
  action: string;
  /** The Resources guide that walks through it. */
  guide: { slug: string; title: string };
};

export type OnboardingState = {
  /** False until every fact has loaded, so the list never flashes "0 of 6". */
  ready: boolean;
  items: OnboardingItem[];
  doneCount: number;
  total: number;
  /** Every required item done — the checklist has nothing left to ask for. */
  complete: boolean;
};

/** A description shorter than this reads as a placeholder ("shop", "test"). */
export const MIN_DESCRIPTION_LENGTH = 30;

/** Hours count as set once at least one day is open with a real time range. */
export function hasOpeningHours(hours: BusinessHours | null | undefined): boolean {
  if (!hours) return false;
  return Object.values(hours).some((day) => day && !day.closed && Boolean(day.open) && Boolean(day.close));
}

export function hasStoreDescription(description: string | null | undefined): boolean {
  return (description ?? "").trim().length >= MIN_DESCRIPTION_LENGTH;
}

const GUIDES = {
  tour: { slug: "seller-center-tour", title: "Your Seller Center at a glance" },
  start: { slug: "start-selling-on-odos", title: "How to start selling or offering services on Odos" },
  products: { slug: "add-your-first-product", title: "Add products that sell" },
  services: { slug: "set-up-service-listings", title: "Set up your service listings" },
  paid: { slug: "get-paid", title: "Get paid: earnings and withdrawals" },
  bookings: { slug: "manage-bookings-and-quotes", title: "Manage bookings and quotes" },
  faq: { slug: "selling-on-odos-faq", title: "Selling on Odos: common questions" },
} as const;

export function buildOnboarding(facts: OnboardingFacts): OnboardingState {
  const { sellsProducts, offersServices } = facts;
  // A service-only business works to a booking schedule, not shop hours.
  const needsHours = sellsProducts;
  const needsAvailability = offersServices;

  const ready =
    facts.payoutSet !== undefined &&
    facts.fulfilledCount !== undefined &&
    facts.businessHours !== undefined &&
    (!sellsProducts || facts.productCount !== undefined) &&
    (!offersServices || facts.serviceCount !== undefined) &&
    // No listings means no schedule to read; that item is simply not done yet.
    (!needsAvailability || facts.serviceCount === 0 || facts.availabilitySet !== undefined);

  const items: OnboardingItem[] = [
    {
      id: "branding",
      title: "Add your logo and banner",
      detail: "Shoppers recognise a store by its logo. The banner is the first thing on your storefront.",
      done: facts.hasLogo && facts.hasBanner,
      optional: false,
      href: "/seller/store#branding",
      action: facts.hasLogo || facts.hasBanner ? (facts.hasLogo ? "Add a banner" : "Add a logo") : "Add branding",
      guide: GUIDES.tour,
    },
    {
      id: "description",
      title: "Describe your store",
      detail: "A few sentences on what you sell or do, and where. It shows on your storefront and in search.",
      done: hasStoreDescription(facts.description),
      optional: false,
      href: "/seller/store#details",
      action: "Write a description",
      guide: GUIDES.start,
    },
  ];

  if (sellsProducts) {
    items.push({
      id: "first-product",
      title: "List your first product",
      detail: "Clear photos, a price and stock. Your storefront is empty until one is live.",
      done: (facts.productCount ?? 0) > 0,
      optional: false,
      href: "/seller/products/new",
      action: "Add a product",
      guide: GUIDES.products,
    });
  }

  if (offersServices) {
    items.push({
      id: "first-service",
      title: "List your first service",
      detail: "What you do, how you price it and where you work. An admin reviews it before it goes live.",
      done: (facts.serviceCount ?? 0) > 0,
      optional: false,
      href: "/seller/services",
      action: "Add a service",
      guide: GUIDES.services,
    });
  }

  items.push({
    id: "payout",
    title: "Set up your payout account",
    detail: "Mobile money or bank details, so your earnings have somewhere to go.",
    done: facts.payoutSet === true,
    optional: false,
    href: "/seller/wallet#payout-account",
    action: "Add payout details",
    guide: GUIDES.paid,
  });

  if (needsHours) {
    items.push({
      id: "opening-hours",
      title: "Set your opening hours",
      detail: "Shoppers see when you are open, and when to expect a reply.",
      done: hasOpeningHours(facts.businessHours),
      optional: false,
      href: "/seller/store#opening-hours",
      action: "Set hours",
      guide: GUIDES.tour,
    });
  }

  if (needsAvailability) {
    items.push({
      id: "availability",
      title: "Set when you take bookings",
      detail: "Your weekly availability decides which times customers can book.",
      done: facts.availabilitySet === true,
      optional: false,
      href: "/seller/services",
      action: "Set availability",
      guide: GUIDES.bookings,
    });
  }

  items.push({
    id: "first-order",
    title: sellsProducts ? "Fulfil your first order" : "Complete your first booking",
    detail: sellsProducts
      ? "Confirm, pack and hand it over. Your first delivered order earns your first review."
      : "Accept, do the work and mark it done. Your first finished job earns your first review.",
    done: (facts.fulfilledCount ?? 0) > 0,
    optional: true,
    href: sellsProducts ? "/seller/orders" : "/seller/bookings",
    action: sellsProducts ? "Go to orders" : "Go to bookings",
    guide: sellsProducts ? GUIDES.faq : GUIDES.bookings,
  });

  const doneCount = items.filter((item) => item.done).length;
  return {
    ready,
    items,
    doneCount,
    total: items.length,
    complete: items.every((item) => item.done || item.optional),
  };
}

/** localStorage path for "hide the checklist", one per store. */
export function onboardingDismissKey(storeKey: string): string {
  // Store slugs are lowercase and hyphenated; dots would split the storage path.
  return `seller.onboarding-dismissed.${storeKey.replace(/[^a-z0-9_-]/gi, "_")}`;
}
