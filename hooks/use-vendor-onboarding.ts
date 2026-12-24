"use client";

import { useCallback, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { availabilityService } from "@/services/services.service";
import { getItem, setItem } from "@/libs/local-storeage";
import { serviceQueues } from "@/libs/vendor-overview";
import { buildOnboarding, onboardingDismissKey, type OnboardingState } from "@/libs/vendor-onboarding";
import { useVendorDashboard, useVendorStore } from "./use-vendor";
import { useVendorStoreProfile } from "./use-vendor-store";
import { useVendorWallet } from "./use-vendor-ops";
import { useMyServices, useProviderBookings } from "./use-services";

/** Listings whose schedule we read. A new provider rarely has more; past this the answer is already known. */
const AVAILABILITY_SAMPLE = 5;

/**
 * The dashboard's setup checklist, from the same queries the rest of the
 * Seller Center already makes (so it mostly reads from cache), plus the weekly
 * schedule of the first few listings for service providers.
 *
 * Dismissal is remembered per store in localStorage: hiding it in one shop
 * does not hide it in another one the same person runs.
 */
export function useVendorOnboarding(): OnboardingState & {
  dismissed: boolean;
  dismiss: () => void;
  storeKey: string | null;
} {
  const store = useVendorStore();
  const profile = useVendorStoreProfile();
  const dashboard = useVendorDashboard();
  const wallet = useVendorWallet();

  const offerings = store.data?.offerings?.length ? store.data.offerings : ["products"];
  const sellsProducts = offerings.includes("products");
  const offersServices = offerings.includes("services");

  const services = useMyServices(offersServices && !store.isPending);
  const bookings = useProviderBookings(offersServices && !store.isPending);

  const sample = (services.data ?? []).slice(0, AVAILABILITY_SAMPLE);
  // Same key as `useServiceAvailability`, so the availability editor and this
  // read and invalidate one cache entry.
  const schedules = useQueries({
    queries: sample.map((service) => ({
      queryKey: ["services", "availability", service.id] as const,
      queryFn: () => availabilityService.rules(service.id),
      retry: false,
      staleTime: 5 * 60 * 1000,
    })),
  });
  const schedulesSettled = schedules.every((query) => !query.isPending);
  const availabilitySet = schedules.some((query) => (query.data ?? []).some((rule) => rule.isActive !== false))
    ? true
    : schedulesSettled
      ? false
      : undefined;

  const completedBookings = bookings.data ? serviceQueues(bookings.data).completed : offersServices ? undefined : 0;
  const completedOrders = dashboard.data ? dashboard.data.completedOrders : undefined;
  const fulfilledCount =
    completedOrders === undefined || completedBookings === undefined ? undefined : completedOrders + completedBookings;

  // A failed request is "unknown", not "not done": the checklist stays hidden
  // rather than nagging about a step the vendor may well have finished.
  const failed = store.isError || profile.isError || dashboard.isError || wallet.isError || services.isError;

  const state = buildOnboarding({
    sellsProducts,
    offersServices,
    hasLogo: Boolean(store.data?.logoUrl),
    hasBanner: Boolean(store.data?.bannerUrl),
    description: profile.data?.description ?? store.data?.description,
    productCount: dashboard.data?.totalProducts,
    serviceCount: offersServices ? services.data?.length : 0,
    payoutSet: wallet.data ? Boolean(wallet.data.payoutMethodType || wallet.data.payoutAccountNumberMasked) : undefined,
    businessHours: profile.data ? profile.data.businessHours : undefined,
    availabilitySet,
    fulfilledCount,
  });

  const storeKey = store.data?.slug ?? null;
  const [dismissedNow, setDismissedNow] = useState<string | null>(null);
  const dismissed =
    storeKey !== null && (dismissedNow === storeKey || getItem<boolean>(onboardingDismissKey(storeKey)) === true);

  const dismiss = useCallback(() => {
    if (!storeKey) return;
    setItem(onboardingDismissKey(storeKey), true);
    setDismissedNow(storeKey);
  }, [storeKey]);

  return { ...state, ready: state.ready && !store.isPending && !failed, dismissed, dismiss, storeKey };
}
