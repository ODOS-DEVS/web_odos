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
import { PageHeader, SearchInput, SegmentedControl, SkeletonRows } from "@/components/vendor/vendor-ui";
import { cn } from "@/libs/cn";
import { formatDateTime, formatMoney, formatMoneyCompact } from "@/libs/format";
import {
  VENDOR_ORDER_QUEUES,
  VENDOR_ORDER_STATUS_LABELS,
  canCancelVendorOrder,
  formatVendorDeliveryMethod,
  formatVendorOrderWaitLabel,
  getVendorOrderNextActionLabel,
  getVendorOrderNextStatus,
  isVendorOrderOpen,
  isVendorOrderOverdue,
  type VendorOrderQueue,
} from "@/libs/vendor-orders";
import { formatAge } from "@/libs/vendor-insights";
import { useAdvanceVendorOrder, useVendorOrderSummary, useVendorOrders, useVendorOrdersFeed } from "@/hooks/use-vendor";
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
  const nextLabel = getVendorOrderNextActionLabel(order.status);
  const [primary, ...rest] = order.items;
  const extraQty = rest.reduce((sum, item) => sum + item.quantity, 0);
  const overdue = isVendorOrderOverdue(order);
  const open = isVendorOrderOpen(order.status);

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-surface p-4 sm:p-5",
        overdue ? "border-danger/40" : "border-line",
      )}
    >
      {overdue && <span className="absolute inset-y-0 left-0 w-1 bg-danger" aria-hidden />}
      <div className="flex items-start gap-4">
        <ItemStack items={order.items} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
            <Link href={`/seller/orders/${order.id}`} className="press group min-w-0">
              <h3 className="truncate font-semibold tracking-normal group-hover:text-accent">Order {order.number}</h3>
              <p className="mt-0.5 truncate text-sm text-muted">
                {order.buyerName}
                {order.address.city && (
                  <>
                    {" · "}
                    <MapPin className="inline size-3.5 -translate-y-px" aria-hidden /> {order.address.city}
                  </>
                )}
              </p>
            </Link>
            <div className="flex shrink-0 items-center gap-2">
              {open && (
                <span className="text-xs text-muted tabular-nums" title={`Placed ${formatDateTime(order.placedAt)}`}>
                  {formatAge(order.paidAt ?? order.placedAt)} ago
                </span>
              )}
              <VendorStatusBadge status={order.status} />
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
              {[primary.size && `Size ${primary.size}`, primary.color].filter(Boolean).join(" · ")}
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
              <Badge tone="neutral">Paid, then cancelled · refunded to the shopper</Badge>
            ) : order.paidAt ? (
              <Badge tone="success">Paid {formatDateTime(order.paidAt)}</Badge>
            ) : (
              <Badge tone="neutral">{order.paymentLabel ?? "Payment pending"}</Badge>
            )}
            {open && (
              <Badge tone="neutral">
                <Truck className="size-3.5" aria-hidden />
                {formatVendorDeliveryMethod(order.deliveryMethod)}
              </Badge>
            )}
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
              {order.netAmount !== null && order.netAmount !== order.total && (
                <span className="block text-xs text-muted tabular-nums">{formatMoney(order.netAmount)} to you</span>
              )}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <ButtonLink href={`/seller/orders/${order.id}`} variant="ghost" size="sm">
          View details
          <ChevronRight className="size-4" aria-hidden />
        </ButtonLink>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {canCancelVendorOrder(order.status) && (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={pending}>
              Cancel
            </Button>
          )}
          {nextLabel && (
            <Button type="button" size="sm" onClick={onAdvance} disabled={pending}>
              {pending ? "Updating…" : nextLabel}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

/** One counter in the summary strip. Clicking it opens the queue it belongs to. */
function Counter({
  icon,
  label,
  value,
  tone,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  tone?: "danger" | "warning" | "success";
  active?: boolean;
  onClick?: () => void;
}) {
  const color = tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : tone === "success" ? "text-success" : "";
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        "flex min-w-0 items-center gap-3 rounded-2xl border bg-surface p-3.5 text-left",
        active ? "border-foreground" : "border-line",
        onClick && "press hover:border-foreground/40",
      )}
    >
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-surface-muted", color || "text-muted")}>{icon}</span>
      <span className="min-w-0">
        <span className={cn("block text-lg leading-tight font-bold tabular-nums", color)}>{value}</span>
        <span className="block truncate text-xs text-muted">{label}</span>
      </span>
    </Tag>
  );
}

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

  const run = (order: VendorOrder, status: Parameters<typeof advance.mutate>[0]["status"], message: string) => {
    setBusyId(order.id);
    advance.mutate(
      { orderId: order.id, status },
      {
        onSuccess: () => toast.success(message),
        onError: (error) => toast.error(error instanceof Error ? error.message : `We couldn't update order ${order.number}`),
        onSettled: () => setBusyId(null),
      },
    );
  };

  const onAdvance = (order: VendorOrder) => {
    const next = getVendorOrderNextStatus(order.status);
    if (!next) return;
    run(order, next, `Order ${order.number} is now ${VENDOR_ORDER_STATUS_LABELS[next].toLowerCase()}`);
  };

  const switching = feed.isPlaceholderData;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders"
        description={
          s
            ? `${s.total} order${s.total === 1 ? "" : "s"} in all · ${s.queues.new + s.queues.active} still open`
            : "Confirm, prepare and dispatch the orders customers have placed with your store."
        }
      />

      {s && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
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
            label="Ready to dispatch"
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
        </div>
      )}

      <VendorCancellationRequests orders={allOrders.data ?? []} />

      <div className="sticky top-16 z-20 -mx-1 flex flex-wrap items-center gap-3 bg-background/90 px-1 py-2 backdrop-blur">
        <SegmentedControl
          label="Order queue"
          value={queue}
          onChange={setQueue}
          options={VENDOR_ORDER_QUEUES.map((q) => ({ value: q.id, label: q.label, count: s?.queues[q.id] }))}
        />
        <SearchInput
          value={query}
          onChange={setQuery}
          label="Search orders"
          placeholder="Search by order number, customer or phone"
          icon={<Search className="size-4" aria-hidden />}
        />
      </div>

      {queue !== "done" && rows.length > 1 && (
        <p className="flex items-center gap-2 text-xs text-muted">
          <PackageCheck className="size-3.5" aria-hidden />
          Oldest first, so the customer who has waited longest is at the top.
        </p>
      )}

      {feed.isError && rows.length === 0 ? (
        <QueryError title="We couldn't load your orders" error={feed.error} onRetry={() => feed.refetch()} />
      ) : feed.isPending ? (
        <SkeletonRows count={4} />
      ) : rows.length > 0 ? (
        <div className={cn("transition-opacity duration-200", switching && "opacity-60")} aria-busy={switching || undefined}>
          <ul className="space-y-4">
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

      <VendorCancelOrderDialog order={cancelling} open={cancelling !== null} onClose={() => setCancelling(null)} />
    </div>
  );
}
