"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Boxes,
  CalendarClock,
  CalendarPlus,
  CircleDollarSign,
  Clock,
  MessageSquareQuote,
  PackageX,
  PlayCircle,
  Receipt,
  ShoppingBag,
  Star,
  TriangleAlert,
  Users,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { VendorStatusBadge } from "@/components/vendor/vendor-status-badge";
import { TrendChart } from "@/components/vendor/charts/trend-chart";
import { PageHeader, Panel, PanelHeader, SegmentedControl, StatCard, StatGridSkeleton } from "@/components/vendor/vendor-ui";
import { formatDate, formatDateTime, formatMoney, formatMoneyCompact } from "@/libs/format";
import { countVendorOrdersByQueue, filterVendorOrdersByQueue } from "@/libs/vendor-orders";
import { BOOKING_STATUS_LABELS, quotationStatusLabel } from "@/libs/service-bookings";
import { listingHealth, quotationQueues, serviceQueues, upcomingBookings } from "@/libs/vendor-overview";
import { useVendorAnalytics, useVendorDashboard, useVendorOrders, useVendorStore } from "@/hooks/use-vendor";
import { useVendorWallet } from "@/hooks/use-vendor-ops";
import { useMyServices, useProviderBookings, useProviderQuotations } from "@/hooks/use-services";
import type { VendorAnalyticsPeriod } from "@/types/vendor";

const PERIODS: { value: VendorAnalyticsPeriod; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** A thing the vendor should go and do, shown only when the count is non-zero. */
function ActionRow({ href, icon, label, count, tone }: { href: string; icon: React.ReactNode; label: string; count: number; tone: "danger" | "warning" | "accent" }) {
  const ring = { danger: "text-danger bg-danger-soft", warning: "text-warning bg-warning-soft", accent: "text-accent bg-accent-soft" }[tone];
  return (
    <Link href={href} className="press flex items-center gap-3 px-5 py-3.5 hover:bg-surface-muted">
      <span className={`grid size-9 shrink-0 place-items-center rounded-full ${ring}`}>{icon}</span>
      <span className="min-w-0 flex-1 text-sm font-medium">{label}</span>
      <span className="shrink-0 text-sm font-bold tabular-nums">{count}</span>
      <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
    </Link>
  );
}

/** One line of a figures panel, red or amber when the number is a problem. */
function StatLine({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "danger" | "warning" }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`text-sm font-semibold tabular-nums ${tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : ""}`}>
        {value}
      </dd>
    </div>
  );
}

export function VendorDashboardView() {
  const [period, setPeriod] = useState<VendorAnalyticsPeriod>("30d");
  const [metric, setMetric] = useState<"sales" | "orders">("sales");

  const storeQuery = useVendorStore();
  // Until the store answers, assume products: that is what every shop was
  // before business types existed, and it is the column's own default.
  const offerings = storeQuery.data?.offerings?.length ? storeQuery.data.offerings : ["products"];
  const sellsProducts = offerings.includes("products");
  const offersServices = offerings.includes("services");

  const dashboard = useVendorDashboard();
  // The wallet's own split, so this card never says money is free to
  // withdraw while the wallet says it is held (UX-037, D14).
  const wallet = useVendorWallet();
  const analytics = useVendorAnalytics(period);
  const ordersQuery = useVendorOrders();

  // Asking for a provider store this shop does not have only earns a 403.
  const servicesQuery = useMyServices(offersServices);
  const bookingsQuery = useProviderBookings(offersServices);
  const quotationsQuery = useProviderQuotations(offersServices);

  if (dashboard.isError) {
    return <QueryError title="We couldn't load your dashboard" error={dashboard.error} onRetry={() => dashboard.refetch()} />;
  }

  const d = dashboard.data;
  const orders = ordersQuery.data ?? [];
  const queues = countVendorOrdersByQueue(orders);
  const recent = filterVendorOrdersByQueue(orders, "new").slice(0, 5);

  const bookings = serviceQueues(bookingsQuery.data ?? []);
  const quotes = quotationQueues(quotationsQuery.data ?? []);
  const listings = listingHealth(servicesQuery.data ?? []);
  const diary = upcomingBookings(bookingsQuery.data ?? []).slice(0, 5);
  const needsPricing = (quotationsQuery.data ?? []).filter((quote) => quote.status === "requested").slice(0, 5);

  const productActions = sellsProducts && d
    ? [
        { href: "/seller/orders", icon: <ShoppingBag className="size-4" aria-hidden />, label: "Orders awaiting confirmation", count: d.pendingOrders, tone: "danger" as const },
        { href: "/seller/orders", icon: <Boxes className="size-4" aria-hidden />, label: "Orders being prepared", count: d.processingOrders, tone: "accent" as const },
        { href: "/seller/inventory", icon: <PackageX className="size-4" aria-hidden />, label: "Products out of stock", count: d.outOfStockCount, tone: "danger" as const },
        { href: "/seller/inventory", icon: <TriangleAlert className="size-4" aria-hidden />, label: "Products running low", count: d.lowStockCount, tone: "warning" as const },
      ]
    : [];

  const serviceActions = offersServices
    ? [
        { href: "/seller/bookings", icon: <CalendarClock className="size-4" aria-hidden />, label: "Bookings waiting on your answer", count: bookings.awaitingResponse, tone: "danger" as const },
        { href: "/seller/bookings", icon: <MessageSquareQuote className="size-4" aria-hidden />, label: "Quote requests to price", count: quotes.awaitingPrice, tone: "danger" as const },
        { href: "/seller/bookings", icon: <Clock className="size-4" aria-hidden />, label: "Accepted, awaiting payment", count: bookings.awaitingPayment, tone: "warning" as const },
        { href: "/seller/bookings", icon: <PlayCircle className="size-4" aria-hidden />, label: "Jobs in progress", count: bookings.inProgress, tone: "accent" as const },
        { href: "/seller/services", icon: <TriangleAlert className="size-4" aria-hidden />, label: "Listings needing changes", count: listings.needsChanges, tone: "warning" as const },
      ]
    : [];

  const actions = [...productActions, ...serviceActions].filter((action) => action.count > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={d ? d.storeName : "Your store"}
        description={`${greeting()} — here's how your business is doing.`}
        actions={
          <>
            {d?.isOnVacation && <Badge tone="warning">Vacation mode on</Badge>}
            {offersServices && (
              <ButtonLink href="/seller/services" size="sm" variant={sellsProducts ? "outline" : "primary"}>
                Add service
              </ButtonLink>
            )}
            {sellsProducts && (
              <ButtonLink href="/seller/products/new" size="sm">
                Add product
              </ButtonLink>
            )}
          </>
        }
      />

      {/* The only route into services for a shop that sells products.
          The nav deliberately hides the Services group until a vendor offers
          them, so without this there is nothing anywhere pointing at the
          opt-in -- which is how it came to be unreachable in the first
          place. Shown once, quietly, and gone for good once services are on. */}
      {sellsProducts && !offersServices && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-line bg-surface px-4 py-3">
          <Wrench className="size-4 shrink-0 text-muted" aria-hidden />
          <p className="text-sm text-muted">
            Do you also offer services? Take bookings alongside your products.
          </p>
          <Link
            href="/seller/services"
            className="press ml-auto text-sm font-medium text-accent hover:underline"
          >
            Switch services on
          </Link>
        </div>
      )}

      {dashboard.isPending || !d ? (
        <StatGridSkeleton />
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {sellsProducts ? (
            <StatCard
              label="Total sales"
              value={formatMoneyCompact(d.totalSales)}
              hint={`${formatMoneyCompact(d.todaySales)} today`}
              icon={<CircleDollarSign className="size-4" aria-hidden />}
            />
          ) : (
            /* `total_sales` counts product orders only, so it would read as a
               flat zero here. Lifetime earnings is the wallet's own figure and
               booking payouts are credited to it. */
            <StatCard
              label="Lifetime earnings"
              value={formatMoneyCompact(d.lifetimeEarnings)}
              hint="Paid out and in your balance"
              icon={<CircleDollarSign className="size-4" aria-hidden />}
            />
          )}
          <StatCard
            label="Ready to withdraw"
            value={wallet.data ? formatMoneyCompact(wallet.data.withdrawableBalance) : "…"}
            hint={
              !wallet.data
                ? "Checking your wallet"
                : wallet.data.heldBalance > 0
                  ? `+ ${formatMoneyCompact(wallet.data.heldBalance)} on hold until return windows close`
                  : wallet.data.pendingWithdrawalBalance > 0
                    ? `${formatMoneyCompact(wallet.data.pendingWithdrawalBalance)} pending payout`
                    : "Nothing on hold"
            }
            icon={<Receipt className="size-4" aria-hidden />}
            tone="success"
          />
          {sellsProducts && (
            <StatCard
              label="Orders to action"
              value={queues.new}
              hint={`${d.completedOrders} completed all time`}
              icon={<ShoppingBag className="size-4" aria-hidden />}
              tone={queues.new > 0 ? "danger" : "default"}
            />
          )}
          {offersServices && (
            <StatCard
              label="Work on your books"
              value={bookings.open}
              hint={bookings.awaitingResponse > 0 ? `${bookings.awaitingResponse} waiting on you` : `${bookings.completed} completed all time`}
              icon={<CalendarClock className="size-4" aria-hidden />}
              tone={bookings.awaitingResponse > 0 ? "danger" : "default"}
            />
          )}
          {sellsProducts ? (
            <StatCard
              label="Customers"
              value={d.customerCount}
              hint={d.avgRating ? `${d.avgRating.toFixed(1)}★ from ${d.reviewCount} reviews` : "No reviews yet"}
              icon={<Users className="size-4" aria-hidden />}
            />
          ) : (
            /* `customer_count` is built from product orders too. A provider's
               own listings carry their rating, so show that instead. */
            <StatCard
              label="Live listings"
              value={listings.live}
              hint={listings.rating !== null ? `${listings.rating.toFixed(1)}★ from ${listings.reviewCount} reviews` : "No reviews yet"}
              icon={<Wrench className="size-4" aria-hidden />}
            />
          )}
        </div>
      )}

      {/* The revenue trend is built from product orders. Drawing it for a
          services-only shop would be a flat zero line reading as "you earned
          nothing" to someone who may have worked all month. */}
      {sellsProducts && (
        <Panel>
          <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold">{metric === "sales" ? "Revenue" : "Orders"} trend</h3>
              {analytics.data && (
                <p className="mt-0.5 text-xs text-muted">
                  {metric === "sales"
                    ? `${formatMoney(analytics.data.periodSales)} over ${period.replace("d", " days")}`
                    : `${analytics.data.periodOrders} orders over ${period.replace("d", " days")}`}
                  {offersServices && " · product orders only"}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                label="Metric"
                value={metric}
                onChange={setMetric}
                options={[
                  { value: "sales", label: "Revenue" },
                  { value: "orders", label: "Orders" },
                ]}
              />
              <SegmentedControl label="Period" value={period} onChange={setPeriod} options={PERIODS} />
            </div>
          </div>
          <div className="p-5">
            {analytics.isPending ? (
              <div className="h-56 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
            ) : analytics.isError ? (
              <QueryError title="We couldn't load your sales" error={analytics.error} onRetry={() => analytics.refetch()} />
            ) : (
              <TrendChart points={analytics.data?.dailyPoints ?? []} metric={metric} />
            )}
          </div>
        </Panel>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Needs your attention" />
          {actions.length > 0 ? (
            <div className="divide-y divide-line">
              {actions.map((action) => (
                <ActionRow key={action.label} {...action} />
              ))}
            </div>
          ) : (
            <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted">
              <BadgeCheck className="size-4 text-success" aria-hidden />
              Nothing needs you right now. Your store is all caught up.
            </p>
          )}
        </Panel>

        {sellsProducts && (
          <Panel>
            <PanelHeader
              title="Catalogue health"
              action={
                <Link href="/seller/products" className="press text-xs font-medium text-accent">
                  Manage
                </Link>
              }
            />
            {d && (
              <dl className="divide-y divide-line">
                <StatLine label="Total products" value={d.totalProducts} />
                <StatLine label="Active and visible" value={d.activeProducts} />
                <StatLine label="Running low" value={d.lowStockCount} tone={d.lowStockCount > 0 ? "warning" : undefined} />
                <StatLine label="Out of stock" value={d.outOfStockCount} tone={d.outOfStockCount > 0 ? "danger" : undefined} />
                <StatLine label="Active vouchers" value={d.activeVoucherCount} />
              </dl>
            )}
          </Panel>
        )}

        {offersServices && (
          <Panel>
            <PanelHeader
              title="Listing health"
              action={
                <Link href="/seller/services" className="press text-xs font-medium text-accent">
                  Manage
                </Link>
              }
            />
            {servicesQuery.isPending ? (
              <div className="space-y-3 p-5" aria-busy="true">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="h-4 animate-pulse rounded bg-surface-muted" />
                ))}
              </div>
            ) : listings.total === 0 ? (
              <p className="px-5 py-6 text-sm text-muted">
                You haven&apos;t listed any work yet.{" "}
                <Link href="/seller/services" className="font-medium text-accent hover:underline">
                  Add your first service
                </Link>{" "}
                and an admin will review it before it goes live.
              </p>
            ) : (
              <dl className="divide-y divide-line">
                <StatLine label="Total listings" value={listings.total} />
                <StatLine label="Live on the storefront" value={listings.live} />
                <StatLine label="Waiting on review" value={listings.inReview} tone={listings.inReview > 0 ? "warning" : undefined} />
                <StatLine label="Needs changes" value={listings.needsChanges} tone={listings.needsChanges > 0 ? "danger" : undefined} />
                <StatLine label="Paused" value={listings.paused} />
              </dl>
            )}
          </Panel>
        )}
      </div>

      {sellsProducts && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel>
            <PanelHeader
              title="New orders"
              action={
                <Link href="/seller/orders" className="press text-xs font-medium text-accent">
                  View all
                </Link>
              }
            />
            {recent.length > 0 ? (
              <ul className="divide-y divide-line">
                {recent.map((order) => (
                  <li key={order.id}>
                    <Link href={`/seller/orders/${order.id}`} className="press flex items-center gap-3 px-5 py-3.5 hover:bg-surface-muted">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {order.number} · {order.buyerName}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">{formatDate(order.placedAt)}</p>
                      </div>
                      <VendorStatusBadge status={order.status} />
                      <span className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(order.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">No new orders waiting. They&apos;ll appear here as customers check out.</p>
            )}
          </Panel>

          <Panel>
            <PanelHeader
              title="Best sellers"
              action={
                <Link href="/seller/analytics" className="press text-xs font-medium text-accent">
                  Analytics
                </Link>
              }
            />
            {analytics.data?.topProducts.length ? (
              <ul className="divide-y divide-line">
                {analytics.data.topProducts.slice(0, 5).map((product) => (
                  <li key={product.productId} className="flex items-center gap-3 px-5 py-3.5">
                    <Media src={product.imageUrl} name={product.name} sizes="36px" className="size-9 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{product.name}</p>
                      <p className="mt-0.5 text-xs text-muted">{product.unitsSold} sold</p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(product.revenue)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted">
                <Star className="size-4" aria-hidden />
                No sales in this period yet.
              </p>
            )}
          </Panel>
        </div>
      )}

      {offersServices && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel>
            <PanelHeader
              title="Coming up"
              action={
                <Link href="/seller/bookings" className="press text-xs font-medium text-accent">
                  All bookings
                </Link>
              }
            />
            {diary.length > 0 ? (
              <ul className="divide-y divide-line">
                {diary.map((booking) => (
                  <li key={booking.id} className="flex items-center gap-3 px-5 py-3.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                      <CalendarPlus className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        <time dateTime={booking.scheduledStartAt!}>{formatDateTime(booking.scheduledStartAt!)}</time>
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {booking.bookingNumber}
                        {booking.locationCity ? ` · ${booking.locationCity}` : ""} · {BOOKING_STATUS_LABELS[booking.status]}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(booking.totalAmount)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">
                Nothing in the diary. Confirmed bookings with a date show up here, soonest first.
              </p>
            )}
          </Panel>

          <Panel>
            <PanelHeader
              title="Quote requests"
              action={
                <Link href="/seller/bookings" className="press text-xs font-medium text-accent">
                  View all
                </Link>
              }
            />
            {needsPricing.length > 0 ? (
              <ul className="divide-y divide-line">
                {needsPricing.map((quote) => (
                  <li key={quote.id} className="px-5 py-3.5">
                    <div className="flex items-start gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-warning-soft text-warning">
                        <MessageSquareQuote className="size-4" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{quote.reference}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted">{quote.customerBrief}</p>
                      </div>
                      <Badge tone="warning">{quotationStatusLabel(quote.status)}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">
                {quotes.awaitingCustomer > 0
                  ? `No new requests. ${quotes.awaitingCustomer} quote${quotes.awaitingCustomer === 1 ? " is" : "s are"} with customers awaiting a reply.`
                  : "No one is waiting on a price from you."}
              </p>
            )}
          </Panel>
        </div>
      )}

      {d && d.totalCommission > 0 && (
        <p className="flex items-center gap-2 text-xs text-muted">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          {formatMoney(d.totalCommission)} of platform commission has been deducted from your lifetime earnings of{" "}
          {formatMoney(d.lifetimeEarnings)}.
        </p>
      )}
    </div>
  );
}
