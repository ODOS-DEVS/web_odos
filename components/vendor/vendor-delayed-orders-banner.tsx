"use client";

import Link from "next/link";
import { AlarmClock } from "lucide-react";
import { cn } from "@/libs/cn";
import { describeWait, delayedOrders } from "@/libs/vendor-delayed-orders";
import { useVendorOrders } from "@/hooks/use-vendor";

/**
 * Orders waiting on this vendor, across every seller page.
 *
 * ODOS already pushes a reminder at 5, 15, 30 and 45 minutes, which reaches a
 * vendor with the app on their phone. One working in a browser only found out
 * by opening the notification bell, so an order could sit unacknowledged for an
 * hour while they were three clicks away in Products.
 *
 * Same thresholds as the backend job on purpose: a banner disagreeing with the
 * push someone just received makes both less believable.
 *
 * Silent when there is nothing waiting. A banner that is always there stops
 * being read.
 */
export function VendorDelayedOrdersBanner() {
  const { data } = useVendorOrders();
  const waiting = delayedOrders(data ?? []);

  if (waiting.length === 0) return null;

  const worst = waiting[0];
  const urgent = worst.urgent;

  return (
    <Link
      href="/seller/orders"
      className={cn(
        "press mb-4 flex items-start gap-3 rounded-xl border p-3.5 text-sm transition-colors",
        urgent
          ? "border-danger/40 bg-danger/10 hover:border-danger"
          : "border-warning/40 bg-warning/10 hover:border-warning",
      )}
    >
      <AlarmClock
        className={cn("mt-0.5 size-4 shrink-0", urgent ? "text-danger" : "text-warning")}
        aria-hidden
      />
      <span className="min-w-0">
        <span className="font-semibold">
          {waiting.length === 1
            ? `Order ${worst.order.number} is waiting`
            : `${waiting.length} orders are waiting`}
        </span>
        <span className="mt-0.5 block text-muted">
          {waiting.length === 1
            ? `Unconfirmed for ${describeWait(worst.waitingMinutes)}. Customers see this as no response yet.`
            : `The longest has been unconfirmed for ${describeWait(worst.waitingMinutes)}. Confirm them to start preparing.`}
        </span>
      </span>
    </Link>
  );
}
