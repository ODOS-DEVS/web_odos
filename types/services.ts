/**
 * The service marketplace: providers offer work rather than stock.
 *
 * A store declares what it does through `offerings` — `["products"]`, `["services"]` or both —
 * so a single vendor account can sell goods, offer services, or both without a second login.
 */
export type StoreOffering = "products" | "services";

/** Admin-managed taxonomy, one level of nesting. Never hardcoded: the admin dashboard owns it. */
export type ServiceCategory = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  icon: string | null;
  imageUrl: string | null;
  parentId: string | null;
  sortOrder: number;
};

/** How the price works. `quote` means the figure shown is indicative until the provider replies. */
export type ServicePricingModel = "fixed" | "hourly" | "quote" | string;

/** `request` needs the provider to accept; `instant` books a slot outright. */
/**
 * How a service is booked. Mirrors `BOOKING_TYPES` in app/models/service.py.
 *
 * `quote` and `consultation` were missing here, which mattered: the API gates
 * the quotation endpoints on `booking_type === "quote"`, so anything keying off
 * the pricing model instead asks the wrong question.
 */
export type ServiceBookingType =
  /** Pick a slot, pay, confirmed. */
  | "instant"
  /** Pick a slot, the provider accepts or declines. */
  | "request"
  /** Describe the job, the provider quotes, the customer accepts. */
  | "quote"
  /** Talk first — no slot and no money up front. */
  | "consultation"
  | string;

export type ServiceSummary = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  storeId: string;
  categoryId: string | null;
  pricingModel: ServicePricingModel;
  bookingType: ServiceBookingType;
  basePrice: number;
  /**
   * The lowest price actually on sale: the cheapest active package where
   * there is a menu, the base price otherwise.
   *
   * `basePrice` alone advertised figures nobody could buy at — PGL showed
   * "From GH₵1,000" above a menu starting at GH₵1,500.
   */
  fromPrice: number | null;
  currency: string;
  durationMinutes: number | null;
  locationModes: string[];
  rating: number | null;
  reviewCount: number;
  /** Completed bookings. Lets a list say "popular" without asking per listing. */
  bookingCount: number;
  /** Who is doing the work — the first question a card has to answer. */
  providerName: string | null;
  providerVerification: string | null;
  providerCity: string | null;
  imageUrl: string | null;
  /** Lifecycle, for the provider's own list. Public lists only ever carry "active". */
  status: string;
};

export type ServicePackage = {
  id: string;
  /** `title` on the wire, not `name`. */
  name: string;
  description: string | null;
  price: number;
  durationMinutes: number | null;
  inclusions: string[];
  /** Smallest order this is sold in: fifty plates, ten shirts. */
  minQuantity: number;
  isActive: boolean;
  sortOrder: number;
};

/** A photograph of finished work, attached to a listing. */
export type ServiceImage = {
  id: string;
  imageUrl: string | null;
  caption: string | null;
  sortOrder: number;
};

/** What a provider fills in to add or change one line of their menu. */
export type ServicePackageInput = {
  name: string;
  description: string | null;
  price: number;
  durationMinutes: number | null;
  inclusions: string[];
  minQuantity: number;
  isActive: boolean;
  sortOrder: number;
};

export type ServiceAddon = {
  id: string;
  /** `title` on the wire, not `name`. */
  name: string;
  description: string | null;
  price: number;
  maxQuantity: number;
  /** Time this adds to the appointment, so the slot accounts for it. */
  durationMinutes: number;
  isActive: boolean;
  sortOrder: number;
};

export type ServiceAddonInput = {
  name: string;
  description: string | null;
  price: number;
  durationMinutes: number;
  maxQuantity: number;
  isActive: boolean;
  sortOrder: number;
};

/** One published review, as the detail page shows it. */
export type ServiceReview = {
  id: string;
  rating: number;
  comment: string | null;
  /** The provider's reply, when they left one. */
  providerResponse: string | null;
  /** A first name and an initial — never a full identity. */
  reviewerName: string;
  createdAt: string;
};

/** A photograph of a project. `before` and `after` frames pair up in order. */
export type ProjectImage = {
  id: string;
  url: string;
  caption: string | null;
  kind: "gallery" | "before" | "after";
  sortOrder: number;
};

/** One piece of a provider's past work: the job, its story, its photographs. */
export type ProviderProject = {
  id: string;
  /** The listing it shows off; null = shown on every listing of the provider. */
  serviceId: string | null;
  title: string;
  summary: string | null;
  description: string | null;
  location: string | null;
  /** ISO date. */
  completedOn: string | null;
  durationLabel: string | null;
  tags: string[];
  isPublished: boolean;
  sortOrder: number;
  coverUrl: string | null;
  images: ProjectImage[];
};

/** What a provider sends to add or change a project. Photographs go separately. */
export type ProviderProjectInput = {
  title: string;
  summary: string | null;
  description: string | null;
  location: string | null;
  completedOn: string | null;
  durationLabel: string | null;
  tags: string[];
  serviceId: string | null;
  isPublished: boolean;
  sortOrder: number;
};

export type ServiceDetail = ServiceSummary & {
  /** Published past work: this listing's first, then the provider's general projects. */
  projects: ProviderProject[];
  /** Who is doing the work, carried by the listing itself. */
  provider: {
    storeId: string;
    slug: string;
    name: string;
    city: string | null;
    verification: string;
    headline: string | null;
    yearsExperience: number | null;
    rating: number | null;
    logoUrl: string | null;
    /** The store's banner, for the page's cover. */
    coverUrl: string | null;
    bio: string | null;
    credentials: string[];
    serviceAreas: string[];
    /** ISO date the business joined ODOS. */
    memberSince: string | null;
    /** Bookings completed across all their listings. */
    completedJobs: number | null;
    /** Published reviews across all their listings. */
    reviewCount: number | null;
  } | null;
  description: string | null;
  paymentTiming: string;
  serviceAreas: string[];
  leadTimeHours: number;
  maxAdvanceDays: number;
  requirementsNote: string | null;
  cancellationPolicy: string | null;
  /** D23: free to cancel until this many hours before the start. null = no terms. */
  cancellationFreeHours: number | null;
  /** D23: what the provider keeps after that, in percent. null = no terms. */
  cancellationFeePercent: number | null;
  bookingCount: number;
  packages: ServicePackage[];
  addons: ServiceAddon[];
  images: string[];
  /** Images the provider flagged as portfolio work, with their captions. */
  portfolio: { url: string; caption: string | null }[];
};

/** What a provider sends when creating or editing a listing. */
/**
 * How the money is taken. Only these two exist: `upfront` is the escrow model (customer pays in
 * full, ODOS holds it until the work is confirmed) and `free` is for consultations and
 * quote-first work where nothing is charged at booking.
 */
export type ServicePaymentTiming = "upfront" | "free";

export type ServiceInput = {
  title: string;
  paymentTiming?: ServicePaymentTiming;
  summary?: string | null;
  description?: string | null;
  categoryId?: string | null;
  pricingModel: ServicePricingModel;
  bookingType: ServiceBookingType;
  basePrice: number;
  durationMinutes?: number | null;
  locationModes?: string[];
  serviceAreas?: string[];
  requirementsNote?: string | null;
  cancellationPolicy?: string | null;
  /** D23 refund terms. Both null = full refund whenever the customer cancels. */
  cancellationFreeHours?: number | null;
  cancellationFeePercent?: number | null;
};

/* ---------- The provider's team ---------- */

/**
 * Someone who does the work for a provider.
 *
 * Not a user account: most staff in these businesses have no ODOS login, and
 * requiring one before a provider can write down who works for them would
 * mean nobody uses this.
 */
export type TeamMember = {
  id: string;
  fullName: string;
  roleTitle: string | null;
  phoneNumber: string | null;
  email: string | null;
  avatarUrl: string | null;
  specialties: string[];
  /** Shown on the public profile. Off unless the provider asks for it. */
  isPublic: boolean;
  /** Someone who has left is deactivated, so past bookings still say who did the work. */
  isActive: boolean;
  sortOrder: number;
};

export type TeamMemberInput = {
  fullName: string;
  roleTitle?: string | null;
  phoneNumber?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  specialties?: string[];
  isPublic?: boolean;
  isActive?: boolean;
  sortOrder?: number;
};

/** What a customer may see: no contact details — they reach the business, not the person. */
export type PublicTeamMember = {
  id: string;
  fullName: string;
  roleTitle: string | null;
  avatarUrl: string | null;
  specialties: string[];
};

/* ---------- Bookings and quotations ---------- */

/** The nine states a booking moves through. Mirrors `TRANSITIONS` in the backend state machine. */
export type BookingStatus =
  | "pending_provider"
  | "pending_payment"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "declined"
  | "expired"
  | "disputed";

export type Booking = {
  id: string;
  bookingNumber: string;
  /** The customer gets one review per booking, and only once it is completed. */
  hasReview: boolean;
  serviceId: string;
  storeId: string;
  status: BookingStatus;
  bookingType: string;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  locationMode: string | null;
  locationAddress: string | null;
  locationCity: string | null;
  customerNote: string | null;
  currency: string;
  baseAmount: number;
  addonsAmount: number;
  totalAmount: number;
  amountPaid: number;
  paymentStatus: string;
  /**
   * D25: the cancellation terms fixed on this booking when it was made. The
   * refund follows these, not the listing's current terms. Undefined when the
   * API doesn't send them; null fields = no terms (full refund).
   */
  cancellationTerms?: { freeHours: number | null; feePercent: number | null };
  paymentDeadlineAt: string | null;
  /**
   * What the customer asked for when there was no slot to pick.
   *
   * A by-request service has no appointment length, so the calendar cannot
   * offer times and `scheduledStartAt` stays null until the provider agrees
   * one. These carry the customer's answer to "when?" so the vendor stops
   * seeing "No time scheduled yet" on a booking that was in fact dated.
   */
  preferredDate: string | null;
  preferredTimeWindow: "morning" | "afternoon" | "evening" | "any" | null;
  packageId: string | null;
  packageTitle: string | null;
  serviceTitle: string | null;
  /** The business doing the work. Use this wherever a sentence needs a who —
   *  a listing title cannot accept a booking or confirm a time. */
  providerName: string | null;
  /** upfront | free. Decides whether accepting outright is even offered. */
  paymentTiming: string;
  /** Who the job is for. No contact details — those stay behind the chat. */
  customerName: string | null;
  /** The enquiry this came from, when it was quoted rather than booked. */
  quotationReference: string | null;
  /** Customer and provider are the same person; nothing can act on it. */
  isSelfBooking: boolean;
  /** Who the provider assigned. Null is normal, and the only state a one-person trade has. */
  assignedMember: PublicTeamMember | null;
};

/** Readable labels for `preferredTimeWindow`. */
export const TIME_WINDOWS = [
  { value: "any", label: "Any time" },
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
] as const;

/** Mirrors the `ck_quotations_status` check constraint. */
export type QuotationStatus =
  | "requested"
  | "sent"
  | "accepted"
  | "declined"
  | "expired"
  | "withdrawn"
  | string;

/** One bid in a request's back-and-forth. */
export type QuotationOffer = {
  id: string;
  /** Which side of the table this came from. */
  actorRole: "customer" | "provider";
  amount: number;
  currency: string;
  message: string | null;
  estimatedDurationMinutes: number | null;
  /** pending | accepted | rejected | withdrawn | superseded */
  status: string;
  createdAt: string;
};

/* ---------- Disputes ---------- */

/** Why a booking is being disputed. Mirrors `DISPUTE_REASONS` on the API. */
export const DISPUTE_REASONS = [
  { value: "work_not_done", label: "The work was never done" },
  { value: "work_incomplete", label: "It was started but not finished" },
  { value: "work_unsatisfactory", label: "It was done badly" },
  { value: "not_as_described", label: "It wasn't the service I was sold" },
  { value: "provider_no_show", label: "They never turned up" },
  { value: "scope_disagreement", label: "We disagree about what was agreed" },
  { value: "overcharged", label: "I was charged more than agreed" },
  { value: "other", label: "Something else" },
] as const;

/** What the customer wants done about it. Mirrors `DISPUTE_OUTCOMES_SOUGHT`. */
export const DISPUTE_OUTCOMES = [
  { value: "full_refund", label: "A full refund" },
  { value: "partial_refund", label: "A partial refund" },
  { value: "work_completed", label: "The job finished" },
  { value: "redo", label: "The work done again" },
  { value: "other", label: "Something else" },
] as const;

/** A file either side filed to support their account of the work. */
export type DisputeEvidence = {
  id: string;
  actorRole: "customer" | "provider" | "admin";
  fileUrl: string;
  fileKind: "image" | "file";
  fileName: string | null;
  caption: string | null;
  createdAt: string;
};

/**
 * A dispute as either party reads it.
 *
 * Both sides see the same record, including the resolution and its reasoning.
 * Showing a provider an accusation without its evidence, or a customer an
 * outcome without the reason, is how a settled case still feels arbitrary.
 */
export type BookingDispute = {
  id: string;
  reference: string;
  bookingId: string;
  raisedByRole: "customer" | "provider";
  reasonCode: string;
  description: string;
  desiredOutcome: string | null;
  /** The other side's account. Null until they answer. */
  respondentStatement: string | null;
  respondentRespondedAt: string | null;
  status: "open" | "resolved" | "withdrawn";
  /** `completed` released to the provider; `cancelled` returned it. */
  resolution: "completed" | "cancelled" | null;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
  evidence: DisputeEvidence[];
};

/** A photograph or document on a quotation thread. */
export type QuotationAttachment = {
  id: string;
  /** Which side sent it. Set by the server, never by the sender. */
  actorRole: "customer" | "provider";
  fileUrl: string;
  /** `image` renders inline; `file` becomes a download link. */
  fileKind: "image" | "file";
  fileName: string | null;
  caption: string | null;
  createdAt: string;
};

export type Quotation = {
  id: string;
  reference: string;
  serviceId: string;
  storeId: string;
  status: QuotationStatus;
  customerBrief: string;
  preferredDate: string | null;
  locationMode: string | null;
  locationCity: string | null;
  quotedAmount: number | null;
  /** What the customer said they had to spend, if they said. Never a cap. */
  budgetAmount: number | null;
  /** The tier they were looking at when they asked. */
  packageId: string | null;
  packageTitle: string | null;
  /** Who is asking. The provider's queue showed a brief with no name on it. */
  customerName: string | null;
  currency: string;
  providerMessage: string | null;
  estimatedDurationMinutes: number | null;
  expiresAt: string | null;
  bookingId: string | null;
  createdAt: string;
  /** The whole thread, oldest first. Superseded offers included. */
  offers: QuotationOffer[];
  /**
   * Photographs and documents from either side, oldest first.
   *
   * Usually pictures of the job the price is being argued over — a brief is
   * words about work, and a provider pricing words is guessing.
   */
  attachments: QuotationAttachment[];
  /**
   * Whether *you* may accept what is on the table. Computed by the server
   * per reader — nobody accepts their own offer — so the client never has to
   * re-derive the rule from `actorRole`.
   */
  canAccept: boolean;
};

/* ---------- Booking creation, pricing and escrow ---------- */

export type BookingSlot = { startAt: string; endAt: string };

export type PricedAddon = { title: string; unitPrice: number; quantity: number };

/**
 * What a configuration costs. **Advisory**: the API reprices on write, so this is for showing
 * the shopper a figure before they commit — never for deciding what they actually pay.
 */
export type BookingQuote = {
  currency: string;
  baseAmount: number;
  addonsAmount: number;
  totalAmount: number;
  dueNow: number;
  durationMinutes: number;
  addons: PricedAddon[];
};

export type BookingDraft = {
  packageId?: string | null;
  addons?: { addonId: string; quantity: number }[];
  startAt?: string | null;
  locationMode?: string | null;
  locationAddress?: string | null;
  locationCity?: string | null;
  customerNote?: string | null;
  hours?: number | null;
  /** When there is no slot to pick. The provider confirms an exact time later. */
  preferredDate?: string | null;
  preferredTimeWindow?: string | null;
  /**
   * One per booking attempt, generated by the client.
   *
   * A disabled button covers the double tap and nothing else — a retried
   * request or a refreshed payment page arrives as two identical creates, and
   * only bookings that collide on a time are caught by the slot constraint.
   */
  idempotencyKey?: string | null;
};

/**
 * What ODOS is holding on a booking, and when it leaves.
 *
 * The customer pays in full at booking and the money sits as provider liability until one of
 * three things happens: the customer confirms, the grace window elapses after the provider
 * claimed completion, or an admin resolves a dispute. A provider marking work `completed` is a
 * claim, not a release — which is the entire point of the hold.
 */
export type BookingHold = {
  amountHeld: number;
  workCompletedAt: string | null;
  autoReleaseAt: string | null;
  customerConfirmedAt: string | null;
  releasedAt: string | null;
  releaseReason: string | null;
  /** Provider says it's done and the money has not moved yet. */
  awaitingConfirmation: boolean;
};

/* ---------- Availability ---------- */

/**
 * One open window on one weekday. `weekday` follows Python's `date.weekday()`, which the backend
 * compares against directly: **0 is Monday**, 6 is Sunday. Getting this wrong silently shifts a
 * provider's whole week.
 */
export type AvailabilityRule = {
  id?: string;
  weekday: number;
  /** "HH:MM" — the API takes a time, not a datetime. */
  startTime: string;
  endTime: string;
  isActive?: boolean;
};

/** A one-off override: a closed day, or different hours on a specific date. */
export type AvailabilityException = {
  exceptionDate: string;
  isAvailable: boolean;
  startTime?: string | null;
  endTime?: string | null;
  note?: string | null;
};

export type SavedAvailabilityException = AvailabilityException & {
  id: string;
  /** It covers every service the shop runs, not only this one. */
  everyService: boolean;
};

/** 0-indexed from Monday, matching `AvailabilityRule.weekday`. */
export const WEEKDAY_LABELS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

/**
 * The statuses a provider may set on their own listing.
 *
 * `active` is deliberately absent: it is what an admin sets on approval, and
 * the API refuses it from a provider. Mirrors `set_service_status`.
 */
export type VendorServiceStatus = "draft" | "pending_review" | "paused" | "archived";

/**
 * Whether a vendor's store can list services yet.
 *
 * `servicesEnabled` is what every provider endpoint actually gates on.
 * `verification` is a separate, store-level review that does not block
 * drafting: a provider can never publish a listing themselves either way, so
 * an admin sees every one before the public does.
 */
export type ProviderServicesState = {
  hasStore: boolean;
  servicesEnabled: boolean;
  verification: "unverified" | "pending" | "changes_requested" | "verified";
  /**
   * Whether an application was actually submitted.
   *
   * Not the same question as `verification === "pending"`. Stores switched on
   * before applications existed sit pending with nothing behind them, and
   * those vendors need inviting to apply rather than telling to wait.
   */
  applied: boolean;
  appliedAt: string | null;
  /** The gate, stated by the server. Drafting is always allowed. */
  canSubmitListings: boolean;
  /** Why an application was turned down, so a refusal is actionable. */
  rejectionReason: string | null;
  /**
   * What a reviewer still needs before they can decide.
   *
   * Deliberately separate from `rejectionReason`. A refusal says the
   * application failed; this says it is still open and names what is missing.
   * One field holding both would make "send a clearer certificate" arrive as
   * "no".
   */
  changesRequested: string | null;
  /** When a reviewer last decided anything. */
  reviewedAt: string | null;
  /**
   * The answers already on file.
   *
   * Carried so a vendor asked for one more thing corrects an answer rather
   * than retyping all of them — which is what the application form did,
   * despite claiming otherwise, until these were sent.
   */
  headline: string | null;
  bio: string | null;
  yearsExperience: number | null;
  categoryIds: string[];
  serviceAreas: string[];
  locationModes: string[];
  credentials: string[];
  portfolioUrls: string[];
};

/** What a vendor answers to be listed as a service provider. */
export type ProviderApplicationInput = {
  headline: string;
  bio: string | null;
  yearsExperience: number | null;
  categoryIds: string[];
  serviceAreas: string[];
  locationModes: string[];
  credentials: string[];
  portfolioUrls: string[];
};
