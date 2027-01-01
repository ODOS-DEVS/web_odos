"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, PackageCheck, Truck } from "lucide-react";
import type { Order, OrderItem, OrderPackage } from "@/types/order";
import type { Store } from "@/types/catalog";
import { useConfirmDelivery } from "@/hooks/use-orders";
import { useMyReviewForItem } from "@/hooks/use-my-reviews";
import { useReturnRequestForItem } from "@/hooks/use-returns";
import { returnStatusCopy } from "@/libs/return-status";
import { productHref } from "@/libs/product-url";
import { formatMoney } from "@/libs/format";
import { isOrderPaid } from "@/libs/order-state";
import { riderCanBeFollowed } from "@/libs/live-tracking";
import { isCollect, packageCode } from "@/libs/order-arrival";
import { packageIsGoingBack, packageTotal, shopperMayConfirm, stepEvidence } from "@/libs/orders";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Media } from "@/components/ui/media";
import { LivePackageDelivery, PackageDelivery } from "./package-delivery";
import { CollectPanel } from "./collect-panel";
import { PackageCode } from "./package-code";
import { StatusBadge } from "./status-badge";
import { StatusTimeline } from "./status-timeline";

const actionLink =
  "press inline-flex min-h-11 items-center rounded-full border border-line px-3.5 text-[13px] font-semibold text-foreground hover:border-accent hover:text-accent sm:min-h-9 sm:px-3 sm:text-xs";

/**
 * Return and review, on the delivered line itself (UX-033) — where shoppers
 * look for them — opening the same forms as Account → Returns / Reviews.
 */
function AfterSaleActions({ item, orderId }: { item: OrderItem; orderId: string }) {
  const request = useReturnRequestForItem(item.id);
  const review = useMyReviewForItem(orderId, item.productId);
  const status = request ? returnStatusCopy(request.status) : null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {status ? (
        <Link href={`/account?tab=returns`} className="inline-flex min-h-11 items-center gap-1.5 text-[13px] text-muted hover:underline sm:min-h-9 sm:text-xs">
          Return <Badge tone={status.tone}>{status.label}</Badge>
        </Link>
      ) : item.returnable ? (
        <Link href={`/account?tab=returns&returnItem=${encodeURIComponent(item.id)}`} className={actionLink}>
          Return or refund
        </Link>
      ) : (
        // The link used to open a full form that the API then refused (STG-14).
        <span className="text-xs text-muted">The seller doesn’t accept returns for this item</span>
      )}
      <Link href={`/account?tab=reviews&reviewItem=${encodeURIComponent(item.id)}`} className={actionLink}>
        {review ? "Edit your review" : "Review this item"}
      </Link>
    </div>
  );
}

/** One vendor's part of an order, with its own status, delivery and totals. */
export function PackageCard({
  pkg,
  store,
  index,
  order,
  together = false,
  feeOnOrder,
  addPin,
}: {
  pkg: OrderPackage;
  store?: Store;
  index: number;
  order: Order;
  /** Its rider brings other shops' packages too, and is shown above them all. */
  together?: boolean;
  /** Delivery was charged once for the whole order, so the package has no fee of its own to show. */
  feeOnOrder: boolean;
  /** The way to put this order on the rider's map, when it isn't on it. */
  addPin?: ReactNode;
}) {
  const orderId = order.id;
  const collecting = isCollect(order.deliveryMethod);
  const code = collecting ? null : packageCode(pkg);
  const confirm = useConfirmDelivery(orderId);
  const [asking, setAsking] = useState(false);
  // A bag that has been dispatched can be confirmed on its own
  // without touching the others.
  const confirmable = shopperMayConfirm(pkg);

  const live = !together && riderCanBeFollowed(pkg.delivery?.status, "shopper");
  // The rider's job is over but the package isn't: the shop sent it out again, or is sending it another way.
  const riderIsDone =
    pkg.delivery?.status === "cancelled" || (pkg.delivery?.status === "returned" && pkg.status === "out_for_delivery");

  return (
    <section aria-labelledby={`pkg-${pkg.id}`} className="overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3.5 sm:px-5">
        <Media src={store?.logoUrl} name={pkg.storeName} sizes="36px" className="size-9 shrink-0 rounded-full ring-1 ring-line" imgClassName="object-contain p-0.5" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-muted">Package {index + 1}</p>
          <h2 id={`pkg-${pkg.id}`} className="truncate text-[15px] font-semibold">
            {store ? (
              <Link href={`/stores/${store.slug}`} className="underline-offset-2 hover:underline">
                {pkg.storeName}
              </Link>
            ) : (
              pkg.storeName
            )}
          </h2>
        </div>
        <StatusBadge status={pkg.status} collecting={collecting} />
      </header>

      {collecting && isOrderPaid(order) && pkg.status !== "delivered" && pkg.status !== "cancelled" && (
        <CollectPanel order={order} pkg={pkg} store={store} />
      )}

      {live && pkg.delivery && (
        <LivePackageDelivery
          orderId={orderId}
          packageId={pkg.id}
          delivery={pkg.delivery}
          storeName={pkg.storeName}
          addPin={addPin}
        />
      )}

      <div className="space-y-5 p-4 sm:p-5">
        <StatusTimeline status={pkg.status} evidence={stepEvidence(pkg, order.timeline, { packageCount: order.packages.length, collecting })} collecting={collecting} />

        {code && <PackageCode orderId={orderId} packageId={pkg.id} state={code} collecting={false} />}

        {!live && !together && pkg.delivery && !riderIsDone && pkg.status !== "cancelled" && <PackageDelivery delivery={pkg.delivery} />}

        {confirmable && (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-11 w-full sm:h-9 sm:w-auto"
              disabled={confirm.isPending}
              onClick={() => setAsking(true)}
            >
              <PackageCheck className="size-4" aria-hidden />
              {confirm.isPending ? "Confirming…" : "I've received this package"}
            </Button>
            <ConfirmDialog
              open={asking}
              title="Have you received this package?"
              description={`Only say yes when everything from ${pkg.storeName} is in your hands. It lets the shop be paid, and you can't undo it.`}
              confirmLabel="Yes, I have it"
              cancelLabel="Not yet"
              pending={confirm.isPending}
              onCancel={() => setAsking(false)}
              onConfirm={() =>
                confirm.mutate(pkg.id, {
                  onSuccess: () => toast.success(`Marked ${pkg.storeName}'s package as received`),
                  onError: (error) =>
                    toast.error(error instanceof Error ? error.message : "We couldn't confirm that package."),
                  onSettled: () => setAsking(false),
                })
              }
            />
          </>
        )}

        {pkg.status === "delayed" && (
          <p className="flex gap-2.5 rounded-lg bg-danger-soft p-3 text-sm text-danger" role="status">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {pkg.problem ? `${pkg.problem}.` : "This package is delayed."}
              {!together && order.packages.length > 1 && " The rest of your order isn't affected."}
            </span>
          </p>
        )}

        {pkg.eta && !collecting && !packageIsGoingBack(pkg) && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
            <Truck className="size-4 text-muted" aria-hidden />
            <span className="font-medium">{pkg.eta}</span>
          </p>
        )}

        <ul className="divide-y divide-line border-y border-line">
          {pkg.items.map((item) => (
            <li key={item.id} className="flex items-start gap-3 py-3.5">
              <Media src={item.imageUrl} name={item.name} sizes="56px" className="size-14 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                {/* The line always renders from its own snapshot, so the name, image and
                    price are what was bought whatever happened to the product since. Only
                    the link is conditional: linking a delisted product sent shoppers
                    reviewing an old order straight to a 404. `null` means the response did
                    not say, which stays a link rather than marking the line dead. */}
                {item.available === false ? (
                  <p className="line-clamp-2 text-sm font-medium text-muted">{item.name}</p>
                ) : (
                  <Link href={productHref({ id: item.productId, name: item.name })} className="line-clamp-2 text-sm font-medium break-words hover:underline">
                    {item.name}
                  </Link>
                )}
                {item.available === false && (
                  <p className="mt-0.5 text-xs text-muted">No longer available</p>
                )}
                <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted tabular-nums">
                  {(item.size || item.color) && (
                    <span>{[item.size && `Size ${item.size}`, item.color].filter(Boolean).join(", ")}</span>
                  )}
                  <span>
                    {item.quantity} × {formatMoney(item.unitPrice)}
                  </span>
                </p>
                {pkg.status === "delivered" && <AfterSaleActions item={item} orderId={orderId} />}
              </div>
              <p className="shrink-0 text-sm font-medium tabular-nums">{formatMoney(item.lineTotal)}</p>
            </li>
          ))}
        </ul>

        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Items</dt>
            <dd className="tabular-nums">{formatMoney(pkg.itemsSubtotal)}</dd>
          </div>
          {pkg.discountShare > 0 && (
            <div className="flex justify-between gap-4 text-success">
              <dt>Discount</dt>
              <dd className="tabular-nums">−{formatMoney(pkg.discountShare)}</dd>
            </div>
          )}
          {!feeOnOrder && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Delivery</dt>
              <dd className="tabular-nums">{pkg.deliveryFee === 0 ? (pkg.deliveryFeeWaived ? "Free (waived)" : "Free") : formatMoney(pkg.deliveryFee)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4 pt-1 font-semibold">
            <dt>Package total</dt>
            <dd className="tabular-nums">{formatMoney(packageTotal(pkg))}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
