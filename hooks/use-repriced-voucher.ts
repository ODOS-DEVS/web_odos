"use client";

import { useQuery } from "@tanstack/react-query";
import { toOrderItems } from "@/libs/checkout";
import { ApiError } from "@/services/http";
import { vouchersService, type VoucherPreview } from "@/services/vouchers.service";
import type { CartLine } from "@/types/cart";

/**
 * What an applied voucher is worth now. A voucher can take money off delivery, so choosing another
 * way to get the order can change its discount.
 */
export function useRepricedVoucher(applied: VoucherPreview | null, shipping: number | null, lines: CartLine[]) {
  const items = toOrderItems(lines);
  const outdated = applied !== null && shipping !== null && applied.shipping_amount !== shipping;
  const preview = useQuery({
    queryKey: ["vouchers", "preview", applied?.code, shipping, items] as const,
    queryFn: () =>
      vouchersService.preview({ voucher_code: applied!.code, items, shipping_amount: shipping! }),
    enabled: outdated,
    retry: false,
  });
  return {
    current: outdated ? (preview.data ?? null) : applied,
    checking: outdated && preview.isPending,
    error:
      outdated && preview.isError
        ? preview.error instanceof ApiError
          ? preview.error.message
          : "We couldn't check your voucher again, so it isn't counted."
        : null,
  };
}
