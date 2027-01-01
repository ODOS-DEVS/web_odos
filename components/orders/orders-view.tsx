"use client";

import { useCallback, useState, type CSSProperties } from "react";
import { PackageOpen } from "lucide-react";
import { RequireLogin } from "@/components/auth/require-login";
import { FilterChip } from "@/components/product/filter-chip";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { QueryError } from "@/components/ui/query-error";
import { useOrders } from "@/hooks/use-orders";
import { isOrderDelivered, isOrderLive } from "@/libs/order-state";
import { OrderCard } from "./order-card";

const TABS = [
  { value: undefined, label: "All", href: "/orders" },
  { value: "active", label: "In progress", href: "/orders?status=active" },
  { value: "delivered", label: "Delivered", href: "/orders?status=delivered" },
] as const;

const ORDERS_PER_BATCH = 8;

function OrdersList({ status }: { status?: string }) {
  const orders = useOrders();
  // The API returns every order at once, so they are revealed a batch at a time as the
  // shopper scrolls rather than paged behind buttons.
  const [revealed, setRevealed] = useState(ORDERS_PER_BATCH);
  const showMore = useCallback(() => setRevealed((current) => current + ORDERS_PER_BATCH), []);

  if (orders.isPending) {
    return (
      <div className="mt-6 space-y-4" aria-busy="true" aria-label="Loading orders">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl bg-surface-muted" />
        ))}
      </div>
    );
  }
  if (orders.isError) return <div className="mt-6"><QueryError error={orders.error} onRetry={() => orders.refetch()} title="We couldn’t load your orders" /></div>;

  const rows = (orders.data ?? []).filter((order) =>
    status === "active" ? isOrderLive(order) : status === "delivered" ? isOrderDelivered(order) : true,
  );
  const visibleRows = rows.slice(0, revealed);

  return rows.length > 0 ? (
    <>
      <ul className="mt-6 space-y-4" aria-label="Orders">
        {visibleRows.map((order, index) => (
          <li
            key={order.id}
            className="rise-in"
            // Stagger only within the batch just revealed, so a new batch does not wait behind old ones.
            style={{ "--i": Math.min(index % ORDERS_PER_BATCH, 8) } as CSSProperties}
          >
            <OrderCard order={order} />
          </li>
        ))}
      </ul>
      <InfiniteSentinel
        hasMore={revealed < rows.length}
        loading={false}
        onLoadMore={showMore}
        endLabel={rows.length > ORDERS_PER_BATCH ? "That’s every order" : undefined}
      />
    </>
  ) : (
    <EmptyState
      icon={<PackageOpen className="size-10 text-muted" aria-hidden />}
      title="No orders here yet"
      className="mt-6"
      action={<ButtonLink href="/products">Start shopping</ButtonLink>}
    />
  );
}

export function OrdersView({ status }: { status?: string }) {
  return (
    <Container className="max-w-4xl py-8 sm:py-12">
      <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Your orders</h1>
      <p className="mt-2 text-muted">Track each vendor’s package from one place.</p>

      <RequireLogin next="/orders" message="Log in to see your orders and track every delivery.">
        <div className="mt-8 flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <FilterChip key={tab.label} href={tab.href} active={status === tab.value}>
              {tab.label}
            </FilterChip>
          ))}
        </div>
        <OrdersList key={status ?? "all"} status={status} />
      </RequireLogin>
    </Container>
  );
}
