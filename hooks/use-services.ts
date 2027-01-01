"use client";

import { useCallback, useMemo } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  availabilityService,
  bookingFlowService,
  bookingsService,
  disputesService,
  quotationThreadService,
  servicesService,
  teamService,
  type ServiceListParams,
} from "@/services/services.service";
import { serviceQueries } from "@/services/queries";
import type { ServiceSearchParams } from "@/services/services.service";
import { useSession } from "./use-auth";
import { createIdempotently } from "@/libs/confirm-create";
import type {
  AvailabilityException,
  AvailabilityRule,
  Booking,
  BookingDraft,
  ProviderApplicationInput,
  ServiceAddonInput,
  ServiceInput,
  ServicePackageInput,
  TeamMemberInput,
  VendorServiceStatus,
} from "@/types/services";

const keys = {
  mine: ["services", "mine"] as const,
};

/**
 * The service marketplace is not deployed yet, so every one of these can 404 in production.
 * `retry: false` keeps a missing endpoint from costing three round trips before the UI can say
 * so, and the pages treat an error as "services aren't available here" rather than a crash.
 */
export function useServiceCategories() {
  return useQuery(serviceQueries.categories());
}

export function useServices(params: ServiceListParams = {}) {
  return useQuery(serviceQueries.list(params));
}

/**
 * Services matching a typed query, for the header search panel.
 *
 * Disabled without a query, mirroring `useProductSearch`: the header renders
 * on every page, and fetching the whole services catalogue on each one to
 * populate a panel nobody has opened is exactly the waste the homepage work
 * removed.
 */
export function useServiceSearch(query: string | undefined) {
  const q = query?.trim() ?? "";
  return useQuery({ ...serviceQueries.list({ q }), enabled: q.length > 0 });
}

export function useService(serviceId: string) {
  return useQuery({ ...serviceQueries.detail(serviceId), enabled: Boolean(serviceId) });
}

/**
 * Published reviews for one listing.
 *
 * `limit` grows rather than paging: a review list is read top to bottom, and
 * a visitor who asks for more wants more on the same page, not to lose the
 * ones they have just read. The previous page stays on screen while the
 * larger one loads.
 */
/** A listing's reviews, loaded a page at a time; call `fetchNextPage` to append the next. */
export function useServiceReviews(serviceId: string, pageSize = 6) {
  return useInfiniteQuery({
    ...serviceQueries.reviews(serviceId, pageSize),
    enabled: Boolean(serviceId),
  });
}

/* ---------- Provider side ---------- */

/**
 * Whether this vendor can list services yet.
 *
 * Deliberately separate from `useMyServices`: that one 403s when services are
 * switched off, and a refusal cannot say whether that is the shop's setting
 * or the marketplace being unavailable.
 */
export function useServicesEligibility() {
  return useQuery({
    queryKey: ["services", "eligibility"],
    queryFn: () => servicesService.eligibility(),
    enabled: Boolean(useSession()),
    retry: false,
  });
}

/** Switching services on for this vendor's own store. */
export function useEnableServices() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => servicesService.enable(),
    onSuccess: (state) => {
      queryClient.setQueryData(["services", "eligibility"], state);
      // The list 403'd until a moment ago; refetch now that it will answer.
      queryClient.invalidateQueries({ queryKey: ["services", "mine"] });
      queryClient.invalidateQueries({ queryKey: ["vendor", "store"] });
    },
  });
}

/**
 * Submitting the service-provider application.
 *
 * Writes the returned state straight into the eligibility cache so the page
 * moves to "waiting on ODOS" without a refetch round-trip -- the server has
 * just told us the answer.
 */
export function useApplyAsProvider() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProviderApplicationInput) => servicesService.apply(input),
    onSuccess: (state) => {
      queryClient.setQueryData(["services", "eligibility"], state);
      queryClient.invalidateQueries({ queryKey: ["vendor", "store"] });
    },
  });
}

/**
 * A provider's own listing, in full, for the edit form.
 *
 * The summary the list returns omits description, payment timing and
 * coverage -- so prefilling from it meant the form opened those blank and
 * then saved them blank.
 */
export function useMyService(serviceId: string | null) {
  return useQuery({
    queryKey: ["services", "mine", serviceId ?? ""],
    queryFn: () => servicesService.mineDetail(serviceId as string),
    enabled: Boolean(serviceId),
  });
}

/* --- Negotiating a price ------------------------------------------------ */

export function useQuotationThread(quotationId: string | null) {
  return useQuery({
    queryKey: ["quotations", quotationId ?? ""],
    queryFn: () => quotationThreadService.get(quotationId as string),
    enabled: Boolean(quotationId),
  });
}

/**
 * Countering, from whichever side you are.
 *
 * Invalidates the list as well as the thread: the list shows the live
 * amount, so a counter changes what both screens say.
 */
export function useCounterQuotation(quotationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { amount: number; message?: string | null }) =>
      quotationThreadService.counter(quotationId, input),
    onSuccess: (quotation) => {
      queryClient.setQueryData(["quotations", quotationId], quotation);
      queryClient.invalidateQueries({ queryKey: ["quotations"] });
      queryClient.invalidateQueries({ queryKey: ["vendor", "quotations"] });
    },
  });
}

/**
 * Attaching photographs or documents to a quotation thread.
 *
 * Invalidates the lists as well as the thread, same reasoning as
 * `useCounterQuotation`: a provider's inbox shows these threads too, and a
 * file landing on one changes what both screens have to show.
 */
export function useAddQuotationAttachments(quotationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ files, caption }: { files: File[]; caption?: string | null }) =>
      quotationThreadService.addAttachments(quotationId, files, caption),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["quotations", quotationId] });
      queryClient.invalidateQueries({ queryKey: ["quotations"] });
      queryClient.invalidateQueries({ queryKey: ["vendor", "quotations"] });
    },
  });
}

export function useRemoveQuotationAttachment(quotationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (attachmentId: string) =>
      quotationThreadService.removeAttachment(quotationId, attachmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["quotations", quotationId] });
      queryClient.invalidateQueries({ queryKey: ["quotations"] });
      queryClient.invalidateQueries({ queryKey: ["vendor", "quotations"] });
    },
  });
}

/* --- Photographs of the work -------------------------------------------- */

export function useServiceImages(serviceId: string | null) {
  return useQuery({
    queryKey: ["services", serviceId ?? "", "images"],
    queryFn: () => servicesService.images(serviceId as string),
    enabled: Boolean(serviceId),
  });
}

/**
 * Adding photographs.
 *
 * Invalidates the listing as well: the storefront card shows the first
 * image, so the first upload changes what the listing looks like.
 */
export function useAddServiceImages(serviceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (files: File[]) => servicesService.addImages(serviceId, files),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services", serviceId, "images"] });
      queryClient.invalidateQueries({ queryKey: keys.mine });
    },
  });
}

export function useDeleteServiceImage(serviceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (imageId: string) => servicesService.deleteImage(serviceId, imageId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services", serviceId, "images"] });
      queryClient.invalidateQueries({ queryKey: keys.mine });
    },
  });
}

/* --- The provider's menu ------------------------------------------------ */

const menuKeys = {
  packages: (serviceId: string) => ["services", serviceId, "packages"] as const,
  addons: (serviceId: string) => ["services", serviceId, "addons"] as const,
};

export function useServicePackages(serviceId: string | null) {
  return useQuery({
    queryKey: menuKeys.packages(serviceId ?? ""),
    queryFn: () => servicesService.packages(serviceId as string),
    enabled: Boolean(serviceId),
  });
}

export function useServiceAddons(serviceId: string | null) {
  return useQuery({
    queryKey: menuKeys.addons(serviceId ?? ""),
    queryFn: () => servicesService.addons(serviceId as string),
    enabled: Boolean(serviceId),
  });
}

/**
 * Writing one line of the menu.
 *
 * Every mutation invalidates the listing as well as the menu: the headline
 * "From GH₵80" is derived from the cheapest package, so adding a cheaper one
 * changes what the listing says about itself.
 */
export function useSaveServicePackage(serviceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: ServicePackageInput & { id?: string }) =>
      id
        ? servicesService.updatePackage(serviceId, id, input)
        : servicesService.createPackage(serviceId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: menuKeys.packages(serviceId) });
      queryClient.invalidateQueries({ queryKey: keys.mine });
    },
  });
}

export function useDeleteServicePackage(serviceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (packageId: string) => servicesService.deletePackage(serviceId, packageId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: menuKeys.packages(serviceId) });
      queryClient.invalidateQueries({ queryKey: keys.mine });
    },
  });
}

export function useSaveServiceAddon(serviceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: ServiceAddonInput & { id?: string }) =>
      id
        ? servicesService.updateAddon(serviceId, id, input)
        : servicesService.createAddon(serviceId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: menuKeys.addons(serviceId) }),
  });
}

export function useDeleteServiceAddon(serviceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (addonId: string) => servicesService.deleteAddon(serviceId, addonId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: menuKeys.addons(serviceId) }),
  });
}

/**
 * The provider's own listings.
 *
 * `enabled` is for callers that already know this shop does not offer services:
 * `_provider_store` refuses the call, so asking only buys a 403. Pass `false`
 * rather than letting a product-only dashboard fire it.
 */
export function useMyServices(enabled = true) {
  // Never behind the short-circuit: a hook has to run on every render.
  const signedIn = Boolean(useSession());
  return useQuery({
    queryKey: keys.mine,
    queryFn: () => servicesService.mine(),
    enabled: enabled && signedIn,
    retry: false,
  });
}

function useServiceInvalidation() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: keys.mine });
    // A published listing changes what shoppers can find.
    queryClient.invalidateQueries({ queryKey: ["services", "list"] });
  };
}

export function useCreateService() {
  const invalidate = useServiceInvalidation();
  return useMutation({
    // UX-015: same key on every retry, so a lost response never makes a second listing.
    mutationFn: ({ idempotencyKey, ...input }: ServiceInput & { idempotencyKey: string }) =>
      createIdempotently((key) => servicesService.create(input, key), idempotencyKey),
    onSuccess: invalidate,
  });
}

export function useUpdateService() {
  const invalidate = useServiceInvalidation();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string } & Partial<ServiceInput>) => servicesService.update(id, input),
    onSuccess: invalidate,
  });
}

export function useSetServiceStatus() {
  const invalidate = useServiceInvalidation();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: VendorServiceStatus }) =>
      servicesService.setStatus(id, status),
    onSuccess: invalidate,
  });
}

/* ---------- The provider's team ---------- */

const teamKeys = {
  mine: ["services", "team", "mine"] as const,
  public: (storeId: string) => ["services", "team", "public", storeId] as const,
};

/**
 * The team a provider shows on their profile.
 *
 * Public, so no session is needed. Most providers have no team, and an empty
 * list is the normal answer rather than an error.
 */
export function usePublicTeam(storeId: string | undefined) {
  return useQuery({
    queryKey: teamKeys.public(storeId ?? ""),
    queryFn: () => teamService.publicTeam(storeId!),
    enabled: Boolean(storeId),
    retry: false,
  });
}

/** See `useMyServices` on why a product-only shop should pass `false`. */
export function useProviderTeam(enabled = true) {
  // Never behind the short-circuit: a hook has to run on every render.
  const signedIn = Boolean(useSession());
  return useQuery({
    queryKey: teamKeys.mine,
    queryFn: () => teamService.list(),
    enabled: enabled && signedIn,
    retry: false,
  });
}

function useTeamInvalidation() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: teamKeys.mine });
    // An assignment changes what the bookings list shows.
    queryClient.invalidateQueries({ queryKey: bookingKeys.provider });
  };
}

export function useCreateTeamMember() {
  const invalidate = useTeamInvalidation();
  return useMutation({ mutationFn: (input: TeamMemberInput) => teamService.create(input), onSuccess: invalidate });
}

export function useUpdateTeamMember() {
  const invalidate = useTeamInvalidation();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string } & TeamMemberInput) => teamService.update(id, input),
    onSuccess: invalidate,
  });
}

export function useRemoveTeamMember() {
  const invalidate = useTeamInvalidation();
  return useMutation({ mutationFn: (id: string) => teamService.remove(id), onSuccess: invalidate });
}

export function useAssignBookingMember() {
  const invalidate = useTeamInvalidation();
  return useMutation({
    mutationFn: ({ bookingId, memberId }: { bookingId: string; memberId: string | null }) =>
      teamService.assign(bookingId, memberId),
    onSuccess: invalidate,
  });
}

/* ---------- Bookings and quotations ---------- */

const bookingKeys = {
  provider: ["services", "bookings", "provider"] as const,
  mine: ["services", "bookings", "mine"] as const,
  providerQuotes: ["services", "quotations", "provider"] as const,
  myQuotes: ["services", "quotations", "mine"] as const,
};

/** See `useMyServices` on why a caller may want to switch this off. */
export function useProviderBookings(enabled = true) {
  // Never behind the short-circuit: a hook has to run on every render.
  const signedIn = Boolean(useSession());
  return useQuery({
    queryKey: bookingKeys.provider,
    queryFn: () => bookingsService.forProvider(),
    enabled: enabled && signedIn,
    retry: false,
  });
}

export function useMyBookings() {
  return useQuery({
    queryKey: bookingKeys.mine,
    queryFn: () => bookingsService.mine(),
    enabled: Boolean(useSession()),
    retry: false,
  });
}

/**
 * The quotes this customer has asked for.
 *
 * Previously unreachable: `bookingsService.myQuotations` and a query key both
 * existed, but nothing on the web ever called them, so a customer who
 * requested a quote on the app could not see the answer on the website.
 */
export function useMyQuotations() {
  const session = useSession();
  return useQuery({
    queryKey: bookingKeys.myQuotes,
    queryFn: () => bookingsService.myQuotations(),
    enabled: Boolean(session),
  });
}

/** Describe a job and ask what it would cost. */
export function useRequestQuotation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      serviceId,
      ...input
    }: {
      serviceId: string;
      brief: string;
      preferredDate?: string | null;
      locationMode?: string | null;
      locationCity?: string | null;
      budgetAmount?: number | null;
      packageId?: string | null;
    }) => bookingsService.requestQuotation(serviceId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bookingKeys.myQuotes }),
  });
}

/**
 * Accepting turns the quote into a booking, so the bookings list is
 * invalidated too — the new booking is the thing the customer will look for
 * next, and it would otherwise not appear until something else refetched.
 */
export function useAcceptQuotation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      quotationId,
      ...input
    }: {
      quotationId: string;
      startAt?: string | null;
      locationAddress?: string | null;
      customerNote?: string | null;
    }) => bookingsService.acceptQuotation(quotationId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: bookingKeys.myQuotes });
      queryClient.invalidateQueries({ queryKey: ["services", "bookings"] });
    },
  });
}

export function useDeclineQuotation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (quotationId: string) => bookingsService.declineQuotation(quotationId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bookingKeys.myQuotes }),
  });
}

/** See `useMyServices` on why a caller may want to switch this off. */
export function useProviderQuotations(enabled = true) {
  // Never behind the short-circuit: a hook has to run on every render.
  const signedIn = Boolean(useSession());
  return useQuery({
    queryKey: bookingKeys.providerQuotes,
    queryFn: () => bookingsService.quotationsForProvider(),
    enabled: enabled && signedIn,
    retry: false,
  });
}

/**
 * Leaving the one review a completed booking allows.
 *
 * Invalidates the bookings list so the prompt disappears, and the service
 * itself because the API recomputes its rating and review count from the
 * reviews table on every write.
 */
export function useLeaveReview(serviceId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, rating, comment }: { id: string; rating: number; comment?: string | null }) =>
      bookingFlowService.leaveReview(id, { rating, comment }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services", "bookings"] });
      if (serviceId) queryClient.invalidateQueries({ queryKey: ["services", "detail", serviceId] });
      queryClient.invalidateQueries({ queryKey: ["services", "list"] });
    },
  });
}

/** Moving a booking changes both queues and the provider's earnings, so both are invalidated. */
export function useTransitionBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, note }: { id: string; status: string; note?: string | null }) =>
      bookingsService.transition(id, status, note),
    onSuccess: (updated) => {
      // Write the row the server just returned, so the list changes on the
      // click rather than when a refetch lands. Accepting a booking used to
      // leave the vendor looking at the old status until they reloaded.
      const patch = (rows: Booking[] | undefined) =>
        rows?.map((row) => (row.id === updated.id ? updated : row));
      queryClient.setQueryData<Booking[]>(bookingKeys.provider, patch);
      queryClient.setQueryData<Booking[]>(bookingKeys.mine, patch);
      queryClient.setQueryData(["services", "booking", updated.id], updated);

      // Then confirm against the server, and move anything derived from it.
      queryClient.invalidateQueries({ queryKey: ["services", "bookings"] });
      queryClient.invalidateQueries({ queryKey: ["services", "booking", updated.id] });
      queryClient.invalidateQueries({ queryKey: ["vendor", "wallet"] });
    },
  });
}

export function useSendQuote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; amount: number; message?: string | null; durationMinutes?: number | null }) =>
      bookingsService.sendQuote(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["services", "quotations"] }),
  });
}

/* ---------- Booking flow and escrow ---------- */

export function useServiceSlots(serviceId: string, day: string | null, draft: BookingDraft = {}) {
  return useQuery({
    queryKey: ["services", "slots", serviceId, day, draft.packageId ?? null, draft.hours ?? null] as const,
    queryFn: () => bookingFlowService.slots(serviceId, day!, draft),
    enabled: Boolean(serviceId && day),
    retry: false,
  });
}

/**
 * Live estimate for the configuration on screen. Advisory by design — the API reprices when the
 * booking is written, so this must never be presented as the amount charged.
 */
export function useBookingQuote(serviceId: string, draft: BookingDraft, enabled = true) {
  return useQuery({
    queryKey: ["services", "quote", serviceId, draft] as const,
    queryFn: () => bookingFlowService.quote(serviceId, draft),
    enabled: enabled && Boolean(serviceId),
    retry: false,
  });
}

export function useCreateBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ serviceId, draft }: { serviceId: string; draft: BookingDraft }) =>
      bookingFlowService.create(serviceId, draft),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["services", "bookings"] }),
  });
}

export function useBookingCheckout() {
  return useMutation({ mutationFn: (bookingId: string) => bookingFlowService.checkout(bookingId) });
}

export function useVerifyBookingPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reference: string) => bookingFlowService.verifyPayment(reference),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["services", "bookings"] }),
  });
}

/**
 * Resolve a payment reference to its booking, if it is one.
 *
 * Used where a service booking reference has landed on a screen built for
 * orders: the order lookup fails, and this says which booking it was so the
 * shopper can be sent there instead of being told the session was not found.
 *
 * `retry: false` because "not a booking payment" is a normal answer here.
 */
export function useBookingPaymentByReference(reference: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["services", "booking-payment", reference] as const,
    queryFn: () => bookingFlowService.verifyPayment(reference!),
    enabled: enabled && Boolean(reference),
    retry: false,
    staleTime: 30_000,
  });
}

/** The customer releasing escrow. Invalidates the hold as well as the booking lists. */
export function useConfirmWork() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => bookingFlowService.confirmWork(bookingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services", "bookings"] });
      queryClient.invalidateQueries({ queryKey: ["services", "hold"] });
    },
  });
}

/** One booking. Used by the detail page the booking flow now lands on. */
export function useBooking(bookingId: string | undefined) {
  return useQuery({
    queryKey: ["services", "booking", bookingId] as const,
    queryFn: () => bookingFlowService.get(bookingId!),
    enabled: Boolean(bookingId),
  });
}

export function useBookingHold(bookingId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["services", "hold", bookingId] as const,
    queryFn: () => bookingFlowService.hold(bookingId!),
    enabled: enabled && Boolean(bookingId),
    retry: false,
  });
}

/* ---------- Disputes ---------- */

/**
 * The dispute on a booking, if there is one.
 *
 * `retry: false` because a 404 is the normal answer for most bookings — the
 * overwhelming majority are never disputed, and retrying that is three
 * pointless requests per row.
 *
 * Only enabled for statuses that can carry one, so a list of old bookings
 * does not fire a request each.
 */
export function useBookingDispute(bookingId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["services", "dispute", bookingId] as const,
    queryFn: () => disputesService.get(bookingId!),
    enabled: enabled && Boolean(bookingId),
    retry: false,
  });
}

/**
 * Raising a dispute.
 *
 * Invalidates the bookings list and the hold as well as the case: the booking
 * moves to `disputed` and the escrow stops counting down, and both of those
 * are rendered elsewhere on the same screen.
 */
export function useRaiseDispute(bookingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      reasonCode: string;
      description: string;
      desiredOutcome?: string | null;
    }) => disputesService.raise(bookingId, input),
    onSuccess: (dispute) => {
      queryClient.setQueryData(["services", "dispute", bookingId], dispute);
      queryClient.invalidateQueries({ queryKey: ["services", "bookings"] });
      queryClient.invalidateQueries({ queryKey: ["services", "hold", bookingId] });
      queryClient.invalidateQueries({ queryKey: ["vendor", "bookings"] });
    },
  });
}

export function useRespondToDispute(bookingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (statement: string) => disputesService.respond(bookingId, statement),
    onSuccess: (dispute) =>
      queryClient.setQueryData(["services", "dispute", bookingId], dispute),
  });
}

export function useAddDisputeEvidence(bookingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ files, caption }: { files: File[]; caption?: string | null }) =>
      disputesService.addEvidence(bookingId, files, caption),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["services", "dispute", bookingId] }),
  });
}

export function useWithdrawDispute(bookingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => disputesService.withdraw(bookingId),
    onSuccess: (dispute) => {
      queryClient.setQueryData(["services", "dispute", bookingId], dispute);
      queryClient.invalidateQueries({ queryKey: ["services", "bookings"] });
    },
  });
}

/* ---------- Availability ---------- */

export function useServiceAvailability(serviceId: string | undefined) {
  return useQuery({
    queryKey: ["services", "availability", serviceId] as const,
    queryFn: () => availabilityService.rules(serviceId!),
    enabled: Boolean(serviceId),
    retry: false,
  });
}

export function useSaveAvailability() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ serviceId, rules }: { serviceId: string; rules: AvailabilityRule[] }) =>
      availabilityService.replaceRules(serviceId, rules),
    onSuccess: (_data, { serviceId }) => {
      queryClient.invalidateQueries({ queryKey: ["services", "availability", serviceId] });
      // Changing the pattern changes which slots shoppers are offered.
      queryClient.invalidateQueries({ queryKey: ["services", "slots"] });
    },
  });
}

export function useAddAvailabilityException() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ serviceId, exception }: { serviceId: string; exception: AvailabilityException }) =>
      availabilityService.addException(serviceId, exception),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services", "exceptions"] });
      queryClient.invalidateQueries({ queryKey: ["services", "slots"] });
    },
  });
}

export function useAvailabilityExceptions(serviceId: string) {
  return useQuery({
    queryKey: ["services", "exceptions", serviceId] as const,
    queryFn: () => availabilityService.exceptions(serviceId),
  });
}

export function useRemoveAvailabilityException() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => availabilityService.removeException(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services", "exceptions"] });
      queryClient.invalidateQueries({ queryKey: ["services", "slots"] });
    },
  });
}


/**
 * Discovery results for a set of filters, with the total behind them.
 *
 * Distinct from `useServiceSearch`, which backs the header's type-ahead panel
 * and fetches a bare array. This is what the browse grid reads: it carries
 * the total, so the page can report how many matched rather than how many
 * fitted on a page.
 */
export function useServiceBrowse(params: Omit<ServiceSearchParams, "limit" | "offset"> = {}) {
  const query = useInfiniteQuery(serviceQueries.browse(params));
  // Offsets shift if a listing is published between two page loads; never show one twice.
  const items = useMemo(() => {
    const seen = new Set<string>();
    return (query.data?.pages ?? []).flatMap((page) => page.items).filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [query.data]);
  const { fetchNextPage } = query;
  const loadMore = useCallback(() => {
    void fetchNextPage();
  }, [fetchNextPage]);
  return {
    items,
    total: query.data?.pages[0]?.total ?? items.length,
    isPending: query.isPending,
    isError: query.isError && !query.data,
    error: query.error,
    refetch: query.refetch,
    isPlaceholderData: query.isPlaceholderData,
    hasMore: Boolean(query.hasNextPage),
    isLoadingMore: query.isFetchingNextPage,
    isLoadMoreError: query.isFetchNextPageError,
    loadMore,
  };
}
