"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, MapPin, Phone, Search, Users } from "lucide-react";
import { VendorStatusBadge } from "@/components/vendor/vendor-status-badge";
import { isCollect } from "@/libs/order-arrival";
import { SearchInput } from "@/components/vendor/vendor-ui";
import { VendorSheet } from "@/components/vendor/vendor-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { useVendorCustomers, useVendorOrders } from "@/hooks/use-vendor";
import { useVendorReveal } from "@/hooks/use-vendor-reveal";
import { formatDate, formatMoney } from "@/libs/format";
import type { VendorCustomer as VendorCustomerRow, VendorOrder } from "@/types/vendor";

const STEP = 12;

/**
 * The roster comes aggregated from `/vendor/customers` (spend and counts are the server's, not a
 * local sum). There is no customer→orders endpoint, so the "recent orders" panel matches the order
 * list on name and phone, and the address is taken from the most recent of those.
 */
type VendorCustomer = VendorCustomerRow & {
  address: VendorOrder["address"] | null;
  orders: VendorOrder[];
};

function withOrders(customers: VendorCustomerRow[], orders: VendorOrder[]): VendorCustomer[] {
  return customers
    .map((customer) => {
      const mine = orders
        .filter((o) => o.buyerName === customer.name && (!customer.phone || o.buyerPhone === customer.phone))
        .sort((a, b) => Date.parse(b.placedAt) - Date.parse(a.placedAt));
      return { ...customer, orders: mine, address: mine[0]?.address ?? null };
    })
    .sort((a, b) => b.totalSpent - a.totalSpent);
}

function CustomerRow({ customer, onSelect }: { customer: VendorCustomer; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-haspopup="dialog"
      className="press flex w-full items-center gap-3 rounded-xl border border-line bg-surface p-4 text-left hover:border-foreground/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
    >
      <Media src={null} name={customer.name} sizes="48px" className="size-12 shrink-0 rounded-full" />

      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{customer.name}</p>
        <p className="mt-0.5 truncate text-[13px] text-muted">{customer.phone ?? "No phone on file"}</p>
        <p className="mt-0.5 text-[13px] text-muted">
          {customer.orderCount} {customer.orderCount === 1 ? "order" : "orders"}
          {customer.lastOrderAt && (
            <>
              {", last on "}
              <time dateTime={customer.lastOrderAt}>{formatDate(customer.lastOrderAt)}</time>
            </>
          )}
        </p>
      </div>

      <p className="shrink-0 font-semibold tabular-nums">{formatMoney(customer.totalSpent)}</p>
    </button>
  );
}

function CustomerDetails({ customer, ordersLoaded }: { customer: VendorCustomer; ordersLoaded: boolean }) {
  const averageOrder = customer.orderCount > 0 ? customer.totalSpent / customer.orderCount : 0;
  const orders = customer.orders;

  return (
    <div>
      <div className="flex items-center gap-3">
        <Media src={null} name={customer.name} sizes="56px" className="size-14 shrink-0 rounded-full" />
        <div className="min-w-0">
          <p className="truncate font-semibold tracking-normal">{customer.name}</p>
          <p className="truncate text-sm text-muted">{customer.phone ?? "No phone on file"}</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line">
        <div className="bg-surface p-3.5">
          <p className="text-[13px] text-muted">Orders</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{customer.orderCount}</p>
        </div>
        <div className="bg-surface p-3.5">
          <p className="text-[13px] text-muted">Lifetime spent</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{formatMoney(customer.totalSpent)}</p>
        </div>
        <div className="bg-surface p-3.5">
          <p className="text-[13px] text-muted">Average order</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{formatMoney(averageOrder)}</p>
        </div>
        <div className="bg-surface p-3.5">
          <p className="text-[13px] text-muted">Last order</p>
          <p className="mt-1 text-sm font-semibold">{customer.lastOrderAt ? formatDate(customer.lastOrderAt) : "—"}</p>
        </div>
      </div>

      <section className="mt-6">
        <h3 className="mb-2 text-sm font-semibold tracking-normal">Contact</h3>
        <div className="space-y-2 text-sm">
          {/* The roster has no email; this row used to repeat the phone under a mail icon. */}
          {customer.phone ? (
            <a
              href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`}
              aria-label={`Call ${customer.name} on ${customer.phone}`}
              className="press flex min-h-11 w-fit items-center gap-2 rounded-md text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              <Phone className="size-4 shrink-0" aria-hidden />
              {customer.phone}
            </a>
          ) : (
            <p className="flex items-center gap-2 text-muted">
              <Phone className="size-4 shrink-0" aria-hidden />
              No phone on file
            </p>
          )}
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
            <span className="min-w-0 break-words">
              {customer.address?.street ?? "No address on file"}
              <br />
              {[customer.address?.city, customer.address?.region].filter(Boolean).join(", ")}
            </span>
          </p>
        </div>
      </section>

      <section className="mt-6">
        <h3 className="mb-2 text-sm font-semibold tracking-normal">Recent orders</h3>
        <ul className="space-y-2">
          {orders.map((order) => (
            <li key={order.id}>
              <Link
                href={`/seller/orders/${order.id}`}
                className="press flex items-center gap-3 rounded-lg border border-line bg-surface p-3.5 text-sm hover:border-foreground/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{order.number}</p>
                  <p className="mt-0.5 text-[13px] text-muted">{formatDate(order.placedAt)}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2.5">
                  <VendorStatusBadge status={order.status} deliveryStatus={order.deliveryStatus} collecting={isCollect(order.deliveryMethod)} />
                  <p className="font-semibold tabular-nums">{formatMoney(order.total)}</p>
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        {orders.length === 0 && (
          <p className="text-sm text-muted">
            {ordersLoaded ? "No orders from this customer in your recent list." : "Their orders haven’t loaded yet."}
          </p>
        )}
      </section>
    </div>
  );
}

export function VendorCustomersTab() {
  const roster = useVendorCustomers();
  const orders = useVendorOrders();
  const customers = useMemo(() => withOrders(roster.data ?? [], orders.data ?? []), [roster.data, orders.data]);

  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (customer) => customer.name.toLowerCase().includes(q) || (customer.phone ?? "").toLowerCase().includes(q),
    );
  }, [customers, query]);

  // A screenful at a time as the vendor scrolls; back to the top on a new search.
  const reveal = useVendorReveal(rows.length, STEP, query);
  const pageRows = rows.slice(0, reveal.count);
  const selectedCustomer = customers.find((customer) => customer.key === selectedKey) ?? null;

  if (!roster.data) {
    return roster.isError ? (
      <QueryError error={roster.error} onRetry={() => roster.refetch()} title="We couldn’t load your customers" />
    ) : (
      <div className="space-y-3" aria-busy="true" aria-label="Loading your customers">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-xl bg-surface-muted" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SearchInput
        value={query}
        onChange={setQuery}
        label="Search customers"
        placeholder="Search by name or phone"
        icon={<Search className="size-4" aria-hidden />}
      />

      {rows.length > 0 ? (
        <>
          <ul className="space-y-3">
            {pageRows.map((customer) => (
              <li key={customer.key}>
                <CustomerRow customer={customer} onSelect={() => setSelectedKey(customer.key)} />
              </li>
            ))}
          </ul>
          <InfiniteSentinel {...reveal.sentinel} endLabel={rows.length > STEP ? `All ${rows.length} customers shown.` : undefined} />
        </>
      ) : (
        // UX-011: "No customers match" was shown before anything was searched.
        query.trim() ? (
          <EmptyState icon={<Users className="size-10 text-muted" aria-hidden />} title="No customers match" description="Try a different search term." />
        ) : (
          <EmptyState
            icon={<Users className="size-10 text-muted" aria-hidden />}
            title="No customers yet"
            description="Everyone who orders from your shop will be listed here, with what they bought and how to reach them."
          />
        )
      )}

      <VendorSheet open={selectedCustomer !== null} onClose={() => setSelectedKey(null)} title={selectedCustomer?.name ?? "Customer"}>
        {selectedCustomer && <CustomerDetails customer={selectedCustomer} ordersLoaded={orders.data !== undefined} />}
      </VendorSheet>
    </div>
  );
}
