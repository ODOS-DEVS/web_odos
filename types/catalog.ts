/**
 * UI-level catalogue models, built from the API's wire shapes by `services/mappers.ts`.
 * Components use these; only the services know the backend's field names.
 */

export type Category = {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  imageUrl: string | null;
  subcategories: string[];
  /**
   * Products in this category, or `null` when the API did not say.
   *
   * `null` and `0` mean different things and the difference matters: `0` is
   * grounds for hiding a category, `null` is only grounds for asking.
   */
  productCount: number | null;
};

export type Store = {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  rating: number;
  city: string | null;
  region: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  email: string | null;
  whatsappUrl: string | null;
  /** Vendor-provided headline such as "Free delivery". */
  deliveryBadge: string | null;
  /** Lowest delivery fee this vendor charges, when known. */
  deliveryFeeFrom: number | null;
  isOnVacation: boolean;
  vacationMessage: string | null;
  marketSlug: string | null;
  /**
   * The owning vendor's application is approved and not suspended. Computed by the API from
   * `users.vendor_status`, so a revoked vendor loses the badge immediately — there is no
   * separate flag here that could drift. Carries no detail about how they were verified.
   */
  isVerified: boolean;
  /**
   * `unverified | pending | verified` — whether ODOS read this business's
   * certificate and accepted it. This is what the verified badge now follows.
   *
   * `isVerified` above only says the vendor's application was approved, which is
   * true of every shop a shopper can see, so it distinguished nothing. It is
   * still on the wire because the live mobile app renders it.
   */
  verificationStatus: "unverified" | "pending" | "verified";

  /* -- The public face of a service provider -- */

  /** `["products"]`, `["services"]` or both. What this business actually trades in. */
  offerings: BusinessOffering[];
  /**
   * `unverified | pending | verified` — about their *trade credentials*, which is a
   * different question from `isVerified` (the vendor account). A plumber can be an
   * approved vendor whose certificates nobody has checked yet.
   */
  providerVerification: ProviderVerification;
  providerHeadline: string | null;
  providerBio: string | null;
  providerYearsExperience: number | null;
  providerCredentials: string[];
  providerServiceAreas: string[];
  /** Subset of `provider | customer | remote | agreed`. */
  providerLocationModes: string[];
  providerPortfolioUrls: string[];
};

export type BusinessOffering = "products" | "services";
export type ProviderVerification = "unverified" | "pending" | "verified";

/** A shelf a shop arranged, with the products currently on it. */
export type StoreSection = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  coverImageUrl: string | null;
  sortOrder: number;
  products: Product[];
};

/** One shelf plus the shop it belongs to, for the section's own page. */
export type StoreSectionDetail = StoreSection & { store: Store };

export type SavedStore = { store: Store; savedAt: string };

/** A physical market a vendor trades in, e.g. "Kaneshie Market". */
export type Market = {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  sortOrder: number;
};

/** A merchandising banner the team schedules in the admin. */
export type PromoBanner = {
  id: string;
  title: string;
  subtitle: string | null;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string | null;
  /** Vendor-chosen accent colour, when set. */
  accent: string | null;
  sortOrder: number;
};

/** A merchandising campaign — the real source for the home page's deal banner. */
export type Campaign = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  bannerImageUrl: string | null;
  thumbnailImageUrl: string | null;
  /** Vendor/admin-chosen accent. Ink is derived from it — see `libs/contrast.ts`. */
  themeColor: string | null;
  isFeatured: boolean;
  displayPriority: number;
  productCount: number;
  startsAt: string | null;
  endsAt: string | null;
  /**
   * Seconds until the campaign closes, counted by the server. Preferred over comparing `endsAt`
   * to the browser clock, which is wrong often enough to matter on a countdown.
   */
  secondsRemaining: number;
};

/** A campaign plus the products in it, from `GET /catalog/campaigns/{slug}`. */
export type CampaignDetail = Campaign & {
  products: Product[];
  hasMore: boolean;
};

export type ProductTag = "new" | "popular" | "flash";

export type FlashSale = {
  endsAt: string | null;
  unitsRemaining: number | null;
  eventTitle: string | null;
};

export type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  /** Vendor-facing label such as "18% off". */
  discountLabel: string | null;
  storeId: string | null;
  categoryName: string;
  categorySlugs: string[];
  subcategory: string | null;
  rating: number;
  reviewCount: number;
  stock: number;
  images: string[];
  colors: string[];
  sizes: string[];
  specifications: string[];
  tags: ProductTag[];
  flashSale: FlashSale | null;
  createdAt: string;
  /**
   * When the product last changed.
   *
   * Distinct from `createdAt` and worth carrying: the sitemap reports it as
   * `lastModified`, and a creation date in that slot tells crawlers a product
   * edited yesterday has not changed since it was listed.
   */
  updatedAt: string;
  /** The vendor accepts offers on this product. The minimum they will take is never sent here. */
  isNegotiable: boolean;
  /** Public conditions the vendor wrote, e.g. "bulk orders only". */
  negotiationNote: string | null;
};

export type Voucher = {
  id: string;
  code: string;
  storeId: string | null;
  storeName: string | null;
  /** Short name shown on the card, e.g. "Weekend offer". */
  title: string;
  description: string | null;
  /** Display-ready reward, e.g. "GH₵10 off" or "15% off" — formatted by the backend. */
  rewardText: string;
  minSpend: number;
  /** Null when the offer has no end date. */
  expiresAt: string | null;
  /** True once this shopper has claimed it into their wallet. */
  claimed: boolean;
  issuerName: string | null;
};

export type Review = {
  id: string;
  author: string;
  rating: number;
  date: string;
  body: string;
  vendorReply: string | null;
};

/** One section the deals hub says has content — the page renders only these. */
export type DealsHubSection = {
  key: string;
  title: string;
  subtitle: string | null;
  kind: string;
  count: number | null;
};

export type FlashEvent = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  /** Authoritative end time from the server — countdowns anchor on this, never a client clock baseline. */
  endsAt: string;
  /** Set on scheduled events; null once live (or for live-on-activation events). */
  startsAt: string | null;
  productCount: number;
};

/** `GET /catalog/deals-hub`: everything the deals destination shows, in one payload. */
export type DealsHub = {
  sections: DealsHubSection[];
  flashEvents: FlashEvent[];
  promotions: Voucher[];
  dealProducts: Product[];
  campaigns: Campaign[];
};
