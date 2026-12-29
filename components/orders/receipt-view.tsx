"use client";

import Link from "next/link";
import { ArrowLeft, Check, Printer, ReceiptText } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { SUPPORT_EMAIL } from "@/libs/odos-contact";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { formatDate, formatDateTime, formatMoney } from "@/libs/format";
import { isOrderPaid } from "@/libs/order-state";
import { deliveryMethodLabel, isCollect } from "@/libs/order-arrival";
import { statusLabel } from "@/libs/orders";
import { useOrder } from "@/hooks/use-orders";
import CONFIG from "@/utils/config";

/**
 * A printable record of one order.
 *
 * Every figure is read off the order the API already returns — nothing is recomputed here, so a
 * receipt can never disagree with the order page it came from. `print:` utilities strip the site
 * chrome so "Print" produces a clean page (and a PDF via the browser's own print dialog) without
 * a PDF dependency.
 */
export function ReceiptView({ id }: { id: string }) {
  const { data: order, isPending, isError, error, refetch } = useOrder(id);

  if (isPending) {
    return (
      <Container className="py-10">
        <div className="h-96 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
      </Container>
    );
  }
  if (isError) {
    return (
      <Container className="py-10">
        <QueryError title="We couldn't load this receipt" error={error} onRetry={() => refetch()} />
      </Container>
    );
  }
  if (!order) {
    return (
      <Container className="py-10">
        <EmptyState
          icon={<ReceiptText className="size-10 text-muted" aria-hidden />}
          title="Receipt not available"
          description="We couldn't find this order. Head back to your orders and try again."
          action={<ButtonLink href="/orders">Your orders</ButtonLink>}
        />
      </Container>
    );
  }

  // A receipt records a payment. Without one there is nothing to receipt, and the page
  // would otherwise print "Total paid" over money nobody received.
  if (!isOrderPaid(order)) {
    return (
      <Container className="py-10">
        <EmptyState
          icon={<ReceiptText className="size-10 text-muted" aria-hidden />}
          title="No receipt for this order yet"
          description={
            order.paymentStatus.trim().toLowerCase() === "failed"
              ? "This order's payment didn't go through, so nothing was charged and there is nothing to receipt."
              : "A receipt is issued once payment is confirmed. We'll have one here as soon as it is."
          }
          action={<ButtonLink href={`/orders/${order.id}`}>Back to order</ButtonLink>}
        />
      </Container>
    );
  }

  const items = order.packages.flatMap((p) => p.items);
  const packageTotalOf = (pkg: (typeof order.packages)[number]) =>
    pkg.itemsSubtotal - pkg.discountShare + pkg.deliveryFee;

  return (
    <Container className="max-w-3xl py-8 print:max-w-none print:py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/orders/${order.id}`} className="press -ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Back to order
        </Link>
        <Button type="button" variant="outline" size="sm" className="h-11 sm:h-9" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden />
          Print or save as PDF
        </Button>
      </div>

      <article className="mt-4 rounded-xl border border-line bg-surface p-4 sm:mt-5 sm:p-8 print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
          <div>
            <p className="text-2xl font-bold tracking-tight">
              odos<span className="text-accent">.</span>
            </p>
            {/* The page's one heading: the wordmark above is decoration. */}
            <h1 className="mt-1 text-sm font-normal text-muted">{CONFIG.SITE_NAME} receipt</h1>
          </div>
          <dl className="text-sm sm:text-right">
            <div className="flex gap-2 sm:justify-end">
              <dt className="text-muted">Receipt for</dt>
              <dd className="font-semibold tabular-nums">{order.number}</dd>
            </div>
            <div className="mt-1 flex gap-2 sm:justify-end">
              <dt className="text-muted">Placed</dt>
              <dd className="tabular-nums">
                <time dateTime={order.placedAt}>{formatDateTime(order.placedAt)}</time>
              </dd>
            </div>
            {order.paidAt && (
              <div className="mt-1 flex gap-2 sm:justify-end">
                <dt className="text-muted">Paid</dt>
                <dd className="tabular-nums">
                  <time dateTime={order.paidAt}>{formatDateTime(order.paidAt)}</time>
                </dd>
              </div>
            )}
            <div className="mt-2 flex sm:justify-end">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
                <Check className="size-3.5" strokeWidth={3} aria-hidden />
                Paid in full
              </span>
            </div>
          </dl>
        </header>

        <section className="grid grid-cols-1 gap-6 border-b border-line py-6 sm:grid-cols-2">
          <div>
            <h2 className="text-[13px] font-medium text-muted">{isCollect(order.deliveryMethod) ? "Collected by" : "Delivered to"}</h2>
            <address className="mt-2 text-sm leading-6 not-italic">
              {order.address.name}
              <br />
              {!isCollect(order.deliveryMethod) && (
                <>
                  {order.address.street}
                  <br />
                  {order.address.city}, {order.address.region}
                  <br />
                </>
              )}
              {order.address.phone}
            </address>
          </div>
          <div>
            <h2 className="text-[13px] font-medium text-muted">Payment</h2>
            {/* Labelled rows rather than three stacked lines: the old block read
                "Test payment method / failed / economy", three unrelated facts with
                nothing saying which was which — and one of them was the delivery
                speed, which is not a payment detail at all. */}
            <dl className="mt-2 space-y-1 text-sm leading-6">
              <div className="flex gap-2">
                <dt className="min-w-20 text-muted">Method</dt>
                <dd>{order.paymentLabel}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="min-w-20 text-muted">Delivery</dt>
                <dd>{isCollect(order.deliveryMethod) ? "Collected from the shop" : deliveryMethodLabel(order.deliveryMethod, order.deliverOn)}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="min-w-20 text-muted">Order status</dt>
                <dd>{statusLabel(order.status, isCollect(order.deliveryMethod))}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="py-6">
          <h2 className="text-[13px] font-medium text-muted">Items</h2>
          <table className="mt-3 w-full text-sm">
            <caption className="sr-only">Items on order {order.number}</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th scope="col" className="pb-2 font-medium">Item</th>
                <th scope="col" className="pr-3 pb-2 font-medium">Qty</th>
                <th scope="col" className="hidden pb-2 text-right font-medium sm:table-cell print:table-cell">Unit</th>
                <th scope="col" className="pb-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-3 break-words">
                    {item.name}
                    {(item.size || item.color) && (
                      <span className="block text-xs text-muted">
                        {[item.color, item.size].filter(Boolean).join(" / ")}
                      </span>
                    )}
                    {/* Phones drop the Unit column; the unit price rides under the name. */}
                    <span className="block text-xs text-muted tabular-nums sm:hidden print:hidden">
                      {formatMoney(item.unitPrice)} each
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 align-top tabular-nums">{item.quantity}</td>
                  <td className="hidden py-2.5 text-right align-top tabular-nums sm:table-cell print:table-cell">{formatMoney(item.unitPrice)}</td>
                  <td className="py-2.5 text-right align-top whitespace-nowrap tabular-nums">{formatMoney(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="border-t border-line pt-5">
          <dl className="ml-auto max-w-xs space-y-2 text-sm">
            <div className="flex justify-between gap-6">
              <dt className="text-muted">Subtotal</dt>
              <dd className="tabular-nums">{formatMoney(order.subtotal)}</dd>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between gap-6 text-success">
                <dt>Discount</dt>
                <dd className="tabular-nums">−{formatMoney(order.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-6">
              <dt className="text-muted">Delivery</dt>
              <dd className="tabular-nums">{order.shipping > 0 ? formatMoney(order.shipping) : "Free"}</dd>
            </div>
            <div className="flex justify-between gap-6 border-t border-line pt-2 text-base font-semibold">
              <dt>Total paid</dt>
              <dd className="tabular-nums">{formatMoney(order.total)}</dd>
            </div>
            {order.paidAt && (
              <p className="pt-1 text-right text-xs text-muted">
                Received <time dateTime={order.paidAt}>{formatDateTime(order.paidAt)}</time>
              </p>
            )}
          </dl>
        </section>

        {order.packages.length > 1 && (
          <section className="mt-6 border-t border-line pt-5">
            <h2 className="text-[13px] font-medium text-muted">
              Paid to each vendor
            </h2>
            {/* What each vendor was paid, since each is paid for its own part:
                more use on a receipt than a status word that will be stale by the
                time anyone reads it. */}
            <dl className="mt-2 space-y-1.5 text-sm">
              {order.packages.map((pkg) => (
                <div key={pkg.id} className="flex justify-between gap-6">
                  <dt className="min-w-0">
                    <span className="truncate">{pkg.storeName}</span>
                    <span className="ml-2 text-xs text-muted">Bag {pkg.number}</span>
                  </dt>
                  <dd className="shrink-0 tabular-nums">{formatMoney(packageTotalOf(pkg))}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <footer className="mt-8 border-t border-line pt-5 text-xs leading-6 text-muted">
          <p>
            Thank you for shopping on {CONFIG.SITE_NAME}. Each shop packs its own part
            of your order.
          </p>
          <p className="mt-1">
            Questions about this order? Message the store from the order page, or contact
            {SUPPORT_EMAIL}. Receipt generated {formatDate(new Date().toISOString())}.
          </p>
        </footer>
      </article>
    </Container>
  );
}
