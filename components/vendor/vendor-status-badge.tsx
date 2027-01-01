import { CalendarClock, CheckCircle2, ChefHat, Clock, PackageCheck, Truck, XCircle } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { vendorStatusLabel } from "@/libs/vendor-orders";
import type { VendorOrderStatus } from "@/types/vendor";

/** The shopper's `StatusBadge` cannot be reused: it has no `processing`/`ready` distinction. */
const TONE: Record<VendorOrderStatus, BadgeTone> = {
  pending: "warning",
  confirmed: "neutral",
  processing: "neutral",
  ready: "accent",
  out_for_delivery: "accent",
  delivered: "success",
  cancelled: "neutral",
};

const ICON = {
  pending: Clock,
  confirmed: PackageCheck,
  processing: ChefHat,
  ready: PackageCheck,
  out_for_delivery: Truck,
  delivered: CheckCircle2,
  cancelled: XCircle,
} as const satisfies Record<VendorOrderStatus, unknown>;

/** `deliveryStatus` tells a package waiting to go out again apart from one on its way. */
export function VendorStatusBadge({
  status,
  deliveryStatus,
  collecting,
  className,
}: {
  status: VendorOrderStatus;
  deliveryStatus?: string;
  collecting?: boolean;
  className?: string;
}) {
  if (status === "out_for_delivery" && deliveryStatus === "rescheduled") {
    return (
      <Badge tone="warning" className={className}>
        <CalendarClock className="size-3.5" aria-hidden />
        Rescheduled
      </Badge>
    );
  }
  const Icon = ICON[status];
  return (
    <Badge tone={TONE[status]} className={className}>
      <Icon className="size-3.5" aria-hidden />
      {vendorStatusLabel(status, collecting)}
    </Badge>
  );
}
