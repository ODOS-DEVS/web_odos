"use client";

import { useQuery } from "@tanstack/react-query";
import { toOrderItems } from "@/libs/checkout";
import { ApiError } from "@/services/http";
import { vouchersService, type PromotionItemInput, type VoucherPreview } from "@/services/vouchers.service";
import type { CartLine } from "@/types/cart";

/** A voucher with the items it was priced for. */
export type AppliedVoucher = VoucherPreview & { items: PromotionItemInput[] };

/**
 * What an applied voucher is worth now. Its discount depends on the items and, when it takes money
 * off delivery, on how the order travels, so a change to either prices it again.
 */
export function useRepricedVoucher(applied: AppliedVoucher | null, shipping: number | null, lines: CartLine[]) {
  const items = toOrderItems(lines);
  const outdated = 
    applied !== null &&
    shipping !== null &&
    (applied.shipping_amount !== shipping || JSON.stringify(applied.items) !== JSON.stringify(items));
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
