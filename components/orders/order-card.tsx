import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import type { Order } from "@/types/order";
import { deliveryStep } from "@/libs/delivery-status";
import { formatDate, formatMoney } from "@/libs/format";
import { riderCanBeFollowed } from "@/libs/live-tracking";
import { ButtonLink } from "@/components/ui/button";
import { Media } from "@/components/ui/media";
import { OrderStateBadge } from "./order-state-badge";

export function OrderCard({ order }: { order: Order }) {
  const items = order.packages.flatMap((pkg) => pkg.items);
  const shown = items.slice(0, 4);
  const vendors = order.packages.length;
  const moving = order.packages.find((pkg) => riderCanBeFollowed(pkg.delivery?.status, "shopper"))?.delivery;

  return (
    <article className="group relative rounded-xl border border-line bg-surface p-5 transition-colors duration-150 hover:border-foreground/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">
            <Link href={`/orders/${order.id}`} className="underline-offset-2 group-hover:underline after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-foreground">
              Order {order.number}
            </Link>
          </h2>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted">
            <span>
              Placed <time dateTime={order.placedAt}>{formatDate(order.placedAt)}</time>
            </span>
            {vendors > 0 && (
              <span>
                {vendors} {vendors === 1 ? "vendor" : "vendors"}
              </span>
            )}
          </p>
        </div>
        <OrderStateBadge order={order} />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex -space-x-2.5 sm:-space-x-3">
          {shown.map((item) => (
            <Media key={item.id} src={item.imageUrl} name={item.name} sizes="48px" className="size-10 rounded-full ring-2 ring-surface sm:size-12" />
          ))}
          {items.length > shown.length && (
            <span className="grid size-10 place-items-center rounded-full bg-surface-muted text-xs font-medium ring-2 ring-surface tabular-nums sm:size-12">
              +{items.length - shown.length}
            </span>
          )}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <p className="font-semibold tabular-nums">{formatMoney(order.total)}</p>
          <ChevronRight className="size-4 text-muted group-hover:text-foreground" aria-hidden />
        </div>
      </div>

      {moving && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4">
          <p className="min-w-0 text-sm font-medium break-words">{deliveryStep(moving.status, "shopper", moving.stepLabel)}</p>
          {/* Above the card's own stretched link. */}
          <ButtonLink href={`/orders/${order.id}`} size="sm" className="relative z-10" aria-label={`Track order ${order.number}`}>
            <MapPin className="size-4" aria-hidden />
            Track
          </ButtonLink>
        </div>
      )}
    </article>
  );
}
