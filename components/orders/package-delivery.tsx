"use client";

import type { ReactNode } from "react";
import { HandoverCode } from "@/components/delivery/handover-code";
import { LiveDelivery } from "@/components/delivery/live-delivery";
import { useOrderTracking } from "@/hooks/use-delivery-tracking";
import { deliveryStep } from "@/libs/delivery-status";
import { riderCanBeFollowed, riderIsReturning } from "@/libs/live-tracking";
import type { OrderDelivery } from "@/types/order";

/**
 * The rider bringing one package, live: the map, when they arrive, a way to call them, and the
 * code the shopper gives them at the door.
 */
export function LivePackageDelivery({
  orderId,
  packageId,
  delivery,
  storeName,
  code = delivery.dropoffCode,
  together = false,
  addPin,
}: {
  orderId: string;
  packageId: string;
  delivery: OrderDelivery;
  storeName: string;
  code?: string | null;
  /** Several shops' packages arrive with this rider, on the one code. */
  together?: boolean;
  addPin?: ReactNode;
}) {
  const tracking = useOrderTracking(orderId, packageId, delivery.status, riderCanBeFollowed(delivery.status, "shopper"));

  return (
    <LiveDelivery
      audience="shopper"
      status={delivery.status}
      etaMinutes={delivery.etaMinutes}
      tracking={tracking}
      rider={{ name: delivery.riderFirstName, phone: delivery.riderPhone, vehicleType: delivery.vehicleType }}
      storeName={storeName}
      addPin={addPin}
      code={
        // Tracking hears of the handover first; the code is spent from then on.
        tracking.track?.status !== "delivered" &&
        code && (
          <HandoverCode
            label="Your code"
            code={code}
            instruction={
              together
                ? "Say it to the rider once you have everything. Don't share it before then."
                : "Say it to the rider once you have your order. Don't share it before then."
            }
          />
        )
      }
    />
  );
}

/** A delivery with no rider to follow: still being offered, finished, or on its way back to the shop. */
export function PackageDelivery({ delivery }: { delivery: OrderDelivery }) {
  const finding = delivery.status === "pending_assignment" || delivery.status === "offered";
  return (
    <div className="min-w-0 rounded-lg bg-surface-muted p-3.5 sm:p-4">
      <p className="text-[13px] text-muted">Delivery by an ODOS rider</p>
      <p className="mt-0.5 text-[15px] font-semibold break-words" role="status" aria-live="polite" aria-atomic="true">
        {deliveryStep(delivery.status, "shopper", delivery.stepLabel)}
      </p>
      {finding && (
        <p className="mt-1 text-sm text-muted">We&apos;ll show who&apos;s bringing it as soon as a rider takes it.</p>
      )}
      {delivery.status === "returned" && (
        <p className="mt-1 text-sm">The shop can send it again, or you can cancel the order for a refund.</p>
      )}
      {riderIsReturning(delivery.status) && (
        <p className="mt-1 text-sm">Once it&apos;s back at the shop, the shop can send it again, or you can cancel the order for a refund.</p>
      )}
    </div>
  );
}
