import { AlertTriangle, CalendarClock, CheckCircle2, Clock, PackageCheck, Store, Truck, XCircle } from "lucide-react";
import type { FulfilmentStatus } from "@/types/order";
import { statusLabel } from "@/libs/orders";
import { Badge, type BadgeTone } from "@/components/ui/badge";

const TONE: Record<FulfilmentStatus, BadgeTone> = {
  pending: "neutral",
  confirmed: "neutral",
  preparing: "warning",
  ready_to_collect: "accent",
  out_for_delivery: "accent",
  delivered: "success",
  delayed: "danger",
  rescheduled: "warning",
  cancelled: "neutral",
};

const ICON = {
  pending: Clock,
  confirmed: PackageCheck,
  preparing: PackageCheck,
  ready_to_collect: Store,
  out_for_delivery: Truck,
  delivered: CheckCircle2,
  delayed: AlertTriangle,
  rescheduled: CalendarClock,
  cancelled: XCircle,
} as const satisfies Record<FulfilmentStatus, unknown>;

export function StatusBadge({
  status,
  collecting,
  className,
}: {
  status: FulfilmentStatus;
  collecting?: boolean;
  className?: string;
}) {
  const Icon = ICON[status];
  return (
    <Badge tone={TONE[status]} className={className}>
      <Icon className="size-3.5" aria-hidden />
      {statusLabel(status, collecting)}
    </Badge>
  );
}
