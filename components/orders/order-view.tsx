"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, CreditCard, Info, MapPin, ReceiptText, Store } from "lucide-react";
import { RequireLogin } from "@/components/auth/require-login";
import { OrderSummary } from "@/components/cart/order-summary";
import { Button, ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { QueryError } from "@/components/ui/query-error";
import { cn } from "@/libs/cn";
import { formatDate, formatDateTime } from "@/libs/format";
import { riderCanBeFollowed } from "@/libs/live-tracking";
import { canAddPin } from "@/libs/map-pin";
import { isCollect, orderVisits, promisedDay } from "@/libs/order-arrival";
import { visitsSentence } from "@/libs/delivery-quote";
import { packageIsGoingBack, statusLabel } from "@/libs/orders";
import { useStoreMap } from "@/hooks/use-catalog";
import { useOrder } from "@/hooks/use-orders";
import { ApiError } from "@/services/http";
import { cancellability, isOrderLive, isOrderPaid, paymentStateLabel } from "@/libs/order-state";
import { AddLocation, AddLocationNotice } from "./add-location";
import { CancelOrderDialog } from "./cancel-order-dialog";
import { DeliveryActions } from "./delivery-actions";
import { OrderStateBadge } from "./order-state-badge";
import { OrderStateNotice } from "./order-state-notice";
import { OrderReceiver } from "./order-receiver";
import { PackageCard } from "./package-card";
import { VisitTogether } from "./visit-together";

function OrderDetail({ id }: { id: string }) {
  const order = useOrder(id);
  const [confirming, setConfirming] = useState(false);
  const { map: stores } = useStoreMap();

  if (order.isPending) return <div className="mt-8 h-96 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />;
  if (order.isError) {
    const missing = order.error instanceof ApiError && order.error.status === 404;
    return <div className="mt-8"><QueryError error={order.error} onRetry={() => order.refetch()} title={missing ? "We couldn’t find that order" : "We couldn’t load this order"} /></div>;
  }

  if (!order.data) return <div className="mt-8 h-96 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />;

  const o = order.data;
  const mixed = new Set(o.packages.map((p) => p.status)).size > 1;
  const laggard = o.packages.filter((p) => p.status === o.status).length;
  // Mirrors the API's own cancellation rule (libs/order-state), so the button
  // never appears on an order the server will refuse -- and its label says
  // whether cancelling ends the order or only files a request.
  const ability = cancellability(o);

  const riderMoving = o.packages.some((p) => riderCanBeFollowed(p.delivery?.status, "shopper"));

  const needsPin = canAddPin(o);
  const addPin = needsPin && <AddLocation order={o} />;
  const collecting = isCollect(o.deliveryMethod);
  const visits = orderVisits(o.packages);
  const coming = visits.filter((visit) => visit[0].status !== "cancelled");
  // All that's left is on its way back to a shop. Its own card says what happens next.
  const left = o.packages.filter((p) => p.status !== "delivered" && p.status !== "cancelled");
  const goingBack = left.length > 0 && left.every(packageIsGoingBack);
  const partKept = goingBack && left.length < o.packages.length;
  const promised = goingBack || (riderMoving && coming.length === 1) ? null : promisedDay(o);

  // Once a rider is on the way, what can't be done and the order's general state come after them.
  const cancelNote = !partKept && !ability.can && ability.reason && (
    <p className="flex gap-3 rounded-lg bg-surface-muted p-4 text-sm" role="note">
      <Info className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
      <span>{ability.reason}</span>
    </p>
  );

  const actions = (
    <div key="actions" className="min-w-0 empty:hidden lg:col-start-2 lg:row-start-1 lg:mb-5">
      {!collecting && <DeliveryActions order={o} />}
    </div>
  );

  const packages = (
    <div key="packages" className="min-w-0 space-y-5 lg:col-start-1 lg:row-span-2 lg:row-start-1">
      {/* A packed order says where to collect it instead. */}
      {!riderMoving && !partKept && (o.status !== "ready_to_collect" || o.cancellationStatus === "requested") && <OrderStateNotice order={o} />}
      {!riderMoving && needsPin && <AddLocationNotice order={o} />}

      {coming.length > 1 && isOrderLive(o) && <p className="text-[15px] font-medium">{visitsSentence(coming)}</p>}
      {visits.map((visit) => {
        const together = visit.length > 1;
        const cards = visit.map((pkg) => (
          <PackageCard
            key={pkg.id}
            pkg={pkg}
            store={pkg.storeId ? stores.get(pkg.storeId) : undefined}
            index={o.packages.indexOf(pkg)}
            order={o}
            together={together && (!packageIsGoingBack(pkg) || visit.every(packageIsGoingBack))}
            addPin={addPin}
            feeOnOrder={collecting || (o.shipping > 0 && o.packages.every((p) => !p.deliveryFee && !p.deliveryFeeWaived))}
          />
        ));
        return (
          <div key={visit[0].id} className="space-y-3">
            {coming.length > 1 && coming.includes(visit) && (
              <p className="text-[13px] font-medium text-muted">
                Visit {coming.indexOf(visit) + 1} of {coming.length}
              </p>
            )}
            {together && <VisitTogether orderId={o.id} packages={visit} addPin={addPin} />}
            {cards}
          </div>
        );
      })}
      {riderMoving && (
        <>
          <OrderStateNotice order={o} />
          {cancelNote}
        </>
      )}
    </div>
  );

  return (
    <>
      <header className="mt-2 mb-6 flex flex-wrap items-start justify-between gap-4 sm:mb-8">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-[-0.03em] break-words sm:text-4xl">Order {o.number}</h1>
          <p className="mt-2 text-[15px] text-muted">
            Placed <time dateTime={o.placedAt}>{formatDate(o.placedAt)}</time>, from {o.packages.length}{" "}
            {o.packages.length === 1 ? "shop" : "shops"}
          </p>
          {promised && (
            <p className="mt-1.5 flex items-center gap-2 text-[15px] font-semibold">
              <CalendarDays className="size-4 shrink-0 text-accent" aria-hidden />
              {promised}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Offered only once there is a payment to receipt — the page itself refuses
              otherwise, and a button leading to a refusal is just a dead end. */}
          {isOrderPaid(o) && (
            <ButtonLink href={`/orders/${o.id}/receipt`} variant="outline" size="sm" className="h-11 sm:h-9">
              <ReceiptText className="size-4" aria-hidden />
              Receipt
            </ButtonLink>
          )}
          {ability.can && (
            <Button variant="outline" size="sm" className="h-11 sm:h-9" onClick={() => setConfirming(true)}>
              {ability.requiresReview ? "Request cancellation" : "Cancel order"}
            </Button>
          )}
          <OrderStateBadge order={o} className="px-3.5 py-2 text-sm" />
        </div>
      </header>

      <CancelOrderDialog order={o} open={confirming} onClose={() => setConfirming(false)} />

      {!riderMoving && cancelNote && <div className="mb-8">{cancelNote}</div>}

      {mixed && !goingBack && (
        <p className="mb-8 flex gap-3 rounded-lg bg-surface-muted p-4 text-sm" role="note">
          <Info className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
          <span>
            Your order shows the part that is furthest behind: {laggard} of {o.packages.length}{" "}
            {laggard === 1 ? "is" : "are"} {statusLabel(o.status).toLowerCase()}.
          </span>
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-0">
        {/* First in the DOM and on a phone: "I've received everything" and
            "Report a problem" are what someone opens a live order for, so
            they should not sit below every package. While a rider is on the
            way the map takes that place. From lg they head the side column. */}
        {riderMoving ? [packages, actions] : [actions, packages]}

        <div className="min-w-0 space-y-5 lg:col-start-2 lg:row-start-2 lg:tall:sticky lg:tall:top-40">

          <OrderSummary totals={{ items: o.subtotal, delivery: o.shipping, total: o.subtotal + o.shipping }} discount={o.discount} deliveryNote={collecting ? "You collect it from the shop" : undefined} />

          {/* Reference details, not actions: set as plain text under rules
              rather than another bordered card in the column. */}
          <section className="border-t border-line pt-5 text-sm" aria-labelledby="delivery-address-heading">
            <h2 id="delivery-address-heading" className="flex items-center gap-2 font-semibold">
              {collecting ? <Store className="size-4 text-muted" aria-hidden /> : <MapPin className="size-4 text-muted" aria-hidden />}
              {collecting ? "Who is collecting" : "Delivery address"}
            </h2>
            <address className="mt-2 pl-6 leading-6 text-muted not-italic">
              {o.address.name}
              <br />
              {!collecting && (
                <>
                  {o.address.street}
                  <br />
                  {o.address.city}, {o.address.region}
                  <br />
                </>
              )}
              {o.address.phone}
            </address>
            {!collecting && isOrderLive(o) && isOrderPaid(o) && (
              <div className="pl-6">
                <OrderReceiver order={o} />
              </div>
            )}
          </section>

          <section className="border-t border-line pt-5 text-sm" aria-labelledby="payment-heading">
            <h2 id="payment-heading" className="flex items-center gap-2 font-semibold">
              <CreditCard className="size-4 text-muted" aria-hidden />
              Payment
            </h2>
            <p className="mt-2 pl-6 leading-6 text-muted">
              {o.paymentLabel}
              <br />
              {paymentStateLabel(o)}
            </p>
          </section>

          {o.timeline.length > 0 && (
            <section className="border-t border-line pt-5 text-sm" aria-labelledby="timeline-heading">
              <h2 id="timeline-heading" className="font-semibold">
                Order history
              </h2>
              <ol className="mt-4 ml-1 space-y-4 border-l border-line pl-4">
                {[...o.timeline].reverse().map((event, i) => (
                  <li key={`${event.at}-${i}`} className="relative">
                    <span
                      className={cn(
                        "absolute top-1.5 -left-[1.3125rem] size-2 rounded-full ring-4 ring-background",
                        i === 0 ? "bg-foreground" : "bg-muted/50",
                      )}
                      aria-hidden
                    />
                    <p className={i === 0 ? "font-medium" : "text-foreground/80"}>{event.label}</p>
                    <time dateTime={event.at} className="text-[13px] text-muted tabular-nums">
                      {formatDateTime(event.at)}
                    </time>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

export function OrderView({ id }: { id: string }) {
  return (
    <Container className="py-8 sm:py-12">
      <Link href="/orders" className="-ml-1 mb-2 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        All orders
      </Link>
      <RequireLogin next={`/orders/${id}`} message="Log in to see this order and track its delivery.">
        <OrderDetail id={id} />
      </RequireLogin>
    </Container>
  );
}
