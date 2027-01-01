"use client";

import { useQuery } from "@tanstack/react-query";
import { Truck } from "lucide-react";
import { useShopperLocation } from "@/hooks/use-shopper-location";
import { formatMoneyCompact } from "@/libs/format";
import { deliveryQueries } from "@/services/queries";

/** The least delivery costs to the shopper's saved address. Says nothing until that is known. */
export function DeliveryFrom({ storeId }: { storeId: string }) {
  const { point, source } = useShopperLocation();
  const { data: amount } = useQuery(deliveryQueries.priceFrom(storeId, source === "address" ? point : null));
  if (amount == null) return null;
  return (
    <p className="mt-3 flex items-center gap-2 text-sm">
      <Truck className="size-4 shrink-0 text-muted" aria-hidden />
      {amount === 0 ? "Free delivery to you" : `Delivery from ${formatMoneyCompact(amount)} to you`}
    </p>
  );
}
