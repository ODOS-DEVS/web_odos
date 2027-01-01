"use client";

import { useEffect } from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { catalogQueries } from "@/services/queries";
import { useCart } from "./use-cart";

/** The cart with price and stock read again from the catalogue each time the page opens. */
export function useFreshCart() {
  const cart = useCart();
  const { lines, refresh } = cart;
  const queryClient = useQueryClient();
  const products = useQueries({
    queries: [...new Set(lines.map((l) => l.productId))].map((id) => ({
      ...catalogQueries.product(id),
      refetchOnMount: "always" as const,
    })),
    // Only settled answers: an older cached price must not be taken for a change.
    combine: (results) => results.flatMap((r) => (r.isSuccess && !r.isFetching ? [r.data] : [])),
  });

  useEffect(() => {
    if (products.length > 0) refresh(products);
  }, [products, refresh]);

  return { ...cart, recheck: () => queryClient.invalidateQueries({ queryKey: ["catalog", "product"] }) };
}
