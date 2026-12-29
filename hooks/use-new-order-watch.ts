"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys, vendorQueries } from "@/services/queries";
import { useVendorStatus } from "./use-vendor";

const EVERY_MS = 15_000;

/** Keeps the Seller Center current wherever the shop is in it, and says when an order comes in. */
export function useNewOrderWatch() {
  const { isVendor } = useVendorStatus();
  const queryClient = useQueryClient();
  const router = useRouter();
  const summary = useQuery({
    ...vendorQueries.orderSummary(),
    enabled: isVendor,
    refetchInterval: ({ state }) => (state.error ? false : EVERY_MS),
  }).data;
  const seen = useRef<{ counts: string; waiting: number } | null>(null);

  useEffect(() => {
    if (!summary) return;
    const before = seen.current;
    const now = { counts: JSON.stringify(summary.byStatus), waiting: summary.queues.new };
    seen.current = now;
    if (!before || before.counts === now.counts) return;
    queryClient.invalidateQueries({ queryKey: queryKeys.vendorOrders, predicate: ({ queryKey }) => queryKey[2] !== "summary" });
    queryClient.invalidateQueries({ queryKey: queryKeys.vendorDashboard });
    if (now.waiting > before.waiting) {
      toast.info(now.waiting - before.waiting === 1 ? "You have a new order" : `You have ${now.waiting - before.waiting} new orders`, {
        action: { label: "See it", onClick: () => router.push("/seller/orders") },
        duration: 12_000,
      });
    }
  }, [summary, queryClient, router]);
}
