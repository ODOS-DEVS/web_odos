"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  BellRing,
  Camera,
  Check,
  MapPin,
  PackageX,
  Phone,
  Printer,
  Store,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { VendorCancelOrderDialog } from "./vendor-cancel-order-dialog";
import { VendorCancellationRequests } from "./vendor-cancellation-requests";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { VendorStatusBadge } from "@/components/vendor/vendor-status-badge";
import { Panel, PanelHeader, MetaList } from "@/components/vendor/vendor-ui";
import { cn } from "@/libs/cn";
import { deliveryOnPayout, odosRiderEarnsIt, shopReceives } from "@/libs/shop-payout";
import { formatDate, formatDateTime, formatMoney } from "@/libs/format";
import {
  asksWhenReady,
  canCancelVendorOrder,
  canNotifyDeparture,
  formatVendorOrderWaitLabel,
  isVendorOrderOpen,
  isVendorOrderOverdue,
  vendorDeliveryText,
  vendorNextStep,
  vendorOrderTimeline,
  vendorStatusLabel,
} from "@/libs/vendor-orders";
import { deliveryIsActive } from "@/libs/delivery-status";
import { clockTime, riderCanBeFollowed } from "@/libs/live-tracking";
import { isCollect } from "@/libs/order-arrival";
import { ChooseRiderDialog } from "./choose-rider";
import { CustomerCodeEntry } from "./customer-code-entry";
import { ReadyInSheet } from "./ready-in-sheet";
import { VendorDeliveryPanel, VendorLiveDelivery } from "./vendor-delivery";
import {
  useAdvanceVendorOrder,
  useNotifyDeparture,
  useRequestCourier,
  useUploadDispatchPhoto,
  useVendorOrder,
} from "@/hooks/use-vendor";
import type { VendorOrder } from "@/types/vendor";
import { useQuery } from "@tanstack/react-query";
import { deliveryQueries } from "@/services/queries";

/** The ladder, with everything up to the current step marked done. */
function Timeline({ order }: { order: VendorOrder }) {
  if (order.status === "cancelled") {
    return (
      <div className="flex items-center gap-2 px-5 py-4 text-sm text-muted">
        <PackageX className="size-4 text-danger" aria-hidden />
        This order was cancelled.
      </div>
    );
  }

  const collecting = isCollect(order.deliveryMethod);
  const steps = vendorOrderTimeline(collecting);
  const currentIndex = steps.indexOf(order.status);
  return (
    <ol className="space-y-0 px-5 py-4">
      {steps.map((step, i) => {
        const done = i <= currentIndex;
        const current = i === currentIndex;
        return (
          <li key={step} className="flex gap-3" aria-current={current ? "step" : undefined}>
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full border text-[10px]",
                  done ? "border-accent bg-accent text-accent-foreground" : "border-line text-muted",
                )}
              >
                {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
              </span>
              {i < steps.length - 1 && (
                <span className={cn("h-7 w-px", i < currentIndex ? "bg-accent" : "bg-line")} aria-hidden />
              )}
            </div>
            <p className={cn("pb-1 text-sm", current ? "font-semibold" : done ? "text-foreground" : "text-muted")}>
              {vendorStatusLabel(step, collecting)}
              {current ? (
                <span className="ml-2 text-[13px] font-normal text-muted">current</span>
              ) : (
                done && <span className="sr-only"> (done)</span>
              )}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

export function VendorOrderDetail({ orderId }: { orderId: string }) {
  // Fetched by id. The list this used to search is filtered, so an order in a return
  // or already delivered was not in it — and a notification about one went nowhere.
  const query = useVendorOrder(orderId);
  const advance = useAdvanceVendorOrder();
  const dispatchPhoto = useUploadDispatchPhoto();
  const notifyDeparture = useNotifyDeparture();
  const requestCourier = useRequestCourier();
  // D16: the API says whether ODOS couriers are on (off by default).
  const courierEnabled = useQuery(deliveryQueries.features()).data?.courierDispatchEnabled ?? false;

  const [cancelling, setCancelling] = useState(false);
  const [askingWhenReady, setAskingWhenReady] = useState(false);
  const [choosingRider, setChoosingRider] = useState(false);

  if (query.isError) {
    return <QueryError title="We couldn't load this order" error={query.error} onRetry={() => query.refetch()} />;
  }
  if (query.isPending) {
    return <div className="h-96 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />;
  }

  const order = query.data;
  if (!order) {
    return (
      <EmptyState
        icon={<PackageX className="size-10 text-muted" aria-hidden />}
        title="Order not found"
        description="This order isn't on your store. It may belong to another vendor."
        action={<ButtonLink href="/seller/orders">Back to orders</ButtonLink>}
      />
    );
  }

  const receives = shopReceives(order);
  const itemsSubtotal = order.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const live = riderCanBeFollowed(order.delivery?.status, "seller");
  const collecting = isCollect(order.deliveryMethod);
  const next = vendorNextStep(order);
  const readyBy = ["pending", "confirmed", "processing"].includes(order.status) ? clockTime(order.readyBy) : null;
  const busy = advance.isPending || dispatchPhoto.isPending || notifyDeparture.isPending || requestCourier.isPending;

  // Back on the shelf after a failed delivery: the shop can take it out itself.
  const waitingToGoAgain = !live && order.status === "out_for_delivery" && order.deliveryStatus === "rescheduled" && !deliveryIsActive(order.delivery?.status);

  // The shop took it out itself, which ended the search for a rider.
  const sentWithoutRider = order.delivery?.status === "cancelled" && (order.status === "out_for_delivery" || order.status === "delivered");

  // Whether how it leaves the shop is the shop's own choice.
  const sendsItself = !collecting && !order.odosCollects;

  // ODOS can take it any time before it leaves, unless a rider has already been asked for.
  const canHandToOdos =
    courierEnabled &&
    sendsItself &&
    !live &&
    isVendorOrderOpen(order.status) &&
    order.status !== "out_for_delivery" &&
    !deliveryIsActive(order.delivery?.status);

  // Packed, on the shelf and nobody has it. A named rider collects from one shop only.
  const canChooseRider = courierEnabled && sendsItself && !live && order.packageCount === 1 && (order.status === "ready" || waitingToGoAgain);

  const sendAgain = () =>
    advance.mutate(
      { orderId: order.id, status: "out_for_delivery" },
      {
        onSuccess: () => toast.success(`Order ${order.number} is out for delivery again`),
        onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't update this order."),
      },
    );

  const handToOdos = () =>
    requestCourier.mutate(order.id, {
      onSuccess: () => toast.success("An ODOS rider will collect it"),
      onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't ask for a rider."),
    });

  const goToNext = (readyInMinutes?: number) => {
    if (!next) return;
    advance.mutate(
      { orderId: order.id, status: next.status, readyInMinutes },
      {
        onSuccess: () => toast.success(`Order ${order.number} is now ${vendorStatusLabel(next.status, collecting).toLowerCase()}`),
        onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't update this order."),
        onSettled: () => setAskingWhenReady(false),
      },
    );
  };
  const onAdvance = () => (asksWhenReady(order) ? setAskingWhenReady(true) : goToNext());

  const whatHappensNow = () => {
    if (order.needsCustomerCode) return "Type in the customer's code at the top of this page once they have their items.";
    if (live) {
      return order.status === "ready"
        ? "Give the rider the pickup code when you hand over the package. The order moves on by itself."
        : "The rider has this package. You can follow it on this page.";
    }
    if (order.status === "ready" && collecting) return "Keep it ready. The customer comes to your shop to collect it.";
    if (order.status === "ready") return "Keep it ready. An ODOS rider comes to your shop to collect it.";
    if (order.status !== "out_for_delivery") return "No further action needed on this order.";
    if (order.deliveryStatus !== "rescheduled") return "The customer confirms on their own order page when they have it.";
    return order.odosCollects
      ? "This package is waiting to go out again. Contact ODOS support if you don't hear about a new time."
      : "This package is waiting to go out again. Agree a new time with the customer.";
  };

  return (
    <div className="space-y-5">
      <Link
        href="/seller/orders"
        className="press -my-2 inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground print:hidden"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All orders
      </Link>

      {/* Scoped to this order, so the decision sits with the order it concerns. */}
      <VendorCancellationRequests orders={[order]} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight break-words sm:text-2xl">Order {order.number}</h2>
          <p className="mt-1 text-sm text-muted">
            Placed <time dateTime={order.placedAt}>{formatDate(order.placedAt)}</time>
            {order.packageCount > 1 && `, your part of a ${order.packageCount}-shop order`}
          </p>
          {readyBy && <p className="mt-1 text-sm font-medium">You said it will be ready by {readyBy}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <VendorStatusBadge status={order.status} deliveryStatus={order.deliveryStatus} collecting={collecting} />
          {isVendorOrderOverdue(order) && <Badge tone="danger">{formatVendorOrderWaitLabel(order)}</Badge>}
          <Button type="button" variant="outline" size="sm" className="h-11 sm:h-9 print:hidden" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Print
          </Button>
        </div>
      </div>

      {order.packageCount > 1 && (
        <p className="rounded-lg bg-surface-muted p-4 text-sm text-muted">
          This order has items from {order.packageCount} shops. You only see your own part here, and the customer may ask
          about items from another shop.
        </p>
      )}

      {order.odosCollects && isVendorOrderOpen(order.status) && order.status !== "out_for_delivery" && (
        <div className="flex gap-3 rounded-xl border border-line bg-surface p-4 text-sm sm:p-5">
          <Truck className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
          <div className="min-w-0">
            <p className="text-[15px] font-semibold">An ODOS rider collects this order</p>
            <p className="mt-0.5 max-w-[65ch] leading-6 text-muted">
              One rider goes to every shop on it and brings everything to the customer in one visit. Pack your part and
              keep it ready. You don&apos;t send anything yourself.
            </p>
          </div>
        </div>
      )}

      {order.needsCustomerCode && <CustomerCodeEntry order={order} />}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {order.delivery && live && <VendorLiveDelivery order={order} delivery={order.delivery} />}
          <Panel>
            <PanelHeader title={`Items (${order.productCount})`} />
            <ul className="divide-y divide-line">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-start gap-3 px-4 py-4 sm:items-center sm:px-5">
                  <Media src={item.imageUrl} name={item.name} sizes="48px" className="size-12 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    {/* Wraps rather than truncates: this is the packing list. */}
                    <p className="text-sm font-medium break-words">{item.name}</p>
                    <MetaList
                      className="mt-0.5 text-[13px] text-muted tabular-nums"
                      items={[
                        `Qty ${item.quantity}`,
                        `${formatMoney(item.unitPrice)} each`,
                        (item.size || item.color) && [item.color, item.size].filter(Boolean).join(" / "),
                      ]}
                    />
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(item.unitPrice * item.quantity)}</p>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t border-line px-5 py-4 text-sm">
              <div className="flex justify-between text-muted">
                <dt>Items subtotal</dt>
                <dd className="tabular-nums">{formatMoney(itemsSubtotal)}</dd>
              </div>
              {!collecting && (
                <div className="flex justify-between text-muted">
                  {/* An ODOS rider carries it, so ODOS keeps the fee to pay them. */}
                  <dt>{odosRiderEarnsIt(order) ? "Delivery fee (goes to the ODOS rider)" : "Delivery fee (yours to keep)"}</dt>
                  <dd className="tabular-nums">{formatMoney(order.deliveryFee)}</dd>
                </div>
              )}
              {order.commissionAmount !== null && (
                <div className="flex justify-between text-muted">
                  <dt>Platform commission</dt>
                  <dd className="tabular-nums">−{formatMoney(order.commissionAmount)}</dd>
                </div>
              )}
              {odosRiderEarnsIt(order) && order.shopDeliveryShare > 0 && (
                <div className="flex justify-between gap-4 text-muted">
                  <dt>Delivery you offered, paid to the ODOS rider</dt>
                  <dd className="tabular-nums">−{formatMoney(-deliveryOnPayout(order))}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-line pt-2 font-semibold">
                <dt>Order total</dt>
                <dd className="tabular-nums">{formatMoney(order.total)}</dd>
              </div>
              {order.status === "cancelled" ? (
                // A cancelled order pays the vendor nothing; the shopper is refunded.
                <div className="flex justify-between font-semibold text-muted">
                  <dt>You receive</dt>
                  <dd className="tabular-nums">{formatMoney(0)} (cancelled)</dd>
                </div>
              ) : (
                receives !== null && (
                  <div className="flex justify-between font-semibold text-success">
                    <dt>You receive</dt>
                    <dd className="tabular-nums">{formatMoney(receives)}</dd>
                  </div>
                )
              )}
            </dl>
          </Panel>

          <Panel>
            <PanelHeader title="Fulfilment" />
            <Timeline order={order} />
            {order.timeline.length > 0 && (
              <ul className="space-y-3 border-t border-line px-4 py-4 text-[13px] text-muted sm:space-y-2 sm:px-5">
                {order.timeline.map((event) => (
                  <li key={event.id} className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-3">
                    <span className="min-w-0 break-words">
                      {event.label}
                      {event.actorRole && <span className="text-muted/70"> by {event.actorRole}</span>}
                      {event.note && ` — ${event.note}`}
                    </span>
                    <time dateTime={event.occurredAt} className="shrink-0">
                      {formatDateTime(event.occurredAt)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          {order.delivery && !live && !sentWithoutRider && <VendorDeliveryPanel order={order} delivery={order.delivery} />}
          <Panel>
            <PanelHeader title={collecting ? "Collecting" : "Deliver to"} />
            <div className="space-y-3 px-4 py-4 text-sm sm:px-5">
              <p className="font-medium break-words">{order.buyerName}</p>
              {order.receiverName && <p className="break-words">{order.receiverName} will take it in</p>}
              {!collecting && (
                <address className="flex gap-2 text-muted not-italic">
                  <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 break-words">
                    {[order.address.street, order.address.city, order.address.region].filter(Boolean).join(", ") ||
                      "No address on file"}
                  </span>
                </address>
              )}
              {order.buyerPhone && (
                <a
                  href={`tel:${order.buyerPhone.replace(/[^\d+]/g, "")}`}
                  className="press -my-2 flex min-h-11 w-fit items-center gap-2 rounded-md text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                  aria-label={`Call ${order.buyerName || "the customer"} on ${order.buyerPhone}`}
                >
                  <Phone className="size-4 shrink-0" aria-hidden />
                  {order.buyerPhone}
                </a>
              )}
              <p className="flex items-center gap-2 text-muted">
                {collecting ? <Store className="size-4 shrink-0" aria-hidden /> : <Truck className="size-4 shrink-0" aria-hidden />}
                {vendorDeliveryText(order)}
              </p>
              {order.deliveryInstructions && (
                <p className="rounded-lg bg-surface-muted p-3 text-[13px] break-words text-foreground/80">“{order.deliveryInstructions}”</p>
              )}
              {order.deliveryProblem && (
                <p className="rounded-lg bg-danger-soft p-3 text-[13px] break-words text-danger">{order.deliveryProblem}</p>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Payment" />
            <div className="space-y-2 px-4 py-4 text-sm sm:px-5">
              <div className="flex items-center justify-between gap-3">
                <span className="shrink-0 text-muted">Method</span>
                <span className="min-w-0 text-right font-medium break-words">{order.paymentLabel ?? "Not recorded"}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">Settlement</span>
                {order.status === "cancelled" ? (
                  <Badge tone="neutral" className="text-right leading-snug">None, refunded to the shopper</Badge>
                ) : (
                  <Badge tone={order.isSettled ? "success" : "neutral"}>{order.isSettled ? "Settled" : "Awaiting"}</Badge>
                )}
              </div>
              {order.paidAt && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted">Paid</span>
                  <time dateTime={order.paidAt}>{formatDate(order.paidAt)}</time>
                </div>
              )}
            </div>
          </Panel>

          <Panel className="print:hidden">
            <div id="order-actions" className="scroll-mt-20">
              <PanelHeader title="Actions" />
            </div>
            <div className="space-y-2 px-4 py-4 sm:px-5">
              {next ? (
                <Button type="button" size="lg" className="w-full" onClick={onAdvance} disabled={busy}>
                  {advance.isPending ? "Updating…" : next.label}
                </Button>
              ) : (
                <p className="text-sm text-muted">{whatHappensNow()}</p>
              )}

              {waitingToGoAgain && sendsItself && (
                <Button type="button" size="lg" className="w-full" onClick={sendAgain} disabled={busy}>
                  {advance.isPending ? "Updating…" : "Send it out myself"}
                </Button>
              )}

              {canChooseRider && (
                <Button type="button" variant="outline" size="lg" className="w-full" disabled={busy} onClick={() => setChoosingRider(true)}>
                  <Truck className="size-4" aria-hidden />
                  Choose a rider
                </Button>
              )}

              {canHandToOdos && (
                <div>
                  <Button type="button" variant="outline" size="lg" className="w-full" disabled={busy} onClick={handToOdos}>
                    <Truck className="size-4" aria-hidden />
                    {requestCourier.isPending ? "Asking for a rider…" : "Hand to ODOS"}
                  </Button>
                  <p className="mt-1.5 mb-1 text-[13px] leading-5 text-muted">
                    An ODOS rider collects it from you and brings it to the customer. The delivery fee goes to the rider.
                  </p>
                </div>
              )}

              {!live && sendsItself && isVendorOrderOpen(order.status) && (
                <>
                  <label
                    className={cn(
                      "press flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-surface text-sm font-medium hover:border-foreground",
                      "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-foreground",
                      busy && "pointer-events-none opacity-50",
                    )}
                    aria-busy={dispatchPhoto.isPending || undefined}
                  >
                    <Camera className="size-4" aria-hidden />
                    {dispatchPhoto.isPending
                      ? "Uploading photo…"
                      : order.dispatchPhotoUrl
                        ? "Replace dispatch photo"
                        : "Add dispatch photo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={busy}
                      onChange={(e) => {
                        const photo = e.target.files?.[0];
                        e.target.value = "";
                        if (!photo) return;
                        dispatchPhoto.mutate(
                          { orderId: order.id, photo },
                          {
                            onSuccess: () => toast.success("Dispatch photo added"),
                            onError: (err) => toast.error(err instanceof Error ? err.message : "We couldn't upload that photo."),
                          },
                        );
                      }}
                    />
                  </label>

                  {canNotifyDeparture(order.status) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      className="w-full"
                      disabled={busy}
                      onClick={() =>
                        notifyDeparture.mutate(order.id, {
                          onSuccess: () => toast.success("The customer has been told you're on the way"),
                          onError: (err) => toast.error(err instanceof Error ? err.message : "We couldn't send that notification."),
                        })
                      }
                    >
                      <BellRing className="size-4" aria-hidden />
                      {order.departureNotifiedAt ? "Notify again" : "Notify departure"}
                    </Button>
                  )}
                </>
              )}

              {(canCancelVendorOrder(order.status) || (waitingToGoAgain && order.delivery?.status === "returned")) && (
                <Button type="button" variant="ghost" size="lg" className="w-full text-danger" disabled={busy} onClick={() => setCancelling(true)}>
                  Cancel order
                </Button>
              )}
            </div>
          </Panel>

          {order.dispatchPhotoUrl && (
            <Panel>
              <PanelHeader title="Dispatch photo" />
              <div className="p-4 sm:p-5">
                {/* eslint-disable-next-line @next/next/no-img-element -- Remote upload, not in the image allowlist. */}
                <img
                  src={order.dispatchPhotoUrl}
                  alt={`Dispatch photo for order ${order.number}`}
                  loading="lazy"
                  className="w-full rounded-lg border border-line"
                />
              </div>
            </Panel>
          )}
        </div>
      </div>

      {/* Phones and tablets: the Actions panel sits below the items, the
          timeline and the address, so the next step rides along at the bottom
          of the screen. From `lg` the panel is in the right column and in view. */}
      {next && (
        <div className="sticky bottom-0 z-20 -mx-4 flex items-center gap-2 border-t border-line bg-background/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:-mx-6 sm:px-6 lg:hidden print:hidden">
          <Button type="button" size="lg" className="min-w-0 flex-1" onClick={onAdvance} disabled={busy} aria-busy={advance.isPending || undefined}>
            <span className="truncate">{advance.isPending ? "Updating…" : next.label}</span>
          </Button>
          <ButtonLink href="#order-actions" variant="outline" size="lg" className="shrink-0 px-4">
            More actions
          </ButtonLink>
        </div>
      )}

      <VendorCancelOrderDialog
        order={cancelling ? order : null}
        open={cancelling}
        onClose={() => setCancelling(false)}
      />

      <ReadyInSheet
        order={askingWhenReady ? order : null}
        pending={advance.isPending}
        onChoose={goToNext}
        onClose={() => setAskingWhenReady(false)}
      />

      <ChooseRiderDialog order={order} open={canChooseRider && choosingRider} onClose={() => setChoosingRider(false)} />
    </div>
  );
}
