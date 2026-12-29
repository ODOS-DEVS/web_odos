"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Boxes,
  ChevronRight,
  CircleDollarSign,
  Clock,
  MapPin,
  Package,
  PackageCheck,
  PackageSearch,
  Search,
  ShoppingBag,
  Store,
  Timer,
  Truck,
} from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { VendorStatusBadge } from "@/components/vendor/vendor-status-badge";
import { CountCell, CountStrip, MetaList, PageHeader, SearchInput, SegmentedControl, SkeletonRows } from "@/components/vendor/vendor-ui";
import { cn } from "@/libs/cn";
import { shopReceives } from "@/libs/shop-payout";
import { formatDateTime, formatMoney, formatMoneyCompact } from "@/libs/format";
import {
  VENDOR_ORDER_QUEUES,
  asksWhenReady,
  canCancelVendorOrder,
  formatVendorOrderWaitLabel,
  isVendorOrderOpen,
  isVendorOrderOverdue,
  vendorDeliveryText,
  vendorNextStep,
  vendorStatusLabel,
  type VendorOrderQueue,
} from "@/libs/vendor-orders";
import { clockTime } from "@/libs/live-tracking";
import { isCollect } from "@/libs/order-arrival";
import { formatElapsedSince } from "@/libs/vendor-elapsed";
import { useAdvanceVendorOrder, useVendorOrderSummary, useVendorOrders, useVendorOrdersFeed } from "@/hooks/use-vendor";
import { ReadyInSheet } from "./ready-in-sheet";
import { VendorCancelOrderDialog } from "./vendor-cancel-order-dialog";
import { VendorCancellationRequests } from "./vendor-cancellation-requests";
import type { VendorOrder } from "@/types/vendor";

/** Up to four item thumbnails, overlapping, with a "+n" for the rest. */
function ItemStack({ items }: { items: VendorOrder["items"] }) {
  const shown = items.slice(0, 4);
  const extra = items.length - shown.length;
  return (
    <div className="flex shrink-0 -space-x-3">
      {shown.map((item, index) => (
        <Media
          key={item.id}
          src={item.imageUrl}
          name={item.name}
          sizes="48px"
          className={cn("size-12 rounded-xl ring-2 ring-surface", index > 0 && "hidden sm:block")}
        />
      ))}
      {extra > 0 && (
        <span className="hidden size-12 place-items-center rounded-xl bg-surface-muted text-xs font-semibold ring-2 ring-surface sm:grid">
          +{extra}
        </span>
      )}
    </div>
  );
}

function OrderRow({
  order,
  onAdvance,
  onCancel,
  pending,
}: {
  order: VendorOrder;
  onAdvance: () => void;
  onCancel: () => void;
  pending: boolean;
}) {
  const nextLabel = vendorNextStep(order)?.label;
  const collecting = isCollect(order.deliveryMethod);
  const readyBy = ["pending", "confirmed", "processing"].includes(order.status) ? clockTime(order.readyBy) : null;
  const receives = shopReceives(order);
  const [primary, ...rest] = order.items;
  const extraQty = rest.reduce((sum, item) => sum + item.quantity, 0);
  const overdue = isVendorOrderOverdue(order);
  const open = isVendorOrderOpen(order.status);

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-xl border bg-surface p-4 sm:p-5",
        overdue ? "border-danger/40" : "border-line",
      )}
    >
      {overdue && <span className="absolute inset-y-0 left-0 w-0.5 bg-danger" aria-hidden />}
      <div className="flex items-start gap-3 sm:gap-4">
        <ItemStack items={order.items} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
            <Link
              href={`/seller/orders/${order.id}`}
              className="press group block max-w-full min-w-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              <h3 className="truncate text-[15px] font-semibold tracking-normal underline-offset-4 group-hover:underline">Order {order.number}</h3>
              <MetaList
                className="mt-0.5 max-w-full text-sm text-muted"
                items={[
                  order.buyerName && <span className="break-words">{order.buyerName}</span>,
                  !collecting && order.address.city && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden />
                      {order.address.city}
                    </span>
                  ),
                ]}
              />
            </Link>
            <div className="flex shrink-0 items-center gap-2">
              {open && (
                <span className="text-[13px] text-muted tabular-nums" title={`Placed ${formatDateTime(order.placedAt)}`}>
                  {formatElapsedSince(order.paidAt ?? order.placedAt)} ago
                </span>
              )}
              <VendorStatusBadge status={order.status} deliveryStatus={order.deliveryStatus} collecting={collecting} />
            </div>
          </div>

          <p className="mt-2 truncate text-sm">
            <span className="font-medium">
              {primary?.quantity && primary.quantity > 1 ? `${primary.quantity} × ` : ""}
              {primary?.name ?? "No items"}
            </span>
            {extraQty > 0 && <span className="text-muted">{` +${extraQty} more item${extraQty === 1 ? "" : "s"}`}</span>}
          </p>
          {/* UX-021: what to pack, on the card, without opening the order. */}
          {primary && (primary.size || primary.color) && (
            <p className="mt-0.5 text-sm text-muted">
              {[primary.size && `Size ${primary.size}`, primary.color].filter(Boolean).join(", ")}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {overdue && (
              <Badge tone="danger">
                <Clock className="size-3.5" aria-hidden />
                {formatVendorOrderWaitLabel(order)}
              </Badge>
            )}
            {/* UX-021: "Awaiting settlement" on a paid order read as "not paid
                yet", so vendors waited instead of packing. Payment is what
                matters here; settlement belongs on the wallet. */}
            {order.status === "cancelled" && order.paidAt ? (
              // Shown since STG-16: the shopper paid, then cancelled, and is refunded.
              <Badge tone="neutral" className="leading-snug">Paid, then cancelled and refunded to the shopper</Badge>
            ) : order.paidAt ? (
              <Badge tone="success">Paid {formatDateTime(order.paidAt)}</Badge>
            ) : (
              <Badge tone="neutral">{order.paymentLabel ?? "Payment pending"}</Badge>
            )}
            {open && (
              <Badge tone="neutral">
                {collecting ? <Store className="size-3.5" aria-hidden /> : <Truck className="size-3.5" aria-hidden />}
                {vendorDeliveryText(order)}
              </Badge>
            )}
            {readyBy && <Badge tone="neutral">Ready by {readyBy}</Badge>}
            {open && order.odosCollects && <Badge tone="accent">ODOS collects it</Badge>}
            {order.cancellationStatus === "requested" && <Badge tone="warning">Shopper asked to cancel</Badge>}
            {/* UX-021: "Bag 1 of 2" read as a packing instruction. The order
                has other sellers' packages too; this card is only yours. */}
            {order.packageCount > 1 && (
              <span className="text-xs text-muted" title="The shopper's order also has packages from other sellers.">
                Your part of a {order.packageCount}-shop order
              </span>
            )}
            <span className="ml-auto text-right">
              <span className="block font-semibold tabular-nums">{formatMoney(order.total)}</span>
              {receives !== null && receives !== order.total && (
                <span className="block text-xs text-muted tabular-nums">{formatMoney(receives)} to you</span>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Phones: 44px buttons, the next step stretched to fill the row so it is
          the obvious thumb target; from `sm` the compact desktop row. */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <ButtonLink
          href={`/seller/orders/${order.id}`}
          variant="ghost"
          size="sm"
          className="-ml-2 h-11 sm:ml-0 sm:h-9"
          aria-label={`View details of order ${order.number}`}
        >
          View details
          <ChevronRight className="size-4" aria-hidden />
        </ButtonLink>
        <div className="flex w-full items-center justify-end gap-2 sm:ml-auto sm:w-auto">
          {canCancelVendorOrder(order.status) && (
            <Button type="button" variant="ghost" size="sm" className="h-11 sm:h-9" onClick={onCancel} disabled={pending}>
              Cancel
            </Button>
          )}
          {order.needsCustomerCode && (
            <ButtonLink href={`/seller/orders/${order.id}`} size="sm" className="h-11 flex-1 whitespace-nowrap sm:h-9 sm:flex-none">
              Enter customer&apos;s code
            </ButtonLink>
          )}
          {nextLabel && (
            <Button
              type="button"
              size="sm"
              className="h-11 flex-1 whitespace-nowrap sm:h-9 sm:flex-none"
              onClick={onAdvance}
              disabled={pending}
              aria-busy={pending || undefined}
            >
              {pending ? "Updating…" : nextLabel}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

/** One counter in the summary strip. Clicking it opens the queue it belongs to. */
const Counter = CountCell;

export function VendorOrdersView() {
  const [queue, setQueue] = useState<VendorOrderQueue>("new");
  const [query, setQuery] = useState("");
  // The server searches, so wait for a pause in typing rather than asking per key.
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<VendorOrder | null>(null);
  /** The order whose "ready in" time is being asked. */
  const [timing, setTiming] = useState<VendorOrder | null>(null);

  const feed = useVendorOrdersFeed(queue, search);
  const summary = useVendorOrderSummary();
  // Every order, for the cancellation requests panel, which must see all of them.
  const allOrders = useVendorOrders();
  const advance = useAdvanceVendorOrder();

  const rows = useMemo(() => {
    const seen = new Set<string>();
    // A status change between two page loads can move an order across a page
    // boundary; never show it twice.
    return (feed.data?.pages ?? []).flat().filter((order) => (seen.has(order.id) ? false : (seen.add(order.id), true)));
  }, [feed.data]);

  const s = summary.data;
  const byStatus = s?.byStatus ?? {};

  const run = (order: VendorOrder, readyInMinutes?: number) => {
    const next = vendorNextStep(order);
    if (!next) return;
    setBusyId(order.id);
    advance.mutate(
      { orderId: order.id, status: next.status, readyInMinutes },
      {
        onSuccess: () =>
          toast.success(`Order ${order.number} is now ${vendorStatusLabel(next.status, isCollect(order.deliveryMethod)).toLowerCase()}`),
        onError: (error) => toast.error(error instanceof Error ? error.message : `We couldn't update order ${order.number}`),
        onSettled: () => {
          setBusyId(null);
          setTiming(null);
        },
      },
    );
  };

  const onAdvance = (order: VendorOrder) => (asksWhenReady(order) ? setTiming(order) : run(order));

  const switching = feed.isPlaceholderData;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders"
        description={
          s
            ? `${s.queues.new + s.queues.active} open of ${s.total} order${s.total === 1 ? "" : "s"} in all. Confirm and prepare them from here.`
            : "Confirm and prepare the orders customers have placed with your store."
        }
      />

      {s && (
        <CountStrip>
          <Counter
            icon={<ShoppingBag className="size-4" aria-hidden />}
            label="To confirm"
            value={byStatus.pending ?? 0}
            tone={(byStatus.pending ?? 0) > 0 ? "danger" : undefined}
            active={queue === "new"}
            onClick={() => setQueue("new")}
          />
          <Counter
            icon={<Boxes className="size-4" aria-hidden />}
            label="To prepare"
            value={(byStatus.confirmed ?? 0) + (byStatus.processing ?? 0)}
            onClick={() => setQueue((byStatus.processing ?? 0) > 0 ? "active" : "new")}
          />
          <Counter
            icon={<Package className="size-4" aria-hidden />}
            label="Ready to go"
            value={byStatus.ready ?? 0}
            tone={(byStatus.ready ?? 0) > 0 ? "warning" : undefined}
            active={queue === "active"}
            onClick={() => setQueue("active")}
          />
          <Counter
            icon={<Truck className="size-4" aria-hidden />}
            label="On the way"
            value={byStatus.out_for_delivery ?? 0}
            onClick={() => setQueue("active")}
          />
          <Counter
            icon={<Timer className="size-4" aria-hidden />}
            label={`Waiting over ${s.overdueMinutes} min`}
            value={s.overdue}
            tone={s.overdue > 0 ? "danger" : "success"}
          />
          <Counter
            icon={<CircleDollarSign className="size-4" aria-hidden />}
            label="Value still open"
            value={formatMoneyCompact(s.openValue)}
          />
        </CountStrip>
      )}

      <VendorCancellationRequests orders={allOrders.data ?? []} />

      {/* Stacked on phones and only sticky from `sm`: pinned, the two rows
          would take a sixth of a phone screen away from the orders. */}
      <div className="-mx-1 flex flex-col gap-2 bg-background/90 px-1 py-2 backdrop-blur sm:sticky sm:top-14 sm:z-20 sm:flex-row sm:items-center sm:gap-3">
        <SegmentedControl
          label="Order queue"
          value={queue}
          onChange={setQueue}
          className="self-start"
          options={VENDOR_ORDER_QUEUES.map((q) => ({ value: q.id, label: q.label, count: s?.queues[q.id] }))}
        />
        <div className="min-w-0 sm:flex-1">
          <SearchInput
            value={query}
            onChange={setQuery}
            label="Search orders"
            placeholder="Order number, customer or phone"
            icon={<Search className="size-4" aria-hidden />}
          />
        </div>
      </div>

      {queue !== "done" && rows.length > 1 && (
        <p className="flex items-center gap-2 text-[13px] text-muted">
          <PackageCheck className="size-3.5 shrink-0" aria-hidden />
          Oldest first, so the customer who has waited longest is at the top.
        </p>
      )}

      {feed.isError && rows.length === 0 ? (
        <QueryError title="We couldn't load your orders" error={feed.error} onRetry={() => feed.refetch()} />
      ) : feed.isPending ? (
        <SkeletonRows count={4} />
      ) : rows.length > 0 ? (
        <div className={cn("transition-opacity duration-200", switching && "opacity-60")} aria-busy={switching || undefined}>
          <ul className="space-y-3">
            {rows.map((order) => (
              <li key={order.id}>
                <OrderRow
                  order={order}
                  pending={busyId === order.id}
                  onAdvance={() => onAdvance(order)}
                  onCancel={() => setCancelling(order)}
                />
              </li>
            ))}
          </ul>
          <InfiniteSentinel
            hasMore={Boolean(feed.hasNextPage)}
            loading={feed.isFetchingNextPage}
            onLoadMore={() => feed.fetchNextPage()}
            endLabel={rows.length > 5 ? "That's every order in this queue." : undefined}
          />
        </div>
      ) : (
        <EmptyState
          icon={<PackageSearch className="size-10 text-muted" aria-hidden />}
          title={search ? "No orders match" : `No ${queue} orders`}
          description={
            search
              ? "Try a different order number, customer name or phone."
              : queue === "new"
                ? "New orders will appear here as soon as customers check out."
                : "Nothing in this queue right now."
          }
        />
      )}

      <ReadyInSheet order={timing} pending={advance.isPending} onChoose={(minutes) => timing && run(timing, minutes)} onClose={() => setTiming(null)} />
      <VendorCancelOrderDialog order={cancelling} open={cancelling !== null} onClose={() => setCancelling(null)} />
    </div>
  );
}
