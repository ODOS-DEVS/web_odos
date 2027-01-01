"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ordersService, type DeliveryProblemReason } from "@/services/orders.service";
import { paymentsService, type CheckoutSessionCreate } from "@/services/payments.service";
import { orderQueries, queryKeys } from "@/services/queries";
import { walletService } from "@/services/wallet.service";
import type { OrderCreate } from "@/types/api";
import type { Order } from "@/types/order";
import { createIdempotently } from "@/libs/confirm-create";
import { orderPollMs } from "@/libs/delivery-status";
import type { MapPin } from "@/libs/map-pin";
import { useSession } from "./use-auth";

/** Orders are private: the queries stay disabled until there is a session. */
export function useOrders() {
  const session = useSession();
  return useQuery({ ...orderQueries.list(), enabled: Boolean(session) });
}

/** Keeps itself current while the order is open; see `orderPollMs`. */
export function useOrder(id: string) {
  const session = useSession();
  return useQuery({
    ...orderQueries.detail(id),
    enabled: Boolean(session),
    refetchInterval: ({ state: { data } }) =>
      data
        ? orderPollMs(
            data.packages.map((pkg) => pkg.delivery?.status),
            data.packages.some((pkg) => pkg.status !== "delivered" && pkg.status !== "cancelled"),
          )
        : false,
  });
}

/**
 * Ask to cancel. The response says whether it completed or is waiting on the
 * seller, so callers must read `cancellationStatus` rather than treating a
 * resolved promise as "cancelled".
 */
export function useCancelOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reasonCode, note }: { id: string; reasonCode: string; note?: string | null }) =>
      ordersService.requestCancellation(id, reasonCode, note),
    onSuccess: (order) => {
      queryClient.setQueryData(queryKeys.order(order.id), order);
      queryClient.invalidateQueries({ queryKey: queryKeys.orders });
    },
  });
}

/**
 * Every delivery action answers with the whole updated order, so each one seeds the detail cache
 * directly and only nudges the list — no refetch needed to see the new state.
 */
function useOrderAction<TInput>(mutationFn: (input: TInput) => Promise<Order>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (order) => {
      queryClient.setQueryData(queryKeys.order(order.id), order);
      queryClient.invalidateQueries({ queryKey: queryKeys.orders });
    },
  });
}

/** Adds the map pin an order went out without, and shows it on the live map at once. */
export function useAddOrderLocation(orderId: string) {
  const queryClient = useQueryClient();
  return useOrderAction(async (pin: MapPin) => {
    const order = await ordersService.addLocation(orderId, pin);
    void queryClient.invalidateQueries({ queryKey: queryKeys.orderTracking(orderId) });
    return order;
  });
}

export function useSetReceiver(orderId: string) {
  return useOrderAction((name: string | null) => ordersService.setReceiver(orderId, name));
}

export function useNewHandoverCode(orderId: string) {
  return useOrderAction((packageId: string) => ordersService.newCode(orderId, packageId));
}

/** Confirms the order — or one vendor's package — arrived. */
export function useConfirmDelivery(orderId: string) {
  return useOrderAction((packageId: string | undefined) => ordersService.confirmDelivery(orderId, packageId));
}

export function useReportDeliveryProblem(orderId: string) {
  return useOrderAction((input: { reason: DeliveryProblemReason; details?: string; packageId?: string }) =>
    ordersService.reportDeliveryProblem(orderId, input),
  );
}

export function useRateDelivery(orderId: string) {
  return useOrderAction((rating: number) => ordersService.rateDelivery(orderId, rating));
}

export function useRescheduleDelivery(orderId: string) {
  return useOrderAction((input: { note?: string; packageId?: string }) => ordersService.reschedule(orderId, input));
}

/** Creates the order and its hosted payment session; the caller redirects to `authorization_url`. */
export function useCheckout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckoutSessionCreate) => paymentsService.checkout(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.orders }),
  });
}

/**
 * Pays out of the ODOS Wallet. This settles on the spot rather than handing off to a provider, so
 * the order exists the moment it returns — and the wallet balance has moved.
 */
export function useWalletCheckout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ order, idempotencyKey }: { order: OrderCreate; idempotencyKey: string }) =>
      createIdempotently((key) => walletService.checkout(order, key), idempotencyKey),
    onSuccess: ({ order }) => {
      queryClient.setQueryData(queryKeys.order(order.id), order);
      queryClient.invalidateQueries({ queryKey: queryKeys.orders });
      queryClient.invalidateQueries({ queryKey: queryKeys.wallet });
    },
  });
}
