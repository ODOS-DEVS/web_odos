import { SERVICE_ENDPOINTS } from "@/libs/api-endpoint";
import { toBookingStatus } from "@/libs/service-bookings";
import type {
  AvailabilityException,
  SavedAvailabilityException,
  AvailabilityRule,
  Booking,
  BookingDispute,
  BookingDraft,
  BookingHold,
  BookingQuote,
  BookingSlot,
  DisputeEvidence,
  ProviderApplicationInput,
  ProviderServicesState,
  PublicTeamMember,
  Quotation,
  QuotationAttachment,
  QuotationOffer,
  ServiceAddon,
  ServiceAddonInput,
  ServiceCategory,
  ServiceDetail,
  ServiceImage,
  ServiceInput,
  ServicePackage,
  ServicePackageInput,
  ServiceReview,
  ServiceSummary,
  TeamMember,
  TeamMemberInput,
  VendorServiceStatus,
  ProviderProject,
} from "@/types/services";
import { apiFetch } from "./http";

/* ---------- Wire shapes ---------- */

type CategoryRead = {
  id: string;
  slug: string;
  title: string;
  subtitle?: string | null;
  icon?: string | null;
  image_url?: string | null;
  parent_id?: string | null;
  sort_order?: number;
};

type ReviewRead = {
  id: string;
  rating: number;
  comment?: string | null;
  provider_response?: string | null;
  reviewer_name: string;
  created_at: string;
};

type SummaryRead = {
  id: string;
  slug: string;
  title: string;
  summary?: string | null;
  store_id: string;
  category_id?: string | null;
  pricing_model: string;
  booking_type: string;
  base_price: number;
  from_price?: number | null;
  currency: string;
  duration_minutes?: number | null;
  location_modes?: string[] | null;
  rating?: number | null;
  review_count?: number;
  booking_count?: number;
  provider_name?: string | null;
  provider_verification?: string | null;
  provider_city?: string | null;
  image_url?: string | null;
  status?: string;
};

type ProviderRead = {
  store_id: string;
  slug: string;
  name: string;
  city?: string | null;
  verification: string;
  headline?: string | null;
  years_experience?: number | null;
  rating?: number | null;
  logo_url?: string | null;
  cover_url?: string | null;
  bio?: string | null;
  credentials?: string[] | null;
  service_areas?: string[] | null;
  member_since?: string | null;
  completed_jobs?: number | null;
  review_count?: number | null;
};

export type ProjectRead = {
  id: string;
  service_id?: string | null;
  title: string;
  summary?: string | null;
  description?: string | null;
  location?: string | null;
  completed_on?: string | null;
  duration_label?: string | null;
  tags?: string[] | null;
  is_published?: boolean;
  sort_order?: number;
  cover_url?: string | null;
  images?: { id: string; image_url: string; caption?: string | null; kind?: string; sort_order?: number }[];
};

export const toProject = (p: ProjectRead): ProviderProject => ({
  id: p.id,
  serviceId: p.service_id ?? null,
  title: p.title,
  summary: p.summary ?? null,
  description: p.description ?? null,
  location: p.location ?? null,
  completedOn: p.completed_on ?? null,
  durationLabel: p.duration_label ?? null,
  tags: p.tags ?? [],
  isPublished: p.is_published ?? true,
  sortOrder: p.sort_order ?? 0,
  coverUrl: p.cover_url ?? null,
  images: (p.images ?? []).map((i) => ({
    id: i.id,
    url: i.image_url,
    caption: i.caption ?? null,
    kind: i.kind === "before" || i.kind === "after" ? i.kind : "gallery",
    sortOrder: i.sort_order ?? 0,
  })),
});

type DetailRead = SummaryRead & {
  provider?: ProviderRead | null;
  description?: string | null;
  payment_timing: string;
  service_areas?: string[] | null;
  lead_time_hours: number;
  max_advance_days: number;
  requirements_note?: string | null;
  cancellation_policy?: string | null;
  cancellation_free_hours?: number | null;
  cancellation_fee_percent?: number | null;
  booking_count?: number;
  packages?: PackageRead[];
  addons?: AddonRead[];
  images?: { image_url?: string | null; caption?: string | null; is_portfolio?: boolean }[];
  projects?: ProjectRead[];
};

type PackageRead = {
  id: string;
  title: string;
  description?: string | null;
  price: number;
  duration_minutes?: number | null;
  inclusions?: string[] | null;
  min_quantity?: number;
  sort_order?: number;
  is_active?: boolean;
};

type AddonRead = {
  id: string;
  title: string;
  description?: string | null;
  price: number;
  duration_minutes?: number;
  max_quantity?: number;
  sort_order?: number;
  is_active?: boolean;
};

/** One place that knows the wire names, so create and update cannot drift. */
const packageBody = (input: ServicePackageInput) => ({
  title: input.name,
  description: input.description,
  price: input.price,
  duration_minutes: input.durationMinutes,
  inclusions: input.inclusions,
  min_quantity: input.minQuantity,
  is_active: input.isActive,
  sort_order: input.sortOrder,
});

const addonBody = (input: ServiceAddonInput) => ({
  title: input.name,
  description: input.description,
  price: input.price,
  duration_minutes: input.durationMinutes,
  max_quantity: input.maxQuantity,
  is_active: input.isActive,
  sort_order: input.sortOrder,
});

type ImageRead = {
  id: string;
  image_url?: string | null;
  caption?: string | null;
  sort_order?: number;
};

const toImage = (i: ImageRead): ServiceImage => ({
  id: i.id,
  imageUrl: i.image_url ?? null,
  caption: i.caption ?? null,
  sortOrder: i.sort_order ?? 0,
});

/* ---------- Mappers ---------- */

const toCategory = (c: CategoryRead): ServiceCategory => ({
  id: c.id,
  slug: c.slug,
  title: c.title,
  subtitle: c.subtitle ?? null,
  icon: c.icon ?? null,
  imageUrl: c.image_url ?? null,
  parentId: c.parent_id ?? null,
  sortOrder: c.sort_order ?? 0,
});

const toSummary = (s: SummaryRead): ServiceSummary => ({
  id: s.id,
  slug: s.slug,
  title: s.title,
  summary: s.summary ?? null,
  storeId: s.store_id,
  categoryId: s.category_id ?? null,
  pricingModel: s.pricing_model,
  bookingType: s.booking_type,
  basePrice: s.base_price,
  fromPrice: s.from_price ?? null,
  currency: s.currency,
  durationMinutes: s.duration_minutes ?? null,
  locationModes: s.location_modes ?? [],
  rating: s.rating ?? null,
  reviewCount: s.review_count ?? 0,
  bookingCount: s.booking_count ?? 0,
  providerName: s.provider_name ?? null,
  providerVerification: s.provider_verification ?? null,
  providerCity: s.provider_city ?? null,
  imageUrl: s.image_url ?? null,
  status: s.status ?? "active",
});

const toPackage = (p: PackageRead): ServicePackage => ({
  id: p.id,
  name: p.title,
  description: p.description ?? null,
  price: p.price,
  durationMinutes: p.duration_minutes ?? null,
  inclusions: p.inclusions ?? [],
  // Defaulted rather than required: the public detail endpoint has always
  // returned packages without these, and a missing floor means one.
  minQuantity: p.min_quantity ?? 1,
  isActive: p.is_active ?? true,
  sortOrder: p.sort_order ?? 0,
});

const toAddon = (a: AddonRead): ServiceAddon => ({
  id: a.id,
  name: a.title,
  description: a.description ?? null,
  price: a.price,
  maxQuantity: a.max_quantity ?? 1,
  durationMinutes: a.duration_minutes ?? 0,
  isActive: a.is_active ?? true,
  sortOrder: a.sort_order ?? 0,
});

const toDetail = (d: DetailRead): ServiceDetail => ({
  ...toSummary(d),
  provider: d.provider
    ? {
        storeId: d.provider.store_id,
        slug: d.provider.slug,
        name: d.provider.name,
        city: d.provider.city ?? null,
        verification: d.provider.verification,
        headline: d.provider.headline ?? null,
        yearsExperience: d.provider.years_experience ?? null,
        rating: d.provider.rating ?? null,
        logoUrl: d.provider.logo_url ?? null,
        coverUrl: d.provider.cover_url ?? null,
        bio: d.provider.bio ?? null,
        credentials: d.provider.credentials ?? [],
        serviceAreas: d.provider.service_areas ?? [],
        memberSince: d.provider.member_since ?? null,
        completedJobs: d.provider.completed_jobs ?? null,
        reviewCount: d.provider.review_count ?? null,
      }
    : null,
  projects: (d.projects ?? []).map(toProject),
  description: d.description ?? null,
  paymentTiming: d.payment_timing,
  serviceAreas: d.service_areas ?? [],
  leadTimeHours: d.lead_time_hours,
  maxAdvanceDays: d.max_advance_days,
  requirementsNote: d.requirements_note ?? null,
  cancellationPolicy: d.cancellation_policy ?? null,
  cancellationFreeHours: d.cancellation_free_hours ?? null,
  cancellationFeePercent: d.cancellation_fee_percent ?? null,
  bookingCount: d.booking_count ?? 0,
  packages: (d.packages ?? []).map(toPackage),
  addons: (d.addons ?? []).map(toAddon),
  images: (d.images ?? [])
    .map((i) => i.image_url)
    .filter((url): url is string => Boolean(url)),
  portfolio: (d.images ?? [])
    .filter((i) => i.is_portfolio && i.image_url)
    .map((i) => ({ url: i.image_url as string, caption: i.caption ?? null })),
});

/**
 * Mirrors `GET /services` exactly. The names matter: an unrecognised query parameter is silently
 * ignored by FastAPI, so a near-miss like `category` instead of `category_id` produces an
 * unfiltered list rather than an error — which is what happened here.
 */
export type ServiceListParams = {
  q?: string;
  /** A category *id*, matched against both category and subcategory. */
  category_id?: string;
  /** One business's services, for its storefront page. */
  store_id?: string;
  /** Matches providers based there or who travel there. */
  city?: string;
  min_price?: number;
  max_price?: number;
  min_rating?: number;
  location_mode?: string;
  booking_type?: string;
  limit?: number;
  offset?: number;
};

/** Everything `GET /services/search` accepts. The sort values are the API's own. */
export type ServiceSearchParams = ServiceListParams & {
  sort?: "relevance" | "rating" | "price_low" | "price_high" | "newest" | "popular";
};

/** The shape all three provider-state endpoints return. */
type ProviderStateRead = {
  has_store: boolean;
  services_enabled: boolean;
  verification: string;
  applied?: boolean;
  applied_at?: string | null;
  can_submit_listings?: boolean;
  rejection_reason?: string | null;
  changes_requested?: string | null;
  reviewed_at?: string | null;
  headline?: string | null;
  bio?: string | null;
  years_experience?: number | null;
  category_ids?: string[] | null;
  service_areas?: string[] | null;
  location_modes?: string[] | null;
  credentials?: string[] | null;
  portfolio_urls?: string[] | null;
};

/**
 * One mapper for eligibility, enable and apply, because they answer the same
 * question and drifted apart when each parsed the row itself.
 *
 * The optional fields are defaulted rather than required: a browser holding a
 * cached bundle can reach an older API, and a missing `can_submit_listings`
 * should close the gate rather than open it.
 */
function toProviderState(row: ProviderStateRead): ProviderServicesState {
  return {
    hasStore: row.has_store,
    servicesEnabled: row.services_enabled,
    verification: row.verification as ProviderServicesState["verification"],
    applied: row.applied ?? false,
    appliedAt: row.applied_at ?? null,
    canSubmitListings: row.can_submit_listings ?? false,
    rejectionReason: row.rejection_reason ?? null,
    changesRequested: row.changes_requested ?? null,
    reviewedAt: row.reviewed_at ?? null,
    headline: row.headline ?? null,
    bio: row.bio ?? null,
    yearsExperience: row.years_experience ?? null,
    categoryIds: row.category_ids ?? [],
    serviceAreas: row.service_areas ?? [],
    locationModes: row.location_modes ?? [],
    credentials: row.credentials ?? [],
    portfolioUrls: row.portfolio_urls ?? [],
  };
}

export const servicesService = {
  /** The admin-managed taxonomy. Public, so it can be prefetched for everyone. */
  async categories(): Promise<ServiceCategory[]> {
    const rows = await apiFetch<CategoryRead[]>(SERVICE_ENDPOINTS.categories, { auth: false });
    return rows.map(toCategory).sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
  },

  /**
   * One page of discovery results, with the size of the whole matching set.
   *
   * `total` is what lets the page say "15 services" honestly and know when to
   * stop paging; counting the array it just received would only ever report
   * the size of the page.
   */
  async search(
    params: ServiceSearchParams = {},
  ): Promise<{ items: ServiceSummary[]; total: number; hasMore: boolean }> {
    const page = await apiFetch<{
      items: SummaryRead[];
      total: number;
      has_more: boolean;
    }>(SERVICE_ENDPOINTS.servicesSearch, {
      auth: false,
      query: { limit: 24, ...params },
    });
    return {
      items: (page.items ?? []).map(toSummary),
      total: page.total ?? 0,
      hasMore: Boolean(page.has_more),
    };
  },

  async list(params: ServiceListParams = {}): Promise<ServiceSummary[]> {
    const rows = await apiFetch<SummaryRead[]>(SERVICE_ENDPOINTS.services, { auth: false, query: { limit: 60, ...params } });
    return rows.map(toSummary);
  },

  async detail(serviceId: string): Promise<ServiceDetail> {
    return toDetail(await apiFetch<DetailRead>(SERVICE_ENDPOINTS.service(serviceId), { auth: false }));
  },

  /** A page of published reviews for one listing. */
  async reviews(
    serviceId: string,
    params: { limit?: number; offset?: number } = {},
  ): Promise<{ items: ServiceReview[]; total: number; hasMore: boolean }> {
    const page = await apiFetch<{
      items: ReviewRead[];
      total: number;
      has_more: boolean;
    }>(SERVICE_ENDPOINTS.serviceReviews(serviceId), {
      query: { limit: 6, ...params },
    });
    return {
      items: (page.items ?? []).map((row) => ({
        id: row.id,
        rating: row.rating,
        comment: row.comment ?? null,
        providerResponse: row.provider_response ?? null,
        reviewerName: row.reviewer_name,
        createdAt: row.created_at,
      })),
      total: page.total ?? 0,
      hasMore: Boolean(page.has_more),
    };
  },

  /* -- Provider side -- */

  /**
   * Whether this vendor can list services, and why not.
   *
   * Every other provider route answers a store without services switched on
   * with a 403, which a client cannot tell apart from the marketplace being
   * down -- and the page used to show "not live on this environment" for what
   * was really "your shop hasn't turned this on".
   */
  async eligibility(): Promise<ProviderServicesState> {
    return toProviderState(
      await apiFetch<ProviderStateRead>(SERVICE_ENDPOINTS.vendorServicesEligibility),
    );
  },

  /**
   * Switch services on for this vendor's own store. Idempotent.
   *
   * Grants a workspace, not standing: listings can be drafted immediately but
   * not submitted until `apply` has been approved.
   */
  async enable(): Promise<ProviderServicesState> {
    return toProviderState(
      await apiFetch<ProviderStateRead>(SERVICE_ENDPOINTS.vendorServicesEnable, {
        method: "POST",
        revalidate: false,
      }),
    );
  },

  /**
   * Ask to be listed as a service provider.
   *
   * Re-applying after a refusal is the expected path, not an error -- the
   * server clears the old reason as the new answers go in.
   */
  async apply(input: ProviderApplicationInput): Promise<ProviderServicesState> {
    return toProviderState(
      await apiFetch<ProviderStateRead>(SERVICE_ENDPOINTS.vendorServicesApply, {
        method: "POST",
        revalidate: false,
        body: {
          headline: input.headline,
          bio: input.bio,
          years_experience: input.yearsExperience,
          category_ids: input.categoryIds,
          service_areas: input.serviceAreas,
          location_modes: input.locationModes,
          credentials: input.credentials,
          portfolio_urls: input.portfolioUrls,
        },
      }),
    );
  },

  /* --- Photographs of the work --------------------------------------
   *
   * The storefront card has had a 4:3 image slot since the marketplace was
   * built and nothing could fill it. For a trade, the photographs are the
   * argument -- and far easier to supply than a written description.
   */

  async images(serviceId: string): Promise<ServiceImage[]> {
    const rows = await apiFetch<ImageRead[]>(SERVICE_ENDPOINTS.vendorServiceImages(serviceId), {
      revalidate: false,
    });
    return rows.map(toImage);
  },

  async addImages(serviceId: string, files: File[]): Promise<ServiceImage[]> {
    const form = new FormData();
    for (const file of files) form.append("images", file);
    const rows = await apiFetch<ImageRead[]>(SERVICE_ENDPOINTS.vendorServiceImages(serviceId), {
      method: "POST",
      body: form,
      revalidate: false,
    });
    return rows.map(toImage);
  },

  async deleteImage(serviceId: string, imageId: string): Promise<void> {
    await apiFetch<void>(SERVICE_ENDPOINTS.vendorServiceImage(serviceId, imageId), {
      method: "DELETE",
      revalidate: false,
    });
  },

  /* --- The provider's menu ------------------------------------------
   *
   * Packages are the pricing for most trades here: a braider has a list,
   * not a rate. The listing's headline price is derived from the cheapest
   * one rather than typed in twice.
   */

  async packages(serviceId: string): Promise<ServicePackage[]> {
    const rows = await apiFetch<PackageRead[]>(
      SERVICE_ENDPOINTS.vendorServicePackages(serviceId),
      { revalidate: false },
    );
    return rows.map(toPackage);
  },

  async createPackage(serviceId: string, input: ServicePackageInput): Promise<ServicePackage> {
    return toPackage(
      await apiFetch<PackageRead>(SERVICE_ENDPOINTS.vendorServicePackages(serviceId), {
        method: "POST",
        revalidate: false,
        body: packageBody(input),
      }),
    );
  },

  async updatePackage(
    serviceId: string,
    packageId: string,
    input: ServicePackageInput,
  ): Promise<ServicePackage> {
    return toPackage(
      await apiFetch<PackageRead>(SERVICE_ENDPOINTS.vendorServicePackage(serviceId, packageId), {
        method: "PUT",
        revalidate: false,
        body: packageBody(input),
      }),
    );
  },

  async deletePackage(serviceId: string, packageId: string): Promise<void> {
    await apiFetch<void>(SERVICE_ENDPOINTS.vendorServicePackage(serviceId, packageId), {
      method: "DELETE",
      revalidate: false,
    });
  },

  async addons(serviceId: string): Promise<ServiceAddon[]> {
    const rows = await apiFetch<AddonRead[]>(
      SERVICE_ENDPOINTS.vendorServiceAddons(serviceId),
      { revalidate: false },
    );
    return rows.map(toAddon);
  },

  async createAddon(serviceId: string, input: ServiceAddonInput): Promise<ServiceAddon> {
    return toAddon(
      await apiFetch<AddonRead>(SERVICE_ENDPOINTS.vendorServiceAddons(serviceId), {
        method: "POST",
        revalidate: false,
        body: addonBody(input),
      }),
    );
  },

  async updateAddon(
    serviceId: string,
    addonId: string,
    input: ServiceAddonInput,
  ): Promise<ServiceAddon> {
    return toAddon(
      await apiFetch<AddonRead>(SERVICE_ENDPOINTS.vendorServiceAddon(serviceId, addonId), {
        method: "PUT",
        revalidate: false,
        body: addonBody(input),
      }),
    );
  },

  async deleteAddon(serviceId: string, addonId: string): Promise<void> {
    await apiFetch<void>(SERVICE_ENDPOINTS.vendorServiceAddon(serviceId, addonId), {
      method: "DELETE",
      revalidate: false,
    });
  },

  /**
   * One of this provider's own listings, in full.
   *
   * Not `detail()`: that reads the public route, which refuses anything not
   * already live, so it could never load a draft.
   */
  async mineDetail(serviceId: string): Promise<ServiceDetail> {
    return toDetail(
      await apiFetch<DetailRead>(SERVICE_ENDPOINTS.vendorService(serviceId), {
        revalidate: false,
      }),
    );
  },

  async mine(): Promise<ServiceSummary[]> {
    const rows = await apiFetch<SummaryRead[]>(SERVICE_ENDPOINTS.vendorServices, { revalidate: false });
    return rows.map(toSummary);
  },

  create: (input: ServiceInput, idempotencyKey?: string) =>
    apiFetch<unknown>(SERVICE_ENDPOINTS.vendorServices, {
      method: "POST",
      body: toWire(input),
      revalidate: false,
      // UX-015 / A5-R6: a repeat with this key returns the first listing, never a second.
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    }),

  update: (serviceId: string, input: Partial<ServiceInput>) =>
    apiFetch<unknown>(SERVICE_ENDPOINTS.vendorService(serviceId), {
      method: "PATCH",
      body: toWire(input),
      revalidate: false,
    }),

  /** Publish / unpublish. The API owns which transitions are legal. */
  /**
   * Move a listing between draft, review, paused and archived.
   *
   * `status` is a query parameter, not a body. It was being sent as JSON,
   * which FastAPI answered with a 422 for a missing query argument — so no
   * vendor could publish or hide a service from the website at all.
   *
   * The accepted values are `draft`, `pending_review`, `paused` and
   * `archived`; a provider cannot set `active` because approval is the
   * admin's to give. See `set_service_status` in service_controller.py.
   */
  setStatus: (serviceId: string, status: VendorServiceStatus) =>
    apiFetch<unknown>(SERVICE_ENDPOINTS.vendorServiceStatus(serviceId), {
      method: "POST",
      query: { status },
    }),
};

function toWire(input: Partial<ServiceInput>) {
  return {
    title: input.title,
    summary: input.summary,
    description: input.description,
    category_id: input.categoryId,
    pricing_model: input.pricingModel,
    booking_type: input.bookingType,
    payment_timing: input.paymentTiming,
    base_price: input.basePrice,
    duration_minutes: input.durationMinutes,
    location_modes: input.locationModes,
    service_areas: input.serviceAreas,
    requirements_note: input.requirementsNote,
    cancellation_policy: input.cancellationPolicy,
    cancellation_free_hours: input.cancellationFreeHours,
    cancellation_fee_percent: input.cancellationFeePercent,
  };
}

/* ---------- Bookings and quotations ---------- */

type BookingRead = {
  id: string;
  booking_number: string;
  has_review?: boolean;
  service_id: string;
  store_id: string;
  status: string;
  booking_type: string;
  scheduled_start_at?: string | null;
  scheduled_end_at?: string | null;
  location_mode?: string | null;
  location_address?: string | null;
  location_city?: string | null;
  customer_note?: string | null;
  currency: string;
  base_amount: number;
  addons_amount: number;
  total_amount: number;
  amount_paid: number;
  payment_status: string;
  /** D25: the terms copied onto the booking when it was made. Not sent by every API build yet. */
  cancellation_free_hours?: number | null;
  cancellation_fee_percent?: number | null;
  payment_deadline_at?: string | null;
  preferred_date?: string | null;
  preferred_time_window?: string | null;
  package_id?: string | null;
  package_title?: string | null;
  service_title?: string | null;
  provider_name?: string | null;
  payment_timing?: string;
  customer_name?: string | null;
  quotation_reference?: string | null;
  is_self_booking?: boolean;
  assigned_member?: {
    id: string;
    full_name: string;
    role_title?: string | null;
    avatar_url?: string | null;
    specialties?: string[] | null;
  } | null;
};

type QuotationOfferRead = {
  id: string;
  actor_role: string;
  amount: number;
  currency: string;
  message?: string | null;
  estimated_duration_minutes?: number | null;
  status: string;
  created_at: string;
};

type QuotationAttachmentRead = {
  id: string;
  actor_role: string;
  file_url: string;
  file_kind: string;
  file_name?: string | null;
  caption?: string | null;
  created_at: string;
};

type QuotationRead = {
  offers?: QuotationOfferRead[];
  attachments?: QuotationAttachmentRead[];
  can_accept?: boolean;
  id: string;
  reference: string;
  service_id: string;
  store_id: string;
  status: string;
  customer_brief: string;
  preferred_date?: string | null;
  location_mode?: string | null;
  location_city?: string | null;
  quoted_amount?: number | null;
  budget_amount?: number | null;
  package_id?: string | null;
  package_title?: string | null;
  customer_name?: string | null;
  currency: string;
  provider_message?: string | null;
  estimated_duration_minutes?: number | null;
  expires_at?: string | null;
  booking_id?: string | null;
  created_at: string;
};

type TeamMemberRead = {
  id: string;
  full_name: string;
  role_title?: string | null;
  phone_number?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  specialties?: string[] | null;
  is_public?: boolean;
  is_active?: boolean;
  sort_order?: number;
};

const toTeamMember = (m: TeamMemberRead): TeamMember => ({
  id: m.id,
  fullName: m.full_name,
  roleTitle: m.role_title ?? null,
  phoneNumber: m.phone_number ?? null,
  email: m.email ?? null,
  avatarUrl: m.avatar_url ?? null,
  specialties: m.specialties ?? [],
  isPublic: Boolean(m.is_public),
  isActive: m.is_active !== false,
  sortOrder: m.sort_order ?? 0,
});

const fromTeamMember = (input: TeamMemberInput) => ({
  full_name: input.fullName.trim(),
  role_title: input.roleTitle ?? null,
  phone_number: input.phoneNumber ?? null,
  email: input.email ?? null,
  avatar_url: input.avatarUrl ?? null,
  specialties: input.specialties ?? [],
  is_public: input.isPublic ?? false,
  is_active: input.isActive ?? true,
  sort_order: input.sortOrder ?? 0,
});

const toBooking = (b: BookingRead): Booking => ({
  hasReview: Boolean(b.has_review),
  // Absent on a backend that predates the team feature, and null whenever the
  // provider has not said who is going — both mean the same thing here.
  assignedMember: b.assigned_member
    ? {
        id: b.assigned_member.id,
        fullName: b.assigned_member.full_name,
        roleTitle: b.assigned_member.role_title ?? null,
        avatarUrl: b.assigned_member.avatar_url ?? null,
        specialties: b.assigned_member.specialties ?? [],
      }
    : null,
  id: b.id,
  bookingNumber: b.booking_number,
  serviceId: b.service_id,
  storeId: b.store_id,
  status: toBookingStatus(b.status),
  bookingType: b.booking_type,
  scheduledStartAt: b.scheduled_start_at ?? null,
  scheduledEndAt: b.scheduled_end_at ?? null,
  locationMode: b.location_mode ?? null,
  locationAddress: b.location_address ?? null,
  locationCity: b.location_city ?? null,
  customerNote: b.customer_note ?? null,
  currency: b.currency,
  baseAmount: b.base_amount,
  addonsAmount: b.addons_amount,
  totalAmount: b.total_amount,
  amountPaid: b.amount_paid,
  paymentStatus: b.payment_status,
  // D25: undefined = this API doesn't send the booking's own terms yet.
  cancellationTerms:
    "cancellation_free_hours" in b || "cancellation_fee_percent" in b
      ? { freeHours: b.cancellation_free_hours ?? null, feePercent: b.cancellation_fee_percent ?? null }
      : undefined,
  paymentDeadlineAt: b.payment_deadline_at ?? null,
  preferredDate: b.preferred_date ?? null,
  preferredTimeWindow: (b.preferred_time_window ?? null) as Booking["preferredTimeWindow"],
  packageId: b.package_id ?? null,
  packageTitle: b.package_title ?? null,
  serviceTitle: b.service_title ?? null,
  providerName: b.provider_name ?? null,
  paymentTiming: b.payment_timing ?? "upfront",
  customerName: b.customer_name ?? null,
  quotationReference: b.quotation_reference ?? null,
  isSelfBooking: b.is_self_booking ?? false,
});

const toQuotation = (q: QuotationRead): Quotation => ({
  id: q.id,
  reference: q.reference,
  serviceId: q.service_id,
  storeId: q.store_id,
  status: q.status,
  customerBrief: q.customer_brief,
  preferredDate: q.preferred_date ?? null,
  locationMode: q.location_mode ?? null,
  locationCity: q.location_city ?? null,
  quotedAmount: q.quoted_amount ?? null,
  budgetAmount: q.budget_amount ?? null,
  packageId: q.package_id ?? null,
  packageTitle: q.package_title ?? null,
  customerName: q.customer_name ?? null,
  currency: q.currency,
  providerMessage: q.provider_message ?? null,
  estimatedDurationMinutes: q.estimated_duration_minutes ?? null,
  expiresAt: q.expires_at ?? null,
  bookingId: q.booking_id ?? null,
  createdAt: q.created_at,
  offers: (q.offers ?? []).map(
    (o): QuotationOffer => ({
      id: o.id,
      actorRole: o.actor_role as QuotationOffer["actorRole"],
      amount: o.amount,
      currency: o.currency,
      message: o.message ?? null,
      estimatedDurationMinutes: o.estimated_duration_minutes ?? null,
      status: o.status,
      createdAt: o.created_at,
    }),
  ),
  attachments: (q.attachments ?? []).map(toQuotationAttachment),
  // Defaults closed. A cached bundle talking to an older API should hide the
  // accept button, not offer one the server will refuse.
  canAccept: q.can_accept ?? false,
});

const toQuotationAttachment = (a: QuotationAttachmentRead): QuotationAttachment => ({
  id: a.id,
  actorRole: a.actor_role as QuotationAttachment["actorRole"],
  fileUrl: a.file_url,
  // Anything the server does not call an image is offered as a download
  // rather than rendered into a broken <img>.
  fileKind: a.file_kind === "image" ? "image" : "file",
  fileName: a.file_name ?? null,
  caption: a.caption ?? null,
  createdAt: a.created_at,
});

export const quotationThreadService = {
  /** One request with its whole thread, and whether you may accept. */
  async get(quotationId: string): Promise<Quotation> {
    return toQuotation(
      await apiFetch<QuotationRead>(SERVICE_ENDPOINTS.quotation(quotationId), {
        revalidate: false,
      }),
    );
  },

  /**
   * Put a number on the table.
   *
   * One call for both sides: the server reads which side you are from the
   * quotation, so there is no field here that could claim to be the other
   * party.
   */
  /**
   * Attach photographs or documents to the thread.
   *
   * One call for both sides, like `counter`: the server reads which side you
   * are from the quotation, so nothing here can claim to be the other party.
   */
  async addAttachments(
    quotationId: string,
    files: File[],
    caption?: string | null,
  ): Promise<QuotationAttachment[]> {
    const form = new FormData();
    for (const file of files) form.append("files", file);
    if (caption?.trim()) form.append("caption", caption.trim());
    const rows = await apiFetch<QuotationAttachmentRead[]>(
      SERVICE_ENDPOINTS.quotationAttachments(quotationId),
      { method: "POST", body: form, revalidate: false },
    );
    return rows.map(toQuotationAttachment);
  },

  /** Remove a file you attached, while the thread is still open. */
  async removeAttachment(quotationId: string, attachmentId: string): Promise<void> {
    await apiFetch<void>(SERVICE_ENDPOINTS.quotationAttachment(quotationId, attachmentId), {
      method: "DELETE",
      revalidate: false,
    });
  },

  async counter(
    quotationId: string,
    input: { amount: number; message?: string | null; estimatedDurationMinutes?: number | null },
  ): Promise<Quotation> {
    return toQuotation(
      await apiFetch<QuotationRead>(SERVICE_ENDPOINTS.quotationOffers(quotationId), {
        method: "POST",
        revalidate: false,
        body: {
          amount: input.amount,
          message: input.message ?? null,
          estimated_duration_minutes: input.estimatedDurationMinutes ?? null,
        },
      }),
    );
  },
};

type DisputeEvidenceRead = {
  id: string;
  actor_role: string;
  file_url: string;
  file_kind: string;
  file_name?: string | null;
  caption?: string | null;
  created_at: string;
};

type DisputeRead = {
  id: string;
  reference: string;
  booking_id: string;
  raised_by_role: string;
  reason_code: string;
  description: string;
  desired_outcome?: string | null;
  respondent_statement?: string | null;
  respondent_responded_at?: string | null;
  status: string;
  resolution?: string | null;
  resolution_note?: string | null;
  resolved_at?: string | null;
  created_at: string;
  evidence?: DisputeEvidenceRead[];
};

const toDisputeEvidence = (e: DisputeEvidenceRead): DisputeEvidence => ({
  id: e.id,
  actorRole: e.actor_role as DisputeEvidence["actorRole"],
  fileUrl: e.file_url,
  fileKind: e.file_kind === "image" ? "image" : "file",
  fileName: e.file_name ?? null,
  caption: e.caption ?? null,
  createdAt: e.created_at,
});

const toDispute = (d: DisputeRead): BookingDispute => ({
  id: d.id,
  reference: d.reference,
  bookingId: d.booking_id,
  raisedByRole: d.raised_by_role as BookingDispute["raisedByRole"],
  reasonCode: d.reason_code,
  description: d.description,
  desiredOutcome: d.desired_outcome ?? null,
  respondentStatement: d.respondent_statement ?? null,
  respondentRespondedAt: d.respondent_responded_at ?? null,
  status: d.status as BookingDispute["status"],
  resolution: (d.resolution ?? null) as BookingDispute["resolution"],
  resolutionNote: d.resolution_note ?? null,
  resolvedAt: d.resolved_at ?? null,
  createdAt: d.created_at,
  evidence: (d.evidence ?? []).map(toDisputeEvidence),
});

/**
 * The case around a disputed booking.
 *
 * Raising one moves the booking to `disputed`, which stops the escrow sweeper
 * paying the provider while it is open. The money is not touched here — an
 * administrator settles it either way through the admin path.
 */
export const disputesService = {
  /** The dispute on a booking, open or settled. 404 when there is none. */
  async get(bookingId: string): Promise<BookingDispute> {
    return toDispute(
      await apiFetch<DisputeRead>(SERVICE_ENDPOINTS.bookingDispute(bookingId), {
        revalidate: false,
      }),
    );
  },

  async raise(
    bookingId: string,
    input: { reasonCode: string; description: string; desiredOutcome?: string | null },
  ): Promise<BookingDispute> {
    return toDispute(
      await apiFetch<DisputeRead>(SERVICE_ENDPOINTS.bookingDispute(bookingId), {
        method: "POST",
        revalidate: false,
        body: {
          reason_code: input.reasonCode,
          description: input.description,
          desired_outcome: input.desiredOutcome ?? null,
        },
      }),
    );
  },

  /** The other side's account of the same work. */
  async respond(bookingId: string, statement: string): Promise<BookingDispute> {
    return toDispute(
      await apiFetch<DisputeRead>(SERVICE_ENDPOINTS.bookingDisputeRespond(bookingId), {
        method: "POST",
        revalidate: false,
        body: { statement },
      }),
    );
  },

  async addEvidence(
    bookingId: string,
    files: File[],
    caption?: string | null,
  ): Promise<DisputeEvidence[]> {
    const form = new FormData();
    for (const file of files) form.append("files", file);
    if (caption?.trim()) form.append("caption", caption.trim());
    const rows = await apiFetch<DisputeEvidenceRead[]>(
      SERVICE_ENDPOINTS.bookingDisputeEvidence(bookingId),
      { method: "POST", body: form, revalidate: false },
    );
    return rows.map(toDisputeEvidence);
  },

  /** Drop a dispute you raised. An administrator still closes the booking. */
  async withdraw(bookingId: string): Promise<BookingDispute> {
    return toDispute(
      await apiFetch<DisputeRead>(SERVICE_ENDPOINTS.bookingDisputeWithdraw(bookingId), {
        method: "POST",
        revalidate: false,
      }),
    );
  },
};

export const bookingsService = {
  /** Every booking against this provider's services. */
  async forProvider(): Promise<Booking[]> {
    const rows = await apiFetch<BookingRead[]>(SERVICE_ENDPOINTS.vendorServiceBookings, { revalidate: false });
    return rows.map(toBooking);
  },

  /** The shopper's own bookings. */
  async mine(): Promise<Booking[]> {
    const rows = await apiFetch<BookingRead[]>(SERVICE_ENDPOINTS.bookings, { revalidate: false });
    return rows.map(toBooking);
  },

  /**
   * Moves a booking. The backend validates both the transition and that a provider is allowed to
   * make it, so callers must derive the target from `PROVIDER_TRANSITIONS` rather than guess.
   */
  /**
   * Moves a booking.
   *
   * The body field is `to_status`, which is what `BookingTransitionRequest`
   * requires. This sent `status` instead -- an extra field the schema ignored
   * alongside a required one it never received -- so every vendor accept came
   * back 422 "Field required" and the booking loop could not be completed at
   * all. The mobile client had the name right; only the website was wrong.
   */
  /**
   * Moves a booking and returns it in its new state.
   *
   * The endpoint has always answered with the updated `BookingRead` and this
   * discarded it, so a vendor accepting a booking saw nothing change until
   * they reloaded — the row could only update once an invalidation round
   * trip came back. Returning it lets the caller write the new row straight
   * into the cache.
   */
  async transition(bookingId: string, status: string, note?: string | null): Promise<Booking> {
    return toBooking(
      await apiFetch<BookingRead>(SERVICE_ENDPOINTS.bookingTransition(bookingId), {
        method: "POST",
        revalidate: false,
        body: { to_status: status, note: note ?? null },
      }),
    );
  },

  async quotationsForProvider(): Promise<Quotation[]> {
    const rows = await apiFetch<QuotationRead[]>(SERVICE_ENDPOINTS.vendorQuotations, { revalidate: false });
    return rows.map(toQuotation);
  },

  /**
   * Ask a provider what a job would cost.
   *
   * Deliberately carries no price: the whole point is that the customer does
   * not know it yet, and the provider answers with one.
   */
  async requestQuotation(
    serviceId: string,
    input: {
      brief: string;
      preferredDate?: string | null;
      locationMode?: string | null;
      locationCity?: string | null;
      budgetAmount?: number | null;
      packageId?: string | null;
    },
  ): Promise<Quotation> {
    const row = await apiFetch<QuotationRead>(
      SERVICE_ENDPOINTS.serviceQuotationRequest(serviceId),
      {
        method: "POST",
        revalidate: false,
        body: {
          brief: input.brief,
          preferred_date: input.preferredDate ?? null,
          location_mode: input.locationMode ?? null,
          location_city: input.locationCity ?? null,
          budget_amount: input.budgetAmount ?? null,
          package_id: input.packageId ?? null,
        },
      },
    );
    return toQuotation(row);
  },

  /** Accepting a quote creates the booking, which is what comes back. */
  async acceptQuotation(
    quotationId: string,
    input: { startAt?: string | null; locationAddress?: string | null; customerNote?: string | null } = {},
  ): Promise<Booking> {
    const row = await apiFetch<BookingRead>(SERVICE_ENDPOINTS.quotationAccept(quotationId), {
      method: "POST",
      revalidate: false,
      body: {
        start_at: input.startAt ?? null,
        location_address: input.locationAddress ?? null,
        customer_note: input.customerNote ?? null,
      },
    });
    return toBooking(row);
  },

  async declineQuotation(quotationId: string): Promise<Quotation> {
    const row = await apiFetch<QuotationRead>(SERVICE_ENDPOINTS.quotationDecline(quotationId), {
      method: "POST",
      revalidate: false,
    });
    return toQuotation(row);
  },

  async myQuotations(): Promise<Quotation[]> {
    const rows = await apiFetch<QuotationRead[]>(SERVICE_ENDPOINTS.quotations, { revalidate: false });
    return rows.map(toQuotation);
  },

  /**
   * Provider replies to an enquiry with a price.
   *
   * The fields are `amount` and `message`. This sent `quoted_amount` and
   * `provider_message` -- the names the *response* uses, not the request --
   * so `amount` was missing and every send came back 422 "Field required".
   * A provider could not answer an enquiry at all.
   */
  sendQuote: (
    quotationId: string,
    input: { amount: number; message?: string | null; durationMinutes?: number | null },
  ) =>
    apiFetch<unknown>(SERVICE_ENDPOINTS.vendorQuotationSend(quotationId), {
      method: "POST",
      body: {
        amount: input.amount,
        message: input.message ?? null,
        estimated_duration_minutes: input.durationMinutes ?? null,
      },
    }),
};

/* ---------- Slots, quotes, booking creation and escrow ---------- */

type SlotRead = { start_at: string; end_at: string };

type QuoteRead = {
  currency: string;
  base_amount: number;
  addons_amount: number;
  total_amount: number;
  deposit_amount: number;
  due_now: number;
  duration_minutes: number;
  addons?: { title: string; unit_price: number; quantity: number }[];
};

type HoldRead = {
  amount_held: number;
  work_completed_at?: string | null;
  auto_release_at?: string | null;
  customer_confirmed_at?: string | null;
  released_at?: string | null;
  release_reason?: string | null;
  awaiting_confirmation?: boolean;
};

const draftBody = (draft: BookingDraft) => ({
  package_id: draft.packageId ?? null,
  addons: (draft.addons ?? []).map((a) => ({ addon_id: a.addonId, quantity: a.quantity })),
  start_at: draft.startAt ?? null,
  location_mode: draft.locationMode ?? null,
  location_address: draft.locationAddress ?? null,
  location_city: draft.locationCity ?? null,
  customer_note: draft.customerNote ?? null,
  hours: draft.hours ?? null,
});

/**
 * The create body: a draft plus the two things only a real booking carries.
 *
 * Kept separate from `draftBody` because the quote endpoint takes neither,
 * and sending a pricing request an idempotency key reads as though repricing
 * were something that could be replayed.
 */
const createBody = (draft: BookingDraft) => ({
  ...draftBody(draft),
  preferred_date: draft.preferredDate ?? null,
  preferred_time_window: draft.preferredTimeWindow ?? null,
  idempotency_key: draft.idempotencyKey ?? null,
});

export const bookingFlowService = {
  /** Bookable times on one day. Empty means the provider has nothing free, not an error. */
  async slots(serviceId: string, day: string, draft: BookingDraft = {}): Promise<BookingSlot[]> {
    const query: Record<string, string | number> = { day };
    if (draft.packageId) query.package_id = draft.packageId;
    if (draft.hours) query.hours = draft.hours;
    const rows = await apiFetch<SlotRead[]>(SERVICE_ENDPOINTS.serviceSlots(serviceId), {
      auth: false,
      query,
      revalidate: false,
    });
    return rows.map((r) => ({ startAt: r.start_at, endAt: r.end_at }));
  },

  /**
   * What a configuration costs. The API calls this advisory and reprices when the booking is
   * written, so it is shown as an estimate and never used to decide what was charged.
   */
  async quote(serviceId: string, draft: BookingDraft): Promise<BookingQuote> {
    const q = await apiFetch<QuoteRead>(SERVICE_ENDPOINTS.serviceQuote(serviceId), {
      auth: false,
      method: "POST",
      body: draftBody(draft),
      revalidate: false,
    });
    return {
      currency: q.currency,
      baseAmount: q.base_amount,
      addonsAmount: q.addons_amount,
      totalAmount: q.total_amount,
      dueNow: q.due_now,
      durationMinutes: q.duration_minutes,
      addons: (q.addons ?? []).map((a) => ({ title: a.title, unitPrice: a.unit_price, quantity: a.quantity })),
    };
  },

  /** Creates the booking. Requires a session: it belongs to the signed-in customer. */
  async create(serviceId: string, draft: BookingDraft): Promise<Booking> {
    const row = await apiFetch<BookingRead>(`${SERVICE_ENDPOINTS.service(serviceId)}/bookings`, {
      method: "POST",
      body: createBody(draft),
      revalidate: false,
    });
    return toBooking(row);
  },

  /** One booking, as the customer or the provider reads it. */
  async get(bookingId: string): Promise<Booking> {
    return toBooking(
      await apiFetch<BookingRead>(SERVICE_ENDPOINTS.booking(bookingId), {
        revalidate: false,
      }),
    );
  },

  /** Opens a gateway checkout for the full booking amount. Returns where to send the customer. */
  /**
   * Opens the gateway for a booking.
   *
   * `callback_url` is required, not merely tidy. The backend falls back to
   * `odosmobileexpo://payments/return` when none is given — a deep link into
   * the phone app, which a desktop browser cannot open — so a web shopper who
   * paid for a booking was being redirected nowhere. Orders already passed
   * one; bookings did not.
   *
   * The backend appends `reference`, `bookingId` and `kind=booking` to
   * whatever is passed, so the landing page can settle the payment without
   * consulting this browser's storage. That matters when someone starts on a
   * laptop and approves the charge on their phone: the stash is on the other
   * device, but the URL travels with them.
   */
  async checkout(bookingId: string): Promise<{ checkoutUrl: string | null; reference: string | null }> {
    const origin = typeof window === "undefined" ? "" : window.location.origin;
    const row = await apiFetch<{
      authorization_url?: string | null;
      checkout_url?: string | null;
      reference?: string | null;
    }>(`${SERVICE_ENDPOINTS.booking(bookingId)}/checkout`, {
      method: "POST",
      revalidate: false,
      query: origin ? { callback_url: `${origin}/payment/return` } : undefined,
    });
    // The gateway URL comes back as `authorization_url`. This read
    // `checkout_url`, which the endpoint has never returned, so the value was
    // always null and the web shopper was never redirected to pay -- the flow
    // fell into the "no gateway session" branch every single time. The mobile
    // client had the name right; only the website was wrong.
    return {
      checkoutUrl: row.authorization_url ?? row.checkout_url ?? null,
      reference: row.reference ?? null,
    };
  },

  /**
   * Confirms a payment by reference. The gateway is the authority — the UI never marks a booking
   * paid on its own, it asks the backend to go and check.
   */
  /**
   * Settle a booking payment by its reference, and say what happened.
   *
   * The response was typed `unknown` and thrown away, so nothing could use
   * it to find out *which* booking a reference belonged to — which is what
   * the order result page needs when a service reference lands on it.
   * Idempotent: it reports an already-settled payment rather than re-taking
   * it, so calling it to identify a reference is safe.
   */
  async verifyPayment(
    reference: string,
  ): Promise<{ bookingId: string | null; paid: boolean; paymentStatus: string }> {
    const row = await apiFetch<{
      booking_id?: string | null;
      paid?: boolean;
      payment_status?: string;
    }>(`/bookings/payments/${encodeURIComponent(reference)}/verify`, {
      method: "POST",
      revalidate: false,
    });
    return {
      bookingId: row.booking_id ?? null,
      paid: Boolean(row.paid),
      paymentStatus: row.payment_status ?? "",
    };
  },

  /**
   * The customer's one review, which the API accepts only on a completed
   * booking and only once. `hasReview` on the booking is what stops the UI
   * offering it a second time.
   */
  leaveReview: (bookingId: string, input: { rating: number; comment?: string | null }) =>
    apiFetch<unknown>(`${SERVICE_ENDPOINTS.booking(bookingId)}/review`, {
      method: "POST",
      revalidate: false,
      body: { rating: input.rating, comment: input.comment?.trim() || null },
    }),

  /** The customer releasing the held payment once the work is actually done. */
  async confirmWork(bookingId: string): Promise<Booking> {
    const row = await apiFetch<BookingRead>(`${SERVICE_ENDPOINTS.booking(bookingId)}/confirm`, {
      method: "POST",
      revalidate: false,
    });
    return toBooking(row);
  },

  /** What ODOS is holding on this booking, and when it leaves. */
  async hold(bookingId: string): Promise<BookingHold> {
    const h = await apiFetch<HoldRead>(`${SERVICE_ENDPOINTS.booking(bookingId)}/hold`, { revalidate: false });
    return {
      amountHeld: h.amount_held,
      workCompletedAt: h.work_completed_at ?? null,
      autoReleaseAt: h.auto_release_at ?? null,
      customerConfirmedAt: h.customer_confirmed_at ?? null,
      releasedAt: h.released_at ?? null,
      releaseReason: h.release_reason ?? null,
      awaitingConfirmation: Boolean(h.awaiting_confirmation),
    };
  },
};

/* ---------- Availability ---------- */

type RuleRead = { id: string; weekday: number; start_time: string; end_time: string; is_active?: boolean };

/** "09:00:00" from the API, "09:00" in an <input type="time">. */
const toTimeInput = (value: string) => value.slice(0, 5);

export const availabilityService = {
  async rules(serviceId: string): Promise<AvailabilityRule[]> {
    const rows = await apiFetch<RuleRead[]>(SERVICE_ENDPOINTS.vendorServiceAvailability(serviceId), {
      revalidate: false,
    });
    return rows.map((r) => ({
      id: r.id,
      weekday: r.weekday,
      startTime: toTimeInput(r.start_time),
      endTime: toTimeInput(r.end_time),
      isActive: r.is_active ?? true,
    }));
  },

  /**
   * Replaces the whole week. The API deletes and rewrites rather than diffing, deliberately —
   * so the caller must always send the complete pattern, not just what changed.
   */
  replaceRules: (serviceId: string, rules: AvailabilityRule[]) =>
    apiFetch<unknown>(SERVICE_ENDPOINTS.vendorServiceAvailability(serviceId), {
      method: "PUT",
      body: rules.map((r) => ({ weekday: r.weekday, start_time: r.startTime, end_time: r.endTime })),
      revalidate: false,
    }),

  /** From today on, soonest first. */
  async exceptions(serviceId: string): Promise<SavedAvailabilityException[]> {
    const rows = await apiFetch<
      { id: string; exception_date: string; is_available: boolean; start_time: string | null; end_time: string | null; note: string | null; service_id: string | null }[]
    >(SERVICE_ENDPOINTS.vendorServiceExceptions(serviceId), { revalidate: false });
    return rows.map((r) => ({
      id: r.id,
      exceptionDate: r.exception_date,
      isAvailable: r.is_available,
      startTime: r.start_time,
      endTime: r.end_time,
      note: r.note,
      everyService: r.service_id === null,
    }));
  },

  removeException: (id: string) =>
    apiFetch<unknown>(SERVICE_ENDPOINTS.vendorAvailabilityException(id), { method: "DELETE", revalidate: false }),

  /** A one-off closure or special hours on a date. */
  addException: (serviceId: string, exception: AvailabilityException) =>
    apiFetch<unknown>(SERVICE_ENDPOINTS.vendorAvailabilityExceptions, {
      method: "POST",
      body: {
        service_id: serviceId,
        exception_date: exception.exceptionDate,
        is_available: exception.isAvailable,
        start_time: exception.startTime ?? null,
        end_time: exception.endTime ?? null,
        note: exception.note ?? null,
      },
      revalidate: false,
    }),
};

/**
 * The provider's own team.
 *
 * Every call is provider-scoped on the API: a product-only shop gets 403, and
 * one provider cannot reach another's staff even with a valid member id.
 */
export const teamService = {
  /** The team a provider has chosen to show. Public — no login, no contact details. */
  async publicTeam(storeId: string): Promise<PublicTeamMember[]> {
    const rows = await apiFetch<{
      id: string;
      full_name: string;
      role_title?: string | null;
      avatar_url?: string | null;
      specialties?: string[] | null;
    }[]>(SERVICE_ENDPOINTS.storeTeam(storeId), { revalidate: false });
    return rows.map((row) => ({
      id: row.id,
      fullName: row.full_name,
      roleTitle: row.role_title ?? null,
      avatarUrl: row.avatar_url ?? null,
      specialties: row.specialties ?? [],
    }));
  },

  async list(): Promise<TeamMember[]> {
    const rows = await apiFetch<TeamMemberRead[]>(SERVICE_ENDPOINTS.vendorTeam, { revalidate: false });
    return rows.map(toTeamMember);
  },

  async create(input: TeamMemberInput): Promise<TeamMember> {
    return toTeamMember(
      await apiFetch<TeamMemberRead>(SERVICE_ENDPOINTS.vendorTeam, {
        method: "POST",
        body: fromTeamMember(input),
        revalidate: false,
      }),
    );
  },

  async update(memberId: string, input: TeamMemberInput): Promise<TeamMember> {
    return toTeamMember(
      await apiFetch<TeamMemberRead>(SERVICE_ENDPOINTS.vendorTeamMember(memberId), {
        method: "PATCH",
        body: fromTeamMember(input),
        revalidate: false,
      }),
    );
  },

  /**
   * Takes someone off the team. The API deactivates rather than deletes
   * anyone with work against their name, so past bookings keep saying who
   * did them — which is why this resolves to void rather than a deleted flag.
   */
  async remove(memberId: string): Promise<void> {
    await apiFetch<void>(SERVICE_ENDPOINTS.vendorTeamMember(memberId), {
      method: "DELETE",
      revalidate: false,
    });
  },

  /** Says who is going. `null` clears it. */
  async assign(bookingId: string, memberId: string | null): Promise<Booking> {
    return toBooking(
      await apiFetch<BookingRead>(SERVICE_ENDPOINTS.bookingAssignee(bookingId, memberId), {
        method: "POST",
        revalidate: false,
      }),
    );
  },
};
