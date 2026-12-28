"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { trackPollInterval } from "@/libs/live-tracking";
import { ApiError } from "@/services/http";
import { ordersService } from "@/services/orders.service";
import { queryKeys } from "@/services/queries";
import { vendorService } from "@/services/vendor.service";
import type { DeliveryTrack } from "@/types/tracking";
import { useSession } from "./use-auth";

export type TrackingState = {
  track: DeliveryTrack | null;
  /** When the last answer arrived, on this device's clock. */
  fetchedAt: number;
};

const errorStatus = (error: Error | null) => (error ? (error instanceof ApiError ? error.status : 0) : null);

/**
 * Settings both sides share. The interval pauses by itself in a hidden tab; the refetch on focus
 * brings the rider up to date as soon as the tab is looked at again.
 */
const live = {
  staleTime: 0,
  refetchOnWindowFocus: "always",
  // One dropped connection shouldn't hold the rider still. A refusal (4xx) is final.
  retry: (failures: number, error: Error) => {
    const status = errorStatus(error) ?? 0;
    return failures < 1 && (status === 0 || status >= 500);
  },
  retryDelay: 1_000,
} as const;

/** The tracking answer is ahead of the order's slower refresh, so a new step refreshes the order. */
function useOrderCatchUp(orderKey: QueryKey, orderStatus: string, trackStatus: string | undefined) {
  const queryClient = useQueryClient();
  const key = JSON.stringify(orderKey);
  useEffect(() => {
    if (!trackStatus || trackStatus === orderStatus) return;
    void queryClient.invalidateQueries({ queryKey: JSON.parse(key) as QueryKey, exact: true });
  }, [queryClient, key, orderStatus, trackStatus]);
}

/** Follows one package of the shopper's order. Packages on the same order share one request. */
export function useOrderTracking(orderId: string, packageId: string, orderStatus: string, enabled: boolean): TrackingState {
  const session = useSession();
  const query = useQuery({
    ...live,
    queryKey: queryKeys.orderTracking(orderId),
    queryFn: ({ signal }) => ordersService.tracking(orderId, signal),
    enabled: enabled && Boolean(session),
    refetchInterval: (q) => trackPollInterval(q.state.data?.map((t) => t.status), errorStatus(q.state.error)),
  });
  const track =
    (enabled && query.data?.find((t) => t.packageId === packageId || (t.packageId === null && query.data.length === 1))) || null;
  useOrderCatchUp(queryKeys.order(orderId), orderStatus, track?.status);
  return { track, fetchedAt: query.dataUpdatedAt };
}

/** Follows the rider carrying this shop's package. */
export function useVendorOrderTracking(orderId: string, orderStatus: string, enabled: boolean): TrackingState {
  const session = useSession();
  const query = useQuery({
    ...live,
    queryKey: queryKeys.vendorOrderTracking(orderId),
    queryFn: ({ signal }) => vendorService.orderTracking(orderId, signal),
    enabled: enabled && Boolean(session),
    refetchInterval: (q) => {
      const { data, error } = q.state;
      return trackPollInterval(data === undefined ? undefined : data ? [data.status] : [], errorStatus(error));
    },
  });
  const track = (enabled && query.data) || null;
  useOrderCatchUp(queryKeys.vendorOrder(orderId), orderStatus, track?.status);
  return { track, fetchedAt: query.dataUpdatedAt };
}
