import { ORDERS_ENDPOINTS, VENDOR_ENDPOINTS } from "@/libs/api-endpoint";
import { cedisWire } from "@/libs/price-input";
import { toVendorOrderStatus, toVendorProductStatus } from "@/libs/vendor-orders";

const humaniseStatus = (status: string) =>
  status.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
import type {
  RiderOption,
  RiderOptions,
  SellerProfile,
  VendorAnalytics,
  VendorAnalyticsPeriod,
  VendorCancelReason,
  VendorCustomer,
  VendorDashboard,
  VendorOrder,
  VendorOrderStatus,
  PackageSize,
  VendorProduct,
  VendorProductSelfServiceStatus,
  VendorProductStatus,
} from "@/types/vendor";
import { apiFetch } from "./http";
import { fetchAllVendorPages } from "./vendor-paging";
import { attemptsLeftFor } from "@/libs/delivery-status";
import { toDeliveryTrack } from "@/libs/live-tracking";
import type { TrackRead } from "@/types/api";
import type { DeliveryTrack } from "@/types/tracking";

/** The endpoint's maximum. Asking for more is clamped, not honoured. */
const VENDOR_PAGE_SIZE = 100;

/**
 * How many pages to follow: 2,000 products. Not a tuning knob — it is the point
 * at which loading a vendor's whole catalogue at once stops being reasonable and
 * the seller centre needs paging of its own.
 */
const VENDOR_PAGE_BUDGET = 20;

/* ---------- Wire shapes ---------- */

type VendorProductRead = {
  id: string;
  name: string;
  description: string;
  category: string;
  category_slug?: string | null;
  subcategory?: string | null;
  price: number;
  old_price?: number | null;
  stock: number;
  available_stock?: number;
  image_key: string;
  image_url?: string | null;
  image_urls?: string[] | null;
  placement_tags?: string[] | null;
  color_options?: string[] | null;
  size_options?: string[] | null;
  specifications?: string[] | null;
  is_returnable: boolean;
  is_negotiable?: boolean;
  min_acceptable_price?: number | null;
  negotiation_max_quantity?: number | null;
  negotiation_note?: string | null;
  package_size?: PackageSize;
  status: string;
  updated_at: string;
};

type RiderOptionRead = {
  courier_id: string;
  name: string;
  vehicle_type: string;
  minutes_away: number | null;
  rating: number | null;
  total_deliveries: number;
  state: "online" | "busy" | "offline";
};

type RiderOptionsRead = { can_choose: boolean; own: RiderOptionRead[]; odos: RiderOptionRead[] };

type VendorOrderItemRead = {
  id: string;
  product_id: string;
  title: string;
  quantity: number;
  unit_price: number;
  image_url?: string | null;
  selected_size?: string | null;
  selected_color?: string | null;
};

/** Verified against a live payload: the timestamp is `occurred_at`, and there is no label. */
type OrderStatusEventRead = {
  id: string;
  status: string;
  actor_role?: string | null;
  note?: string | null;
  occurred_at: string;
};

type VendorOrderRead = {
  id: string;
  order_number: string;
  package_id?: string | null;
  package_number?: number;
  package_count?: number;
  customer_name?: string | null;
  customer_phone?: string | null;
  delivery_method?: string | null;
  deliver_on?: string | null;
  receiver_name?: string | null;
  ready_by?: string | null;
  odos_collects?: boolean;
  needs_customer_code?: boolean;
  address_street?: string | null;
  /** Landmark, street, area and GhanaPost code in one line. */
  address_line?: string | null;
  address_city?: string | null;
  address_region?: string | null;
  payment_label?: string | null;
  product_count?: number;
  total_amount: number;
  delivery_fee?: number;
  gross_amount?: number | null;
  commission_amount?: number | null;
  net_amount?: number | null;
  shop_delivery_share?: number;
  currency?: string;
  is_settled?: boolean;
  /** This vendor's package status: one of the seven canonical vendor statuses. */
  status: string;
  delivery_status?: string;
  delivery_problem_reason?: string | null;
  delivery_instructions?: string | null;
  reschedule_requested_at?: string | null;
  reschedule_note?: string | null;
  delivery?: {
    id: string;
    status: string;
    fleet: string;
    rider_name?: string | null;
    rider_phone?: string | null;
    vehicle_type?: string | null;
    accepted_at?: string | null;
    picked_up_at?: string | null;
    delivered_at?: string | null;
    pickup_code?: string | null;
    /** A number (the pickup code's tries) or `{pickup, dropoff}`. */
    code_attempts_left?: number | { pickup?: number | null; dropoff?: number | null } | null;
  } | null;
  dispatch_photo_url?: string | null;
  departure_notified_at?: string | null;
  placed_at?: string | null;
  paid_at?: string | null;
  created_at: string;
  cancellation_status?: string;
  cancellation_requested_at?: string | null;
  cancellation_requested_role?: string | null;
  cancellation_reason_code?: string | null;
  cancellation_reason?: string | null;
  refund_status?: string;
  items: VendorOrderItemRead[];
  timeline?: OrderStatusEventRead[];
};

type VendorAnalyticsRead = {
  currency?: string;
  period?: string;
  today_sales: number;
  week_sales: number;
  today_orders: number;
  week_orders: number;
  period_sales?: number;
  period_orders?: number;
  open_returns: number;
  top_products: {
    product_id: string;
    product_title: string;
    product_image_url?: string | null;
    units_sold: number;
    gross_sales: number;
  }[];
  /** One point per day across the window, already zero-filled by the API. */
  daily_points?: { date: string; sales: number; orders: number }[];
};

type VendorDashboardRead = {
  store_name: string;
  vendor_status: string;
  total_products: number;
  active_products: number;
  pending_orders: number;
  processing_orders?: number;
  completed_orders: number;
  cancelled_orders?: number;
  total_sales: number;
  today_sales?: number;
  today_orders?: number;
  low_stock_count?: number;
  out_of_stock_count?: number;
  avg_rating?: number | null;
  review_count?: number;
  customer_count?: number;
  currency?: string;
  available_balance?: number;
  pending_withdrawal_balance?: number;
  lifetime_earnings?: number;
  total_commission?: number;
  active_voucher_count?: number;
  is_on_vacation?: boolean;
};

type VendorStoreRead = {
  offerings?: string[];
  provider_verification?: string;
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  phone?: string | null;
  location?: string | null;
  city: string;
  region: string;
  logo_image_url?: string | null;
  banner_image_url?: string | null;
  status: string;
  is_on_vacation?: boolean;
  whatsapp_url?: string | null;
  website_url?: string | null;
  /** unverified | pending | verified. Whether ODOS checked this is a registered business. */
  verification_status?: string | null;
  verified_at?: string | null;
  /** Whether a certificate is on file — never the document itself. */
  has_business_certificate?: boolean | null;
};

type VendorCustomerRead = {
  customer_key: string;
  customer_name: string;
  customer_phone?: string | null;
  order_count: number;
  total_spent: number;
  last_order_at?: string | null;
};

/* ---------- Mappers ---------- */

function toVendorProduct(p: VendorProductRead): VendorProduct {
  const gallery = p.image_urls?.filter(Boolean) ?? [];
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    category: p.category,
    categorySlug: p.category_slug ?? null,
    subcategory: p.subcategory ?? null,
    price: p.price,
    compareAtPrice: p.old_price && p.old_price > p.price ? p.old_price : null,
    stock: p.stock,
    availableStock: p.available_stock ?? p.stock,
    imageKey: p.image_key,
    imageUrl: p.image_url ?? null,
    // Fall back to the cover so an update never sends an empty gallery and wipes it.
    imageUrls: gallery.length ? gallery : p.image_url ? [p.image_url] : [],
    placementTags: p.placement_tags ?? [],
    colorOptions: p.color_options ?? [],
    sizeOptions: p.size_options ?? [],
    specifications: p.specifications ?? [],
    isReturnable: p.is_returnable,
    packageSize: p.package_size ?? "small",
    isNegotiable: Boolean(p.is_negotiable),
    minAcceptablePrice: p.min_acceptable_price ?? null,
    negotiationMaxQuantity: p.negotiation_max_quantity ?? null,
    negotiationNote: p.negotiation_note ?? null,
    status: toVendorProductStatus(p.status),
    updatedAt: p.updated_at,
  };
}

/**
 * `status` is taken straight off the wire and never run through `normaliseStatus`.
 *
 * That helper joins `delivery_status` into the text it matches, and its default
 * "not_dispatched" contains the substring "dispatch", so every undispatched order came back
 * as "out_for_delivery" — which both mislabelled the row and offered the vendor a "Mark
 * delivered" action the API rejects. See `libs/vendor-orders.ts`.
 */
function toVendorOrder(o: VendorOrderRead): VendorOrder {
  return {
    id: o.id,
    number: o.order_number,
    packageNumber: o.package_number ?? 1,
    packageCount: o.package_count ?? 1,
    placedAt: o.placed_at ?? o.created_at,
    paidAt: o.paid_at ?? null,
    buyerName: o.customer_name ?? "Customer",
    buyerPhone: o.customer_phone ?? null,
    address: { street: o.address_line || o.address_street || null, city: o.address_city ?? null, region: o.address_region ?? null },
    status: toVendorOrderStatus(o.status),
    deliveryStatus: o.delivery_status ?? "not_dispatched",
    deliveryMethod: o.delivery_method ?? null,
    deliverOn: o.deliver_on ?? null,
    readyBy: o.ready_by ?? null,
    odosCollects: o.odos_collects ?? false,
    needsCustomerCode: o.needs_customer_code ?? false,
    receiverName: o.receiver_name ?? null,
    deliveryInstructions: o.delivery_instructions ?? null,
    paymentLabel: o.payment_label ?? null,
    items: o.items.map((i) => ({
      id: i.id,
      productId: i.product_id,
      name: i.title,
      imageUrl: i.image_url ?? null,
      quantity: i.quantity,
      unitPrice: i.unit_price,
      // The vendor is packing this bag — without the variant they ship the wrong one.
      size: i.selected_size ?? null,
      color: i.selected_color ?? null,
    })),
    productCount: o.product_count ?? o.items.reduce((sum, i) => sum + i.quantity, 0),
    deliveryFee: o.delivery_fee ?? 0,
    total: o.total_amount,
    grossAmount: o.gross_amount ?? null,
    commissionAmount: o.commission_amount ?? null,
    netAmount: o.net_amount ?? null,
    shopDeliveryShare: o.shop_delivery_share ?? 0,
    currency: o.currency ?? "GHS",
    isSettled: Boolean(o.is_settled),
    deliveryProblem: o.delivery_problem_reason ?? null,
    dispatchPhotoUrl: o.dispatch_photo_url ?? null,
    departureNotifiedAt: o.departure_notified_at ?? null,
    rescheduleRequestedAt: o.reschedule_requested_at ?? null,
    rescheduleNote: o.reschedule_note ?? null,
    delivery: o.delivery
      ? {
          id: o.delivery.id,
          status: o.delivery.status,
          fleet: o.delivery.fleet === "vendor" ? "vendor" : "odos",
          riderName: o.delivery.rider_name ?? null,
          riderPhone: o.delivery.rider_phone ?? null,
          vehicleType: o.delivery.vehicle_type ?? null,
          acceptedAt: o.delivery.accepted_at ?? null,
          pickedUpAt: o.delivery.picked_up_at ?? null,
          deliveredAt: o.delivery.delivered_at ?? null,
          pickupCode: o.delivery.pickup_code?.trim() || null,
          pickupAttemptsLeft: attemptsLeftFor(o.delivery.code_attempts_left, "pickup"),
        }
      : null,
    cancellationStatus: (o.cancellation_status ?? "none") as VendorOrder["cancellationStatus"],
    cancellationRequestedAt: o.cancellation_requested_at ?? null,
    cancellationReasonCode: o.cancellation_reason_code ?? null,
    cancellationReason: o.cancellation_reason ?? null,
    refundStatus: o.refund_status ?? "not_applicable",
    timeline: (o.timeline ?? []).map((e) => ({
      id: e.id,
      status: e.status,
      label: humaniseStatus(e.status),
      actorRole: e.actor_role ?? null,
      note: e.note ?? null,
      occurredAt: e.occurred_at,
    })),
  };
}

function toSellerProfile(s: VendorStoreRead): SellerProfile {
  return {
    // Products is the fallback for a store written before offerings existed,
    // matching the column's own default rather than guessing.
    offerings: normaliseOfferings(s.offerings),
    providerVerification: (s.provider_verification ?? "unverified") as SellerProfile["providerVerification"],
    storeName: s.name,
    slug: s.slug,
    description: s.description,
    category: s.category,
    phone: s.phone ?? null,
    address: s.location ?? null,
    city: s.city,
    region: s.region,
    logoUrl: s.logo_image_url ?? null,
    bannerUrl: s.banner_image_url ?? null,
    status: s.status,
    isOnVacation: Boolean(s.is_on_vacation),
    whatsappUrl: s.whatsapp_url ?? null,
    websiteUrl: s.website_url ?? null,
    // Distinct from `providerVerification` above, which is about the person
    // behind a service. This is about the business: a certificate someone read.
    verificationStatus: (s.verification_status ?? "unverified") as SellerProfile["verificationStatus"],
    verifiedAt: s.verified_at ?? null,
    hasBusinessCertificate: Boolean(s.has_business_certificate),
  };
}

/* ---------- Vendor application ---------- */

/**
 * What a business does on ODOS. Mirrors `offerings` on both
 * `vendor_applications` and `stores`; the API rejects anything else.
 */
export type BusinessOffering = "products" | "services";

/** Falls back to products, exactly as the API does for a missing or unknown value. */
const normaliseOfferings = (raw: string[] | undefined): BusinessOffering[] => {
  const known = (raw ?? []).filter((v): v is BusinessOffering => v === "products" || v === "services");
  return known.length ? known : ["products"];
};

export type VendorApplicationInput = {
  /** ["products"], ["services"] or both. */
  offerings: BusinessOffering[];
  businessName: string;
  /**
   * The product taxonomy. Null for a services-only business, which is never
   * asked: the API fills the column from their primary trade instead.
   */
  businessCategory: string | null;
  businessDescription: string;
  phoneNumber: string;
  region: string;
  city: string;
  storeName: string;
  storeDescription: string;
  storeLocation: string;
  /**
   * Only ever from a map result the applicant confirmed. The columns have
   * existed on the API since the beginning and the website sent neither,
   * because its map buttons were decorative.
   */
  storeLatitude?: number | null;
  storeLongitude?: number | null;
  /** The market's id, not its name. */
  marketId: string | null;
  whatsappNumber?: string | null;
  /**
   * The applicant's Ghana Card number, in the printed `GHA-123456789-0` form. Returned only to
   * the applicant themselves (`/vendor/applications/me`) and to verification admins; no public or
   * catalogue schema carries it, and this client never reads it back.
   */
  ghanaCardNumber: string;
  logo?: File | null;
  banner?: File | null;
  shopPhoto?: File | null;

  /* -- Asked only of a business that offers services -- */

  /** Slugs from the real `service_categories` taxonomy; the first is the primary trade. */
  serviceCategoryIds?: string[];
  /** Towns and areas they travel to, as typed. */
  serviceAreas?: string[];
  /** Subset of `provider | customer | remote | agreed`. */
  serviceLocationModes?: string[];
  yearsExperience?: number | null;
  qualifications?: string[];
  /** `null` where the question does not apply; `false` is a real answer. */
  hasPhysicalPremises?: boolean | null;
  /** Photographs of finished work — a provider's shop front. */
  portfolio?: File[];
  /** Optional. The registered number; the certificate below is the evidence. */
  businessRegistrationNumber?: string;
  /**
   * The business certificate itself, read by a reviewer before they decide.
   *
   * Stored privately server-side and never given a public URL, so nothing here
   * ever holds a link to it.
   */
  businessCertificate?: File | null;
};

/**
 * No rejection reason is available: `VendorApplication` has a `reviewed_at` column but no
 * review-note column anywhere in the model, so there is nothing to show a rejected vendor
 * beyond the status itself. (`review_notes` exists on vouchers, flash-sale nominations and
 * campaign opt-ins — just not on applications.)
 */
export type VendorApplication = {
  id: string;
  status: string;
  offerings: BusinessOffering[];
  businessName: string;
  storeName: string;
  createdAt: string;
};

/** Wire shape of `/vendor/applications/categories`. */
type BusinessCategoryRead = {
  slug: string;
  title: string;
  subtitle: string;
  is_active: boolean;
};

/** A category the application form can offer. */
export type BusinessCategory = {
  slug: string;
  title: string;
  subtitle: string;
  /** `false` means an admin has switched it off; approval reopens it. */
  isActive: boolean;
};

type VendorApplicationRead = {
  id: string;
  status: string;
  offerings?: string[];
  business_name: string;
  store_name: string;
  created_at: string;
};

/* ---------- Product writes ---------- */

/**
 * A full product record as the update endpoint wants it. Built from the existing product so that
 * nothing is dropped — see the warning on `VENDOR_ENDPOINTS`.
 */
export type VendorProductUpdate = {
  name?: string;
  description?: string;
  category?: string;
  categorySlug?: string | null;
  subcategory?: string | null;
  price?: number;
  compareAtPrice?: number | null;
  stock?: number;
  imageUrls?: string[];
  placementTags?: string[];
  colorOptions?: string[];
  sizeOptions?: string[];
  specifications?: string[];
  isReturnable?: boolean;
  packageSize?: PackageSize;
  isNegotiable?: boolean;
  /** Private floor. Sent to the API, never read back into any public surface. */
  minAcceptablePrice?: number | null;
  negotiationMaxQuantity?: number | null;
  negotiationNote?: string | null;
  status?: VendorProductStatus;
  /** Files to append to the gallery. Existing photos are kept via `imageUrls`. */
  newImages?: File[];
};

export type VendorProductCreate = {
  name: string;
  description: string;
  category: string;
  categorySlug?: string | null;
  subcategory?: string | null;
  /** Whole cedis. */
  price: number;
  compareAtPrice?: number | null;
  stock: number;
  placementTags?: string[];
  colorOptions?: string[];
  sizeOptions?: string[];
  specifications?: string[];
  isReturnable?: boolean;
  packageSize?: PackageSize;
  isNegotiable?: boolean;
  /** Private floor. Sent to the API, never read back into any public surface. */
  minAcceptablePrice?: number | null;
  negotiationMaxQuantity?: number | null;
  negotiationNote?: string | null;
  images?: File[];
};

/** Array encodings the backend expects, which differ per field. */
const asList = (values: string[]) => values.join(", ");
const asLines = (values: string[]) => values.join("\n");

export const vendorService = {
  /* -- Application -- */

  /**
   * What the applicant may say they sell.
   *
   * The form used to carry eight labels of its own -- "Electronics", "Home &
   * Living" -- that matched no category in the catalogue, so a vendor was filed
   * under a heading no shopper could browse to. These come from the taxonomy
   * itself, including the categories an admin has switched off: a dormant one is
   * exactly the aisle a new shop might reopen, and approval switches it on.
   */
  async applicationCategories(): Promise<BusinessCategory[]> {
    const rows = await apiFetch<BusinessCategoryRead[]>(VENDOR_ENDPOINTS.applicationCategories, {
      revalidate: false,
    });
    return (rows ?? []).map((row) => ({
      slug: row.slug,
      title: row.title,
      subtitle: row.subtitle,
      isActive: row.is_active,
    }));
  },

  async myApplication(): Promise<VendorApplication | null> {
    const row = await apiFetch<VendorApplicationRead | null>(VENDOR_ENDPOINTS.myApplication, { revalidate: false });
    return row
      ? {
          id: row.id,
          status: row.status,
          offerings: normaliseOfferings(row.offerings),
          businessName: row.business_name,
          storeName: row.store_name,
          createdAt: row.created_at,
        }
      : null;
  },

  apply(input: VendorApplicationInput) {
    const form = new FormData();
    // What they are applying to run. The API takes a comma-separated list
    // because the application is multipart, which has no array type, and
    // defaults to products when absent.
    form.append("offerings", input.offerings.join(","));
    form.append("business_name", input.businessName.trim());
    // Omitted entirely rather than sent blank for a services-only business:
    // the API requires it of anyone selling products and derives it from the
    // primary trade otherwise, and an empty string is neither.
    if (input.businessCategory) form.append("business_category", input.businessCategory);
    form.append("business_description", input.businessDescription.trim());
    form.append("phone_number", input.phoneNumber.trim());
    form.append("region", input.region);
    form.append("city", input.city.trim());
    form.append("store_name", input.storeName.trim());
    form.append("store_description", input.storeDescription.trim());
    form.append("store_location", input.storeLocation.trim());
    // Sent as strings: the endpoint is multipart and parses them itself
    // (`_parse_optional_float`), so an absent pin means an absent field
    // rather than the string "null".
    if (typeof input.storeLatitude === "number") form.append("store_latitude", String(input.storeLatitude));
    if (typeof input.storeLongitude === "number") form.append("store_longitude", String(input.storeLongitude));
    if (input.marketId) form.append("market_id", input.marketId);
    if (input.whatsappNumber?.trim()) form.append("whatsapp_number", input.whatsappNumber.trim());
    form.append("ghana_card_number", input.ghanaCardNumber.trim());
    // Both optional, and omitted rather than sent blank: the API treats an
    // absent certificate as absent, and plenty of real traders are unregistered.
    if (input.businessRegistrationNumber?.trim()) {
      form.append("business_registration_number", input.businessRegistrationNumber.trim());
    }
    if (input.businessCertificate) {
      form.append("business_certificate", input.businessCertificate);
    }
    // The service half. Areas and qualifications go newline-separated, not
    // comma: both routinely contain commas ("Accra, Greater Accra", "Certified
    // electrician, GhIE") and splitting on one would cut a real answer in two.
    if (input.serviceCategoryIds?.length) {
      form.append("service_category_ids", input.serviceCategoryIds.join(","));
    }
    if (input.serviceLocationModes?.length) {
      form.append("service_location_modes", input.serviceLocationModes.join(","));
    }
    if (input.serviceAreas?.length) form.append("service_areas", input.serviceAreas.join("\n"));
    if (input.qualifications?.length) form.append("qualifications", input.qualifications.join("\n"));
    if (typeof input.yearsExperience === "number") {
      form.append("years_experience", String(input.yearsExperience));
    }
    if (typeof input.hasPhysicalPremises === "boolean") {
      form.append("has_physical_premises", String(input.hasPhysicalPremises));
    }

    if (input.logo) form.append("logo_image", input.logo);
    if (input.banner) form.append("banner_image", input.banner);
    if (input.shopPhoto) form.append("shop_image", input.shopPhoto);
    for (const file of input.portfolio ?? []) form.append("portfolio_images", file);
    return apiFetch<unknown>(VENDOR_ENDPOINTS.applications, { method: "POST", body: form, revalidate: false });
  },

  /* -- Reads -- */

  /**
   * Submit a business certificate for review.
   *
   * Does not grant the badge — it puts the shop in the queue. The document goes
   * to private storage server-side; nothing here ever holds a URL to it.
   */
  async uploadBusinessCertificate(file: File): Promise<SellerProfile> {
    const body = new FormData();
    body.append("certificate", file);
    return toSellerProfile(
      await apiFetch<VendorStoreRead>(VENDOR_ENDPOINTS.businessCertificate, {
        method: "POST",
        body,
        revalidate: false,
      }),
    );
  },

  async store(): Promise<SellerProfile> {
    return toSellerProfile(await apiFetch<VendorStoreRead>(VENDOR_ENDPOINTS.store, { revalidate: false }));
  },

  /**
   * Every product this vendor owns, not just the first page.
   *
   * `/vendor/products` paginates and defaults to 30 a page. Asking once and
   * rendering the answer as "your products" meant a shop with 79 of them saw 30,
   * with no sign the rest existed — the seller centre is where a vendor edits
   * stock and prices, so the missing ones were unmanageable rather than merely
   * unlisted.
   */
  async products(): Promise<VendorProduct[]> {
    const collected: VendorProductRead[] = [];

    for (let page = 0; page < VENDOR_PAGE_BUDGET; page += 1) {
      const rows = await apiFetch<VendorProductRead[]>(VENDOR_ENDPOINTS.products, {
        query: { limit: VENDOR_PAGE_SIZE, offset: page * VENDOR_PAGE_SIZE },
        revalidate: false,
      });
      collected.push(...rows);
      if (rows.length < VENDOR_PAGE_SIZE) break;

      if (page === VENDOR_PAGE_BUDGET - 1) {
        // Loud rather than silently short: a vendor who cannot see a product
        // cannot sell it, and quiet truncation is the bug being fixed here.
        console.warn(
          `[vendor] Stopped after ${VENDOR_PAGE_BUDGET * VENDOR_PAGE_SIZE} products; the list is incomplete.`,
        );
      }
    }

    return collected.map(toVendorProduct).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  },

  /** Every order, all pages — the dashboard and customer screens count off this. */
  async orders(): Promise<VendorOrder[]> {
    const rows = await fetchAllVendorPages<VendorOrderRead>(VENDOR_ENDPOINTS.orders);
    return rows.map(toVendorOrder).sort((a, b) => Date.parse(b.placedAt) - Date.parse(a.placedAt));
  },

  /**
   * One page of a queue, already filtered and ordered by the server (oldest first
   * while work is owed, newest first once done), so the next page follows on.
   */
  async ordersPage(params: { queue: "new" | "active" | "done"; q?: string; offset: number; limit: number }) {
    const rows = await apiFetch<VendorOrderRead[]>(VENDOR_ENDPOINTS.orders, {
      query: { queue: params.queue, q: params.q?.trim() || undefined, offset: params.offset, limit: params.limit },
      revalidate: false,
    });
    return rows.map(toVendorOrder);
  },

  /**
   * One order, fetched by id rather than hunted for in the list.
   *
   * The list endpoint is filtered and paginated, so an order that has been delivered,
   * cancelled or taken into a return is not in it. Searching the list for a specific
   * order therefore failed exactly when a notification pointed at one — the vendor tapped
   * "return requested" and landed on "order not found".
   */
  async order(orderId: string): Promise<VendorOrder> {
    return toVendorOrder(await apiFetch<VendorOrderRead>(VENDOR_ENDPOINTS.order(orderId), { revalidate: false }));
  },

  /** Where the rider carrying this shop's package is; null when there is nothing to follow. */
  async orderTracking(orderId: string, signal?: AbortSignal): Promise<DeliveryTrack | null> {
    return toDeliveryTrack(
      await apiFetch<TrackRead | null>(VENDOR_ENDPOINTS.orderTracking(orderId), { revalidate: false, signal }),
    );
  },

  /** Says a package that couldn't be delivered is back in the shop. */
  async confirmReturn(orderId: string): Promise<VendorOrder> {
    return toVendorOrder(await apiFetch<VendorOrderRead>(VENDOR_ENDPOINTS.orderConfirmReturn(orderId), { method: "POST" }));
  },

  async customers(): Promise<VendorCustomer[]> {
    const rows = await fetchAllVendorPages<VendorCustomerRead>(VENDOR_ENDPOINTS.customers);
    return rows.map((c) => ({
      key: c.customer_key,
      name: c.customer_name,
      phone: c.customer_phone ?? null,
      orderCount: c.order_count,
      totalSpent: c.total_spent,
      lastOrderAt: c.last_order_at ?? null,
    }));
  },

  /**
   * Sales over a window, including the per-day series the trend charts draw. The "awaiting"
   * queue counts are not in this payload — the hook derives those from the order list.
   */
  async analytics(period: VendorAnalyticsPeriod = "30d"): Promise<VendorAnalytics> {
    const a = await apiFetch<VendorAnalyticsRead>(VENDOR_ENDPOINTS.analytics(period), { revalidate: false });
    return {
      currency: a.currency ?? "GHS",
      period: (a.period as VendorAnalyticsPeriod) ?? period,
      todaySales: a.today_sales,
      todayOrders: a.today_orders,
      weekSales: a.week_sales,
      weekOrders: a.week_orders,
      periodSales: a.period_sales ?? 0,
      periodOrders: a.period_orders ?? 0,
      openReturns: a.open_returns,
      topProducts: (a.top_products ?? []).map((t) => ({
        productId: t.product_id,
        name: t.product_title,
        imageUrl: t.product_image_url ?? null,
        unitsSold: t.units_sold,
        revenue: t.gross_sales,
      })),
      dailyPoints: (a.daily_points ?? []).map((d) => ({ date: d.date, sales: d.sales, orders: d.orders })),
    };
  },

  /**
   * The counters the dashboard leads with. Everything here is computed server-side across the
   * whole catalogue and order history, so it is accurate in a way counting a page of orders
   * client-side is not.
   */
  async dashboard(): Promise<VendorDashboard> {
    const d = await apiFetch<VendorDashboardRead>(VENDOR_ENDPOINTS.dashboard, { revalidate: false });
    return {
      storeName: d.store_name,
      vendorStatus: d.vendor_status,
      totalProducts: d.total_products,
      activeProducts: d.active_products,
      pendingOrders: d.pending_orders,
      processingOrders: d.processing_orders ?? 0,
      completedOrders: d.completed_orders,
      cancelledOrders: d.cancelled_orders ?? 0,
      totalSales: d.total_sales,
      todaySales: d.today_sales ?? 0,
      todayOrders: d.today_orders ?? 0,
      lowStockCount: d.low_stock_count ?? 0,
      outOfStockCount: d.out_of_stock_count ?? 0,
      avgRating: d.avg_rating ?? null,
      reviewCount: d.review_count ?? 0,
      customerCount: d.customer_count ?? 0,
      currency: d.currency ?? "GHS",
      availableBalance: d.available_balance ?? 0,
      pendingWithdrawalBalance: d.pending_withdrawal_balance ?? 0,
      lifetimeEarnings: d.lifetime_earnings ?? 0,
      totalCommission: d.total_commission ?? 0,
      activeVoucherCount: d.active_voucher_count ?? 0,
      isOnVacation: Boolean(d.is_on_vacation),
    };
  },

  /* -- Writes -- */

  /**
   * Adds a product. `description` is required by the API even though it is easy to forget, and the
   * price is an integer — the backend parses it with a bare `int()`, which raises on "85.50".
   */
  createProduct(input: VendorProductCreate, idempotencyKey?: string) {
    const form = new FormData();
    form.append("name", input.name.trim());
    form.append("description", input.description.trim());
    form.append("category", input.category.trim());
    form.append("price", cedisWire(input.price));
    form.append("stock", String(input.stock));
    if (typeof input.compareAtPrice === "number" && Number.isFinite(input.compareAtPrice)) {
      form.append("old_price", cedisWire(input.compareAtPrice));
    }
    if (input.categorySlug?.trim()) form.append("category_slug", input.categorySlug.trim());
    if (input.subcategory?.trim()) form.append("subcategory", input.subcategory.trim());
    if (input.placementTags?.length) form.append("placement_tags", asList(input.placementTags));
    if (input.colorOptions?.length) form.append("color_options", asList(input.colorOptions));
    if (input.sizeOptions?.length) form.append("size_options", asList(input.sizeOptions));
    if (input.specifications?.length) form.append("specifications", asLines(input.specifications));
    if (typeof input.isReturnable === "boolean") form.append("is_returnable", String(input.isReturnable));
    if (input.packageSize) form.append("package_size", input.packageSize);
    if (typeof input.isNegotiable === "boolean") form.append("is_negotiable", String(input.isNegotiable));
    // Only sent when negotiation is on: the API treats an absent value as "leave alone", and
    // turning negotiation off retires the floor there rather than here.
    if (input.isNegotiable) {
      if (input.minAcceptablePrice != null) form.append("min_acceptable_price", cedisWire(input.minAcceptablePrice));
      if (input.negotiationMaxQuantity != null) {
        form.append("negotiation_max_quantity", String(input.negotiationMaxQuantity));
      }
      if (input.negotiationNote != null) form.append("negotiation_note", input.negotiationNote);
    }
    for (const file of input.images ?? []) form.append("images", file);
    return apiFetch<unknown>(VENDOR_ENDPOINTS.products, {
      method: "POST",
      body: form,
      revalidate: false,
      // UX-015 / A5-R6: a repeat with this key returns the first product, never a second.
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    });
  },

  /**
   * Updating a product rewrites the whole record, so the payload is built from `product` with only
   * the changed fields overridden. Sending just the changed field would clear the gallery and blank
   * every other column — with a 200 response.
   *
   * Prices are integers end to end (the backend parses them with a bare `int()`, which raises on
   * "85.50"), so they are rounded here rather than failing the save.
   */
  updateProduct(product: VendorProduct, changes: VendorProductUpdate) {
    const next = { ...product, ...changes };
    const form = new FormData();

    form.append("name", next.name.trim());
    form.append("description", next.description);
    form.append("category", next.category);
    if (next.categorySlug?.trim()) form.append("category_slug", next.categorySlug.trim());
    form.append("subcategory", next.subcategory ?? "");
    form.append("price", cedisWire(next.price));
    form.append(
      "old_price",
      typeof next.compareAtPrice === "number" && Number.isFinite(next.compareAtPrice)
        ? cedisWire(next.compareAtPrice)
        : "",
    );
    form.append("stock", String(next.stock));
    form.append("image_key", next.imageKey);
    form.append("image_url", next.imageUrl ?? "");
    // Newline-separated, and never empty unless the gallery really is.
    form.append("image_urls", asLines(next.imageUrls));
    form.append("placement_tags", asList(next.placementTags));
    form.append("color_options", asList(next.colorOptions));
    form.append("size_options", asList(next.sizeOptions));
    form.append("specifications", asLines(next.specifications));
    form.append("is_returnable", String(next.isReturnable));
    form.append("package_size", next.packageSize);
    form.append("is_negotiable", String(next.isNegotiable ?? false));
    // Only sent while negotiation is on. Switching it off retires the floor server-side, so
    // resending a stale minimum here would fight that.
    if (next.isNegotiable) {
      if (next.minAcceptablePrice != null) form.append("min_acceptable_price", String(next.minAcceptablePrice));
      if (next.negotiationMaxQuantity != null) {
        form.append("negotiation_max_quantity", String(next.negotiationMaxQuantity));
      }
      form.append("negotiation_note", next.negotiationNote ?? "");
    }
    form.append("status", next.status);
    // Appended to the gallery by the API; `image_urls` above preserves what is already there.
    for (const file of changes.newImages ?? []) form.append("images", file);

    return apiFetch<unknown>(VENDOR_ENDPOINTS.product(product.id), { method: "PATCH", body: form, revalidate: false });
  },

  /** Narrow, JSON endpoints — safe to call on their own, unlike the whole-record update above. */
  setProductStock: (productId: string, stock: number) =>
    apiFetch<unknown>(VENDOR_ENDPOINTS.productStock(productId), { method: "PATCH", body: { stock } }),

  /** Only `active` (republish) and `hidden` are accepted; anything else is refused. */
  setProductStatus: (productId: string, status: VendorProductSelfServiceStatus) =>
    apiFetch<unknown>(VENDOR_ENDPOINTS.productStatus(productId), { method: "PATCH", body: { status } }),

  deleteProduct: (productId: string) => apiFetch<unknown>(VENDOR_ENDPOINTS.product(productId), { method: "DELETE" }),

  /**
   * Advances this vendor's package. The API accepts only exact single steps from
   * `VENDOR_ORDER_NEXT_STATUS` (plus `cancelled` from pending/confirmed) and rejects anything
   * else with a 400, so callers must derive the target from `getVendorOrderNextStatus`.
   */
  setOrderStatus: (orderId: string, status: VendorOrderStatus, readyInMinutes?: number) =>
    apiFetch<unknown>(VENDOR_ENDPOINTS.orderStatus(orderId), { method: "PATCH", body: { status, ready_in_minutes: readyInMinutes } }),

  /** Completes an order with the code its customer read out. */
  async handOverWithCode(orderId: string, code: string): Promise<VendorOrder> {
    return toVendorOrder(await apiFetch<VendorOrderRead>(VENDOR_ENDPOINTS.orderHandover(orderId), { method: "POST", body: { code } }));
  },

  acknowledgeOrder: (orderId: string) =>
    apiFetch<unknown>(VENDOR_ENDPOINTS.orderAcknowledge(orderId), { method: "POST" }),

  /**
   * Withdraws this vendor's own package from an order, with a reason.
   *
   * Only this shop's items come out; the other vendors on a shared basket are
   * untouched. Stock goes back and, where the shopper had paid, a refund is
   * opened for exactly these lines plus this package's delivery.
   */
  cancelOrder: (orderId: string, reasonCode: VendorCancelReason, note?: string | null) =>
    apiFetch<unknown>(VENDOR_ENDPOINTS.orderCancel(orderId), {
      method: "POST",
      body: { reason_code: reasonCode, note: note ?? null },
    }),

  /**
   * Answers a cancellation the shopper asked for after this vendor had already
   * accepted the order.
   *
   * Approving stops the order and opens a refund if money was taken; declining
   * keeps it alive and tells the shopper why, so the note is worth filling in.
   * Lives on the shared `/orders/*` route rather than `/vendor/*` because the
   * request belongs to the order, not to one shop — the API checks this vendor
   * is actually on the order and 404s otherwise.
   */
  decideCancellation: (orderId: string, approve: boolean, note?: string | null) =>
    apiFetch<unknown>(ORDERS_ENDPOINTS.cancellationDecision(orderId), {
      method: "POST",
      body: { approve, note: note ?? null },
    }),

  /** Proof-of-handover photo. The API stores it on the order and shows it to the customer. */
  uploadDispatchPhoto: (orderId: string, photo: File) => {
    const form = new FormData();
    form.append("photo", photo);
    return apiFetch<unknown>(VENDOR_ENDPOINTS.orderDispatchPhoto(orderId), {
      method: "POST",
      body: form,
      revalidate: false,
    });
  },

  /** Pings the customer that their delivery has left the shop. */
  notifyDeparture: (orderId: string) =>
    apiFetch<unknown>(VENDOR_ENDPOINTS.orderNotifyDeparture(orderId), { method: "POST" }),

  /** Opt-in, per order: an order the vendor never asks about keeps their own rider. */
  requestCourier: (orderId: string) =>
    apiFetch<unknown>(VENDOR_ENDPOINTS.orderRequestCourier(orderId), { method: "POST" }),

  async riderOptions(orderId: string): Promise<RiderOptions> {
    const read = await apiFetch<RiderOptionsRead>(VENDOR_ENDPOINTS.orderRiders(orderId));
    const toOption = (r: RiderOptionRead): RiderOption => ({
      id: r.courier_id,
      name: r.name,
      vehicleType: r.vehicle_type,
      minutesAway: r.minutes_away,
      rating: r.rating,
      totalDeliveries: r.total_deliveries,
      state: r.state,
    });
    return { canChoose: read.can_choose, own: read.own.map(toOption), odos: read.odos.map(toOption) };
  },

  chooseRider: (orderId: string, courierId: string) =>
    apiFetch<unknown>(VENDOR_ENDPOINTS.orderRider(orderId), { method: "POST", body: { courier_id: courierId } }),

  changeRider: (orderId: string, reason: string) =>
    apiFetch<unknown>(VENDOR_ENDPOINTS.orderChangeRider(orderId), { method: "POST", body: { reason } }),

  /** Stock or status across many products at once. JSON, and narrow — no gallery risk. */
  bulkUpdateProducts: (input: { productIds: string[]; stock?: number; status?: VendorProductSelfServiceStatus }) =>
    apiFetch<unknown>(VENDOR_ENDPOINTS.productsBulk, {
      method: "PATCH",
      body: { product_ids: input.productIds, stock: input.stock, status: input.status },
    }),
};
