"use client";

import { useState } from "react";
import { PackageCheck, Truck } from "lucide-react";
import { toast } from "sonner";
import { HandoverCode } from "@/components/delivery/handover-code";
import { LiveDelivery } from "@/components/delivery/live-delivery";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Panel, PanelHeader } from "@/components/vendor/vendor-ui";
import { useVendorOrderTracking } from "@/hooks/use-delivery-tracking";
import { useConfirmPackageReturn } from "@/hooks/use-vendor";
import { attemptsLeftNote, deliveryIsActive } from "@/libs/delivery-status";
import { formatDateTime } from "@/libs/format";
import { riderIsReturning } from "@/libs/live-tracking";
import { deliveryStepLabel, riderIsComingToShop, vehicleLabel } from "@/libs/vendor-delivery";
import type { VendorOrder, VendorOrderDelivery } from "@/types/vendor";
import { ChangeRiderDialog } from "./choose-rider";

/** A delivery with no rider to follow: still being offered, or finished. */
export function VendorDeliveryPanel({ order, delivery }: { order: VendorOrder; delivery: VendorOrderDelivery }) {
  return (
    <Panel>
      <PanelHeader title={delivery.fleet === "vendor" ? "Your rider" : "ODOS rider"} />
      <div className="space-y-3 px-4 py-4 text-sm sm:px-5">
        <p className="rounded-lg bg-surface-muted px-3 py-2 font-medium" role="status" aria-live="polite" aria-atomic="true">
          {deliveryStepLabel(delivery.status)}
        </p>
        {delivery.riderName ? (
          <div className="flex min-w-0 items-center gap-2">
            <Truck className="size-4 shrink-0 text-muted" aria-hidden />
            <span className="min-w-0 break-words">
              <span className="font-medium">{delivery.riderName}</span>
              {delivery.vehicleType && <span className="text-muted">, {vehicleLabel(delivery.vehicleType).toLowerCase()}</span>}
            </span>
          </div>
        ) : (
          deliveryIsActive(delivery.status) && (
            <p className="text-muted">No rider has taken it yet. We&apos;ll show who&apos;s coming as soon as one does.</p>
          )
        )}
        {(delivery.pickedUpAt || delivery.deliveredAt) && (
          <dl className="grid grid-cols-1 gap-1 text-[13px] text-muted">
            {delivery.pickedUpAt && (
              <div className="flex justify-between gap-3">
                <dt>Picked up</dt>
                <dd>{formatDateTime(delivery.pickedUpAt)}</dd>
              </div>
            )}
            {delivery.deliveredAt && (
              <div className="flex justify-between gap-3">
                <dt>Delivered</dt>
                <dd>{formatDateTime(delivery.deliveredAt)}</dd>
              </div>
            )}
          </dl>
        )}
        {delivery.status === "delivery_failed" && <ConfirmReturn order={order} />}
      </div>
    </Panel>
  );
}

/** The rider carrying this package, live: coming to the shop, taking it to the customer, or bringing it back. */
export function VendorLiveDelivery({ order, delivery }: { order: VendorOrder; delivery: VendorOrderDelivery }) {
  const tracking = useVendorOrderTracking(order.id, delivery.status, true);
  const attemptsNote = attemptsLeftNote(delivery.pickupAttemptsLeft);
  const [changing, setChanging] = useState(false);
  const returning = riderIsReturning(tracking.track?.status ?? delivery.status);

  return (
    <Panel className="overflow-hidden">
      <PanelHeader title={delivery.fleet === "vendor" ? "Your rider" : "ODOS rider"} />
      <LiveDelivery
        audience="seller"
        status={delivery.status}
        tracking={tracking}
        rider={{ name: delivery.riderName, phone: delivery.riderPhone, vehicleType: delivery.vehicleType }}
        storeName=""
        code={
          delivery.pickupCode && (
            <>
              <HandoverCode
                label="Pickup code"
                code={delivery.pickupCode}
                instruction="Give this code to the rider when you hand over the package."
              />
              {attemptsNote && (
                <p className="rounded-lg bg-warning-soft px-3 py-2 text-[13px] text-foreground" role="status">
                  {attemptsNote}
                </p>
              )}
            </>
          )
        }
      >
        {returning && <ConfirmReturn order={order} />}
        {!order.odosCollects && riderIsComingToShop(tracking.track?.status ?? delivery.status) && (
          <Button type="button" variant="outline" size="lg" className="w-full sm:w-auto" onClick={() => setChanging(true)}>
            Ask for another rider
          </Button>
        )}
      </LiveDelivery>
      <ChangeRiderDialog order={order} open={changing} onClose={() => setChanging(false)} />
    </Panel>
  );
}

/** The return ends when the shop says it has the package, never on the rider's word. */
function ConfirmReturn({ order }: { order: VendorOrder }) {
  const confirmReturn = useConfirmPackageReturn();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button type="button" size="lg" className="w-full sm:w-auto" disabled={confirmReturn.isPending} onClick={() => setConfirming(true)}>
        <PackageCheck className="size-4" aria-hidden />
        Confirm the package is back
      </Button>
      <ConfirmDialog
        open={confirming}
        onCancel={() => setConfirming(false)}
        title="Do you have the package?"
        description={`Only confirm once order ${order.number} is in your hands. This ends the rider's delivery.`}
        confirmLabel="Yes, it's back"
        pending={confirmReturn.isPending}
        onConfirm={() =>
          confirmReturn.mutate(order.id, {
            onSuccess: () => toast.success(`Order ${order.number} is back in your shop`),
            onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't confirm the return."),
            onSettled: () => setConfirming(false),
          })
        }
      />
    </>
  );
}
