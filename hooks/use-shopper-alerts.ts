"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/hooks/use-auth";
import { shopperAlertsService } from "@/services/shopper-alerts.service";
import type { PriceAlert, PriceAlertStatus, SavedSearch, SavedSearchInput } from "@/types/shopper-alerts";

export const shopperAlertKeys = {
  suggest: (q: string) => ["search", "suggest", q] as const,
  didYouMean: (q: string) => ["search", "did-you-mean", q] as const,
  savedSearches: ["me", "saved-searches"] as const,
  priceAlerts: ["me", "price-alerts"] as const,
  priceAlert: (productId: string) => ["me", "price-alerts", productId] as const,
};

/** Resources matches and a "did you mean" for the header panel. Disabled below two characters. */
export function useSiteSuggestions(query: string | undefined) {
  const q = query?.trim() ?? "";
  return useQuery({
    queryKey: shopperAlertKeys.suggest(q),
    queryFn: ({ signal }) => shopperAlertsService.suggest(q, signal),
    enabled: q.length >= 2,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    // A suggestion panel is a nicety: a failure shows the other groups, never an error.
    retry: false,
  });
}

export function useDidYouMean(query: string | undefined, enabled = true) {
  const q = query?.trim() ?? "";
  return useQuery({
    queryKey: shopperAlertKeys.didYouMean(q),
    queryFn: () => shopperAlertsService.didYouMean(q),
    enabled: enabled && q.length >= 3,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

// ---- Saved searches -------------------------------------------------------

export function useSavedSearches() {
  const session = useSession();
  return useQuery({
    queryKey: shopperAlertKeys.savedSearches,
    queryFn: () => shopperAlertsService.listSavedSearches(),
    enabled: Boolean(session),
  });
}

export function useCreateSavedSearch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SavedSearchInput) => shopperAlertsService.createSavedSearch(input),
    onSuccess: (saved) => {
      queryClient.setQueryData<SavedSearch[]>(shopperAlertKeys.savedSearches, (rows) =>
        rows ? [saved, ...rows.filter((r) => r.id !== saved.id)] : rows,
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: shopperAlertKeys.savedSearches }),
  });
}

/** Rename or switch alerts, applied to the list at once and rolled back on failure. */
export function useUpdateSavedSearch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: { id: string; name?: string; alertsEnabled?: boolean }) =>
      shopperAlertsService.updateSavedSearch(id, patch),
    onMutate: async ({ id, ...patch }) => {
      await queryClient.cancelQueries({ queryKey: shopperAlertKeys.savedSearches });
      const previous = queryClient.getQueryData<SavedSearch[]>(shopperAlertKeys.savedSearches);
      queryClient.setQueryData<SavedSearch[]>(shopperAlertKeys.savedSearches, (rows) =>
        rows?.map((r) =>
          r.id === id
            ? { ...r, ...(patch.name !== undefined && { name: patch.name || null }), ...(patch.alertsEnabled !== undefined && { alertsEnabled: patch.alertsEnabled }) }
            : r,
        ),
      );
      return { previous };
    },
    onError: (_e, _v, context: { previous?: SavedSearch[] } | undefined) => {
      if (context?.previous) queryClient.setQueryData(shopperAlertKeys.savedSearches, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: shopperAlertKeys.savedSearches }),
  });
}

export function useDeleteSavedSearch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => shopperAlertsService.deleteSavedSearch(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: shopperAlertKeys.savedSearches });
      const previous = queryClient.getQueryData<SavedSearch[]>(shopperAlertKeys.savedSearches);
      queryClient.setQueryData<SavedSearch[]>(shopperAlertKeys.savedSearches, (rows) => rows?.filter((r) => r.id !== id));
      return { previous };
    },
    onError: (_e, _v, context: { previous?: SavedSearch[] } | undefined) => {
      if (context?.previous) queryClient.setQueryData(shopperAlertKeys.savedSearches, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: shopperAlertKeys.savedSearches }),
  });
}

// ---- Price alerts ---------------------------------------------------------

export function usePriceAlerts() {
  const session = useSession();
  return useQuery({
    queryKey: shopperAlertKeys.priceAlerts,
    queryFn: () => shopperAlertsService.listPriceAlerts(),
    enabled: Boolean(session),
  });
}

/** Whether this shopper watches one product. Signed out: disabled, reads as "not watching". */
export function usePriceAlertStatus(productId: string | undefined) {
  const session = useSession();
  return useQuery({
    queryKey: shopperAlertKeys.priceAlert(productId ?? ""),
    queryFn: () => shopperAlertsService.priceAlertStatus(productId as string),
    enabled: Boolean(session && productId),
  });
}

/** Turn "tell me if the price drops" on or off, flipping the switch immediately. */
export function useTogglePriceAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ productId, watch }: { productId: string; watch: boolean }) => {
      if (watch) return shopperAlertsService.watchPrice(productId);
      await shopperAlertsService.unwatchPrice(productId);
      return null;
    },
    onMutate: async ({ productId, watch }) => {
      const key = shopperAlertKeys.priceAlert(productId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<PriceAlertStatus>(key);
      queryClient.setQueryData<PriceAlertStatus>(key, {
        productId,
        active: watch,
        priceAtSubscription: watch ? (previous?.priceAtSubscription ?? null) : null,
      });
      if (!watch) {
        queryClient.setQueryData<PriceAlert[]>(shopperAlertKeys.priceAlerts, (rows) =>
          rows?.filter((r) => r.productId !== productId),
        );
      }
      return { previous };
    },
    onSuccess: (alert, { productId }) => {
      if (alert) {
        queryClient.setQueryData<PriceAlertStatus>(shopperAlertKeys.priceAlert(productId), {
          productId,
          active: true,
          priceAtSubscription: alert.priceAtSubscription,
        });
      }
    },
    onError: (_e, { productId }, context: { previous?: PriceAlertStatus } | undefined) => {
      queryClient.setQueryData(shopperAlertKeys.priceAlert(productId), context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: shopperAlertKeys.priceAlerts }),
  });
}
