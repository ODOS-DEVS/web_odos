import { Phone, Truck } from "lucide-react";
import { HandoverCode } from "@/components/delivery/handover-code";
import { cn } from "@/libs/cn";
import { deliveryIsActive, deliveryStep, etaLabel, riderIsComingToShopper } from "@/libs/delivery-status";
import { vehicleLabel } from "@/libs/vendor-delivery";
import type { OrderDelivery } from "@/types/order";

/**
 * The rider bringing one package: where they are, who they are, a way to call them while they're
 * on the way, and the code the shopper gives them at the door.
 *
 * The step line is a polite live region, so a screen reader hears "Your rider has arrived" when
 * the page's 20-second refresh brings it in, without the shopper having to look.
 */
export function PackageDelivery({ delivery, storeName }: { delivery: OrderDelivery; storeName: string }) {
  const step = deliveryStep(delivery.status, "shopper", delivery.stepLabel);
  const active = deliveryIsActive(delivery.status);
  const coming = riderIsComingToShopper(delivery.status);
  const eta = coming ? etaLabel(delivery.etaMinutes) : null;
  const rider = delivery.riderFirstName;
  const vehicle = delivery.vehicleType ? vehicleLabel(delivery.vehicleType).toLowerCase() : null;

  return (
    <div className="min-w-0 space-y-3 rounded-lg bg-surface-muted p-3.5 sm:p-4">
      <div className="min-w-0">
        <p className="text-[13px] text-muted">Delivery by an ODOS rider</p>
        <p
          className={cn("mt-0.5 text-[15px] font-semibold break-words", coming && "text-accent")}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {step}
        </p>
        {eta && <p className="mt-0.5 text-sm text-muted">{eta}</p>}
        {delivery.status === "customer_unavailable" && (
          <p className="mt-1 text-sm text-foreground">
            If you have your package from {storeName}, confirm it below. If you don&apos;t, report a problem and
            we&apos;ll sort it out.
          </p>
        )}
      </div>

      {rider ? (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="flex min-w-0 items-center gap-2 text-sm">
            <Truck className="size-4 shrink-0 text-muted" aria-hidden />
            <span className="min-w-0 break-words">
              <span className="font-medium">{rider}</span>
              {vehicle && <span className="text-muted">, {vehicle}</span>}
            </span>
          </p>
          {delivery.riderPhone && (
            <a
              href={`tel:${delivery.riderPhone.replace(/[^\d+]/g, "")}`}
              aria-label={`Call ${rider}, your rider`}
              className="press inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:min-h-9"
            >
              <Phone className="size-4 shrink-0" aria-hidden />
              Call {rider}
            </a>
          )}
        </div>
      ) : (
        active && (
          <p className="text-sm text-muted">We&apos;ll show who&apos;s bringing it as soon as a rider takes it.</p>
        )
      )}

      {delivery.dropoffCode && (
        <HandoverCode
          label="Your drop-off code"
          code={delivery.dropoffCode}
          instruction="Give this code to the rider when your order arrives. Don't share it before then."
        />
      )}
    </div>
  );
}
