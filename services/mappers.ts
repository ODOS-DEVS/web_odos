import type { CategoryRead, MarketRead, MerchandisingCampaignRead, ProductRead, ProductReviewRead, PromoBannerRead, StoreRead, StoreSectionRead, StoreVoucherRead } from "@/types/api";
import type { BusinessOffering, Campaign, Category, Market, Product, ProductTag, PromoBanner, Review, Store, StoreSection, Voucher } from "@/types/catalog";
import type { OrderItemRead, OrderPackageRead, OrderRead, ReturnRequestRead } from "@/types/api";
import type { FulfilmentStatus, Order, OrderItem, OrderPackage } from "@/types/order";
import type { ReturnRequest, ReturnRequestType } from "@/types/returns";
import { toOrderDelivery } from "@/libs/delivery-status";
import { rollupStatus } from "@/libs/orders";
import { formatMoney, titleFromSlugLike } from "@/libs/format";
import { rewriteMoneyText } from "@/libs/money-text";

const NEW_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export function toCategory(c: CategoryRead): Category {
  return {
    id: c.id,
    slug: c.slug,
    name: c.title,
    subtitle: c.subtitle ?? "",
    imageUrl: c.image_url ?? null,
    subcategories: c.subcategories ?? [],
    // `?? null` rather than `?? 0`: an API without the field has not told us
    // the category is empty, it has told us nothing.
    productCount: c.product_count ?? null,
  };
}

export function toMarket(m: MarketRead): Market {
  return {
    id: m.id,
    slug: m.slug,
    name: m.title,
    imageUrl: m.image_url ?? null,
    sortOrder: m.sort_order,
  };
}

export function toPromoBanner(b: PromoBannerRead): PromoBanner {
  return {
    id: b.id,
    title: b.title,
    subtitle: b.subtitle ?? null,
    ctaLabel: b.cta_label,
    // A banner with no link still has somewhere sensible to go.
    ctaHref: b.cta_link?.trim() || (b.campaign_tag ? `/products?tag=${encodeURIComponent(b.campaign_tag)}` : "/products"),
    imageUrl: b.image_url ?? null,
    accent: b.accent ?? null,
    sortOrder: b.sort_order,
  };
}

export function toCampaign(c: MerchandisingCampaignRead): Campaign {
  return {
    id: c.id,
    slug: c.slug,
    title: c.title,
    subtitle: c.subtitle ?? null,
    description: c.description ?? null,
    bannerImageUrl: c.banner_image_url ?? null,
    thumbnailImageUrl: c.thumbnail_image_url ?? null,
    themeColor: c.theme_color ?? null,
    isFeatured: Boolean(c.is_featured),
    displayPriority: c.display_priority ?? 0,
    productCount: c.product_count ?? 0,
    startsAt: c.starts_at ?? null,
    endsAt: c.ends_at ?? null,
    secondsRemaining: c.seconds_remaining ?? 0,
  };
}

export function toStore(s: StoreRead): Store {
  return {
    id: s.id,
    slug: s.slug,
    name: titleFromSlugLike(s.title),
    category: s.category ?? "",
    description: s.description ?? "",
    logoUrl: s.image_url ?? null,
    bannerUrl: s.image_banner_url ?? null,
    rating: s.rating ?? 0,
    city: s.city ?? null,
    region: s.region ?? null,
    address: s.address ?? null,
    latitude: s.latitude ?? null,
    longitude: s.longitude ?? null,
    phone: s.phone ?? null,
    email: s.email ?? null,
    whatsappUrl: s.whatsapp_url ?? null,
    deliveryBadge: s.delivery_badge ?? null,
    deliveryFeeFrom: s.delivery_fee_from ?? null,
    isOnVacation: Boolean(s.is_on_vacation),
    vacationMessage: s.vacation_message ?? null,
    marketSlug: s.market_slug ?? null,
    isVerified: Boolean(s.is_verified),
    verificationStatus: (s.verification_status ?? "unverified") as Store["verificationStatus"],
    // Null means a store written before business types existed, which was a
    // shop. An empty list would mean "trades in nothing", which is different.
    offerings: normaliseOfferings(s.offerings),
    providerVerification:
      s.provider_verification === "verified" || s.provider_verification === "pending"
        ? s.provider_verification
        : "unverified",
    providerHeadline: s.provider_headline ?? null,
    providerBio: s.provider_bio ?? null,
    providerYearsExperience: s.provider_years_experience ?? null,
    providerCredentials: s.provider_credentials ?? [],
    providerServiceAreas: s.provider_service_areas ?? [],
    providerLocationModes: s.provider_location_modes ?? [],
    providerPortfolioUrls: s.provider_portfolio_urls ?? [],
  };
}

/** Anything unrecognised falls to products — the safe direction, and what every store was. */
function normaliseOfferings(raw: string[] | null | undefined): BusinessOffering[] {
  const known = (raw ?? []).filter(
    (value): value is BusinessOffering => value === "products" || value === "services",
  );
  return known.length > 0 ? known : ["products"];
}

export function toStoreSection(s: StoreSectionRead): StoreSection {
  return {
    id: s.id,
    title: s.title,
    slug: s.slug,
    description: s.description ?? null,
    coverImageUrl: s.cover_image_url ?? null,
    sortOrder: s.sort_order ?? 0,
    products: (s.products ?? []).map(toProduct),
  };
}

/** The API sends the review count as a string (or null). */
function toCount(value: string | number | null | undefined) {
  const n = typeof value === "number" ? value : Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) ? n : 0;
}

export function toProduct(p: ProductRead): Product {
  const images = (p.image_urls?.length ? p.image_urls : p.image_url ? [p.image_url] : []).filter(Boolean) as string[];
  const created = p.created_at ? new Date(p.created_at).getTime() : 0;

  const tags: ProductTag[] = [];
  if (p.section === "popular") tags.push("popular");
  if (p.section === "flash-sale" || p.placement_tags?.includes("flash-sale") || p.flash_sale_event_slug) tags.push("flash");
  if (created && Date.now() - created < NEW_WINDOW_MS) tags.push("new");

  const slugs = new Set<string>([...(p.category_slugs ?? []), ...(p.category ? [slugify(p.category)] : [])]);

  return {
    id: p.id,
    name: p.title,
    description: p.description ?? "",
    price: p.price,
    compareAtPrice: p.old_price && p.old_price > p.price ? p.old_price : null,
    discountLabel: p.discount ?? null,
    storeId: p.store_id ?? null,
    categoryName: p.category ?? "",
    categorySlugs: [...slugs],
    subcategory: p.subcategory ?? null,
    rating: p.rating ?? 0,
    reviewCount: toCount(p.reviews),
    stock: p.stock ?? 0,
    images,
    colors: p.color_options ?? [],
    sizes: p.size_options ?? [],
    specifications: p.specifications ?? [],
    tags,
    flashSale:
      p.flash_sale_ends_at || p.flash_sale_event_title
        ? {
            endsAt: p.flash_sale_ends_at ?? null,
            unitsRemaining: p.flash_sale_units_remaining ?? null,
            eventTitle: p.flash_sale_event_title ?? null,
          }
        : null,
    createdAt: p.created_at ?? "",
    updatedAt: p.updated_at ?? p.created_at,
    isNegotiable: Boolean(p.is_negotiable),
    negotiationNote: p.negotiation_note ?? null,
  };
}

export function toVoucher(v: StoreVoucherRead): Voucher {
  return {
    id: v.id,
    code: v.code,
    storeId: v.store_id ?? null,
    storeName: v.store_name ?? null,
    title: v.title,
    description: v.description ?? null,
    rewardText: rewriteMoneyText(v.reward_text, formatMoney),
    minSpend: v.min_subtotal,
    expiresAt: v.expires_at ?? null,
    claimed: Boolean(v.claimed),
    issuerName: v.issuer_name ?? null,
  };
}

export function toReview(r: ProductReviewRead): Review {
  return {
    id: r.id,
    author: r.user_display_name,
    rating: r.rating,
    date: r.created_at,
    body: r.comment,
    vendorReply: r.vendor_reply ?? null,
  };
}

/* ---------- Orders ---------- */


/**
 * The vendor stage the API reports, mapped exactly.
 *
 * Exactly, and never by stem. A previous matcher joined `delivery_status` into the text it
 * searched, and that column defaults to "not_dispatched" — which contains "dispatch". Every
 * undispatched package therefore read as "Out for delivery": a brand-new order appeared to
 * be already on its way, with Confirmed and Preparing drawn in behind it.
 *
 * `processing` and `ready` are two vendor stages a shopper has no use for; both read as
 * "Preparing". Anything unrecognised returns null so the caller falls back rather than
 * inventing a stage.
 */
const VENDOR_STAGE_TO_FULFILMENT: Record<string, FulfilmentStatus> = {
  pending: "pending",
  confirmed: "confirmed",
  processing: "preparing",
  ready: "preparing",
  out_for_delivery: "out_for_delivery",
  delivered: "delivered",
  cancelled: "cancelled",
};

export function vendorStageToFulfilment(stage: string | null | undefined): FulfilmentStatus | null {
  return VENDOR_STAGE_TO_FULFILMENT[(stage ?? "").trim().toLowerCase()] ?? null;
}

const humanise = (status: string) => status.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());

function toOrderItem(i: OrderItemRead): OrderItem {
  return {
    id: i.id,
    productId: i.product_id,
    name: i.title,
    imageUrl: i.image_url ?? null,
    quantity: i.quantity,
    unitPrice: i.unit_price,
    lineTotal: i.line_total,
    size: i.selected_size ?? null,
    color: i.selected_color ?? null,
    available: i.product_available ?? null,
    // Missing means an older response: offer the return and let the API decide.
    returnable: i.is_returnable ?? true,
  };
}

function toPackage(p: OrderPackageRead, items: OrderItem[], collecting: boolean): OrderPackage {
  let status: FulfilmentStatus = "pending";
  if (p.cancelled_at) status = "cancelled";
  else if (p.delivered_at) status = "delivered";
  else if (p.delivery_problem_reason) status = "delayed";
  // One exact value: a package that left once and is waiting to go out again keeps `dispatched_at`.
  else if (p.delivery_status === "rescheduled") status = "rescheduled";
  else if (p.dispatched_at) status = "out_for_delivery";
  else if (collecting && p.vendor_status === "ready") status = "ready_to_collect";
  // Matched exactly, and `delivery_status` is not consulted for any stage here. Its default is
  // "not_dispatched", which contains the substring "dispatch" — so the stem matcher read
  // every undispatched package as "Out for delivery". A brand-new order showed as already
  // on its way, and the progress bar drew Confirmed and Preparing behind it. The vendor
  // dashboard hit the same thing and stopped using the matcher for the same reason.
  else status = vendorStageToFulfilment(p.vendor_status) ?? "pending";

  return {
    id: p.id,
    number: p.package_number,
    storeId: p.store_id ?? null,
    storeName: p.store_name ?? "Vendor",
    status,
    items,
    itemsSubtotal: p.items_subtotal,
    discountShare: p.discount_share,
    deliveryFee: p.delivery_fee,
    deliveryFeeWaived: p.delivery_fee_waived,
    eta: p.tracking_eta ?? null,
    problem: p.delivery_problem_reason ?? null,
    dispatchedAt: p.dispatched_at ?? null,
    deliveredAt: p.delivered_at ?? null,
    rescheduleRequestedAt: p.reschedule_requested_at ?? null,
    rescheduleNote: p.reschedule_note ?? null,
    delivery: toOrderDelivery(p.delivery),
    tripGroup: p.trip_group ?? null,
    readyBy: p.ready_by ?? null,
    handoverCode: p.handover_code ?? null,
    handoverCodeLocked: p.handover_code_locked ?? false,
  };
}


const RETURN_TYPES = new Set<ReturnRequestType>(["refund", "exchange", "return"]);

function toReturnRequest(r: ReturnRequestRead): ReturnRequest {
  return {
    id: r.id,
    orderId: r.order_id,
    itemId: r.order_item_id,
    // Free text on the wire; anything unrecognised is treated as a plain return.
    type: RETURN_TYPES.has(r.request_type as ReturnRequestType) ? (r.request_type as ReturnRequestType) : "return",
    quantity: r.quantity,
    reason: r.reason,
    details: r.details ?? "",
    status: r.status,
    evidenceImageUrls: r.evidence_image_urls ?? [],
    adminNote: r.admin_note ?? null,
    refundAmount: r.refund_amount ?? null,
    createdAt: r.created_at,
  };
}

export function toOrder(o: OrderRead): Order {
  const items = o.items.map(toOrderItem);
  const byId = new Map(items.map((i) => [i.id, i]));
  const rawPackages = o.packages ?? [];

  const packages = rawPackages.map((p) => {
    const own = (p.item_ids ?? []).flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
    // A single package with no item ids simply holds the whole order.
    return toPackage(p, own.length || rawPackages.length > 1 ? own : items, o.delivery_method === "collect");
  });

  return {
    id: o.id,
    number: o.order_number,
    placedAt: o.placed_at,
    // Same reasoning as the package above: the vendor stage, matched exactly.
    status: packages.length ? rollupStatus(packages) : (vendorStageToFulfilment(o.vendor_status) ?? "pending"),
    lifecycle: o.status,
    vendorStage: o.vendor_status,
    cancellationStatus: (o.cancellation_status ?? "none") as Order["cancellationStatus"],
    cancellationRequestedAt: o.cancellation_requested_at ?? null,
    cancellationReasonCode: o.cancellation_reason_code ?? null,
    cancellationDecisionNote: o.cancellation_decision_note ?? null,
    refundStatus: (o.refund_status ?? "not_applicable") as Order["refundStatus"],
    refunds: (o.refunds ?? []).map((r) => ({
      id: r.id,
      reference: r.reference,
      amount: r.amount,
      currency: r.currency,
      status: r.status,
      itemsAmount: r.items_amount ?? 0,
      deliveryAmount: r.delivery_amount ?? 0,
      discountWithheld: r.discount_withheld ?? 0,
      gatewayFeeWithheld: r.gateway_fee_withheld ?? 0,
      reasonNote: r.reason_note ?? null,
      providerReference: r.provider_reference ?? null,
      failureReason: r.failure_reason ?? null,
      confirmedAt: r.confirmed_at ?? null,
      createdAt: r.created_at,
    })),
    paymentStatus: o.payment_status,
    paidAt: o.paid_at ?? null,
    paymentLabel: o.payment_label,
    deliveryMethod: o.delivery_method,
    deliverOn: o.deliver_on ?? null,
    receiverName: o.receiver_name ?? null,
    subtotal: o.subtotal_amount,
    shipping: o.shipping_amount,
    discount: o.discount_amount,
    total: o.total_amount,
    packages,
    timeline: (o.timeline ?? []).map((e) => ({
      at: e.occurred_at,
      label: e.note?.trim() || humanise(e.status),
      status: e.status,
      actorRole: e.actor_role,
      packageId: typeof e.event_metadata?.package_id === "string" ? e.event_metadata.package_id : null,
    })),
    deliveryRating: o.delivery_rating ?? null,
    deliveryProblem: o.delivery_problem_reason ?? null,
    rescheduleRequestedAt: o.reschedule_requested_at ?? null,
    rescheduleNote: o.reschedule_note ?? null,
    returnRequests: (o.return_requests ?? []).map(toReturnRequest),
    address: {
      name: o.address_full_name,
      phone: o.address_phone,
      street: o.address_line || o.address_street,
      city: o.address_city,
      region: o.address_region,
    },
    // An API that doesn't say can't take one either.
    hasMapPin: o.has_map_pin ?? true,
  };
}
