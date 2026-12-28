"use client";

import { createConfirmingOnTimeout } from "@/libs/confirm-create";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { vendorService, type VendorApplicationInput } from "@/services/vendor.service";
import { queryKeys, vendorQueries } from "@/services/queries";
import { useSession } from "./use-auth";

/** The shopper's vendor application, if they have filed one. */
export function useMyVendorApplication() {
  const session = useSession();
  return useQuery({ ...vendorQueries.myApplication(), enabled: Boolean(session) });
}

/**
 * The categories the application form may offer.
 *
 * Signed in rather than public: which categories an admin has switched off is
 * operational detail a shopper has no reason to see.
 */
export function useBusinessCategories() {
  const session = useSession();
  return useQuery({ ...vendorQueries.applicationCategories(), enabled: Boolean(session) });
}

export function useApplyAsVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    // UX-015: a timed-out submit is usually stored; if the API now has an
    // application for this account, the submit worked.
    mutationFn: (input: VendorApplicationInput) =>
      createConfirmingOnTimeout(
        () => vendorService.apply(input),
        () => vendorService.myApplication(),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.myVendorApplication }),
  });
}
