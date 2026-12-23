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
  ExternalLink,
  Gauge,
  MessageSquareQuote,
  Package,
  PackageX,
  PlayCircle,
  Receipt,
  ShoppingBag,
  Star,
  Tag,
  Timer,
  TriangleAlert,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { VendorStatusBadge } from "@/components/vendor/vendor-status-badge";
import { TrendChart } from "@/components/vendor/charts/trend-chart";
import {
  DeltaChip,
  KpiGridSkeleton,
  KpiTile,
  StaleArea,
  StatusPipeline,
  UpdatingHint,
} from "@/components/vendor/insights/insight-ui";
import { Panel, PanelHeader, SegmentedControl } from "@/components/vendor/vendor-ui";
import { formatDateTime, formatMoney, formatMoneyCompact } from "@/libs/format";
import { formatVendorOrderWaitLabel, isVendorOrderOverdue } from "@/libs/vendor-orders";
import { formatMinutes, formatShare, lastDays } from "@/libs/vendor-insights";
import { BOOKING_STATUS_LABELS, quotationStatusLabel } from "@/libs/service-bookings";
import { listingHealth, quotationQueues, serviceQueues, upcomingBookings } from "@/libs/vendor-overview";
import {
  useVendorAnalytics,
  useVendorDashboard,
  useVendorInsights,
  useVendorOrderSummary,
  useVendorOrdersFeed,
  useVendorProducts,
  useVendorStore,
} from "@/hooks/use-vendor";
import { isLowStock, isOutOfStock } from "@/hooks/use-vendor-portal";
import { useVendorWallet } from "@/hooks/use-vendor-ops";
import { useMyServices, useProviderBookings, useProviderQuotations } from "@/hooks/use-services";
import type { VendorAnalyticsPeriod } from "@/types/vendor";

const PERIODS: { value: VendorAnalyticsPeriod; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
];

const PERIOD_WORDS: Record<VendorAnalyticsPeriod, string> = { "7d": "7 days", "30d": "30 days", "90d": "90 days" };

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

function QuickAction({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      href={href}
      className="press flex min-w-0 items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-3 text-sm font-medium hover:border-foreground/30"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">{icon}</span>
      <span className="truncate">{label}</span>
    </Link>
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
  // Both keep the previous window on screen while a new one loads (see the
  // hooks), so the period switch below dims these cards instead of blanking
  // the page back to skeletons.
  const analytics = useVendorAnalytics(period);
  const insights = useVendorInsights(period);
  const summary = useVendorOrderSummary();
  const newOrders = useVendorOrdersFeed("new", "");
  const products = useVendorProducts();

  // Asking for a provider store this shop does not have only earns a 403.
  const servicesQuery = useMyServices(offersServices);
  const bookingsQuery = useProviderBookings(offersServices);
  const quotationsQuery = useProviderQuotations(offersServices);

  if (dashboard.isError) {
    return <QueryError title="We couldn't load your dashboard" error={dashboard.error} onRetry={() => dashboard.refetch()} />;
  }

  const d = dashboard.data;
  const a = analytics.data;
  const i = insights.data;
  const s = summary.data;
  const switching = analytics.isPlaceholderData || insights.isPlaceholderData;
  const words = PERIOD_WORDS[period];
  const recent = (newOrders.data?.pages ?? []).flat().slice(0, 5);
  const points = a?.dailyPoints ?? [];

  const bookings = serviceQueues(bookingsQuery.data ?? []);
  const quotes = quotationQueues(quotationsQuery.data ?? []);
  const listings = listingHealth(servicesQuery.data ?? []);
  const diary = upcomingBookings(bookingsQuery.data ?? []).slice(0, 5);
  const needsPricing = (quotationsQuery.data ?? []).filter((quote) => quote.status === "requested").slice(0, 5);

  // Products that need stock, emptiest first, so the fix is one tap away.
  const restock = (products.data ?? [])
    .filter((p) => p.status !== "suspended" && (isOutOfStock(p.stock) || isLowStock(p.stock)))
    .sort((x, y) => x.stock - y.stock)
    .slice(0, 5);

  const productActions = sellsProducts && d
    ? [
        { href: "/seller/orders", icon: <ShoppingBag className="size-4" aria-hidden />, label: "Orders awaiting confirmation", count: s?.byStatus.pending ?? d.pendingOrders, tone: "danger" as const },
        { href: "/seller/orders", icon: <Timer className="size-4" aria-hidden />, label: `Open orders waiting over ${s?.overdueMinutes ?? 45} minutes`, count: s?.overdue ?? 0, tone: "danger" as const },
        { href: "/seller/orders", icon: <MessageSquareQuote className="size-4" aria-hidden />, label: "Cancellation requests to answer", count: s?.cancellationRequests ?? 0, tone: "warning" as const },
        { href: "/seller/orders", icon: <Boxes className="size-4" aria-hidden />, label: "Orders being prepared", count: d.processingOrders, tone: "accent" as const },
        { href: "/seller/orders", icon: <Package className="size-4" aria-hidden />, label: "Packed and ready to dispatch", count: s?.byStatus.ready ?? 0, tone: "accent" as const },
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
  const today = lastDays(points, 1);
  const storeSlug = storeQuery.data?.slug;

  return (
    <div className="space-y-6">
      {/* Hero: who, how today is going, and the window everything below follows. */}
      <section className="relative overflow-clip rounded-3xl border border-line bg-surface p-5 sm:p-7">
        <div
          className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-accent-soft opacity-70 blur-3xl"
          aria-hidden
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-sm text-muted">{greeting()}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h2 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">{d ? d.storeName : "Your store"}</h2>
              {d?.isOnVacation && <Badge tone="warning">Vacation mode on</Badge>}
            </div>
            {sellsProducts && a && (
              <p className="mt-2 text-sm text-muted">
                <span className="font-semibold text-foreground tabular-nums">{formatMoney(a.todaySales)}</span> today from{" "}
                <span className="font-semibold text-foreground tabular-nums">{a.todayOrders}</span> order{a.todayOrders === 1 ? "" : "s"}
                {a.weekOrders > 0 && (
                  <>
                    {" · "}
                    <span className="tabular-nums">{formatMoneyCompact(a.weekSales)}</span> this week
                  </>
                )}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <UpdatingHint active={switching} />
            <SegmentedControl label="Period" value={period} onChange={setPeriod} options={PERIODS} />
          </div>
        </div>

        <div className="relative mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {sellsProducts && <QuickAction href="/seller/products/new" icon={<Package className="size-4" aria-hidden />} label="Add product" />}
          {offersServices && <QuickAction href="/seller/services" icon={<Wrench className="size-4" aria-hidden />} label="Add service" />}
          {sellsProducts && <QuickAction href="/seller/orders" icon={<ShoppingBag className="size-4" aria-hidden />} label="Process orders" />}
          {sellsProducts && <QuickAction href="/seller/vouchers" icon={<Tag className="size-4" aria-hidden />} label="Create voucher" />}
          <QuickAction href="/seller/wallet" icon={<Wallet className="size-4" aria-hidden />} label="Withdraw" />
          {storeSlug && (
            <QuickAction href={`/stores/${storeSlug}`} icon={<ExternalLink className="size-4" aria-hidden />} label="View storefront" />
          )}
        </div>
      </section>

      {/* The only route into services for a shop that sells products.
          The nav deliberately hides the Services group until a vendor offers
          them, so without this there is nothing anywhere pointing at the
          opt-in -- which is how it came to be unreachable in the first
          place. Shown once, quietly, and gone for good once services are on. */}
      {sellsProducts && !offersServices && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-line bg-surface px-4 py-3">
          <Wrench className="size-4 shrink-0 text-muted" aria-hidden />
          <p className="text-sm text-muted">Do you also offer services? Take bookings alongside your products.</p>
          <Link href="/seller/services" className="press ml-auto text-sm font-medium text-accent hover:underline">
            Switch services on
          </Link>
        </div>
      )}

      {dashboard.isPending || !d ? (
        <KpiGridSkeleton />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(12.5rem,1fr))]">
          {sellsProducts ? (
            <KpiTile
              label={`Revenue · ${words}`}
              value={a ? formatMoneyCompact(a.periodSales) : "…"}
              icon={<CircleDollarSign className="size-4" aria-hidden />}
              delta={i && <DeltaChip current={i.sales} previous={i.previousSales} />}
              hint={`${formatMoneyCompact(d.totalSales)} all time`}
              spark={points.map((p) => p.sales)}
              stale={switching}
              href="/seller/analytics"
            />
          ) : (
            /* `total_sales` counts product orders only, so it would read as a
               flat zero here. Lifetime earnings is the wallet's own figure and
               booking payouts are credited to it. */
            <KpiTile
              label="Lifetime earnings"
              value={formatMoneyCompact(d.lifetimeEarnings)}
              hint="Paid out and in your balance"
              icon={<CircleDollarSign className="size-4" aria-hidden />}
            />
          )}
          {sellsProducts && (
            <KpiTile
              label={`Orders · ${words}`}
              value={a ? a.periodOrders : "…"}
              icon={<ShoppingBag className="size-4" aria-hidden />}
              delta={i && <DeltaChip current={i.orders} previous={i.previousOrders} />}
              hint={i?.averageOrderValue != null ? `${formatMoneyCompact(i.averageOrderValue)} average order` : `${d.completedOrders} completed all time`}
              spark={points.map((p) => p.orders)}
              stale={switching}
              href="/seller/orders"
            />
          )}
          <KpiTile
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
            href="/seller/wallet"
          />
          {offersServices && (
            <KpiTile
              label="Work on your books"
              value={bookings.open}
              hint={bookings.awaitingResponse > 0 ? `${bookings.awaitingResponse} waiting on you` : `${bookings.completed} completed all time`}
              icon={<CalendarClock className="size-4" aria-hidden />}
              tone={bookings.awaitingResponse > 0 ? "danger" : "default"}
              href="/seller/bookings"
            />
          )}
          {sellsProducts ? (
            <KpiTile
              label={`Customers · ${words}`}
              value={i ? i.customers : d.customerCount}
              icon={<Users className="size-4" aria-hidden />}
              hint={
                i && i.customers > 0
                  ? `${i.returningCustomers} came back · ${d.customerCount} all time`
                  : d.avgRating
                    ? `${d.avgRating.toFixed(1)}★ from ${d.reviewCount} reviews`
                    : `${d.customerCount} all time`
              }
              stale={switching}
              href="/seller/customers"
            />
          ) : (
            /* `customer_count` is built from product orders too. A provider's
               own listings carry their rating, so show that instead. */
            <KpiTile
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
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <Panel className="xl:col-span-2">
            <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold">{metric === "sales" ? "Revenue" : "Orders"} trend</h3>
                {a && (
                  <p className="mt-0.5 text-xs text-muted">
                    {metric === "sales" ? `${formatMoney(a.periodSales)} over ${words}` : `${a.periodOrders} orders over ${words}`}
                    {offersServices && " · product orders only"}
                  </p>
                )}
              </div>
              <SegmentedControl
                label="Metric"
                value={metric}
                onChange={setMetric}
                options={[
                  { value: "sales", label: "Revenue" },
                  { value: "orders", label: "Orders" },
                ]}
              />
            </div>
            <div className="p-5">
              {analytics.isPending ? (
                <div className="h-56 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
              ) : analytics.isError ? (
                <QueryError title="We couldn't load your sales" error={analytics.error} onRetry={() => analytics.refetch()} />
              ) : (
                <StaleArea stale={analytics.isPlaceholderData}>
                  <TrendChart points={points} metric={metric} />
                </StaleArea>
              )}
            </div>
          </Panel>

          {/* How well the shop is running, not only how much it sold. */}
          <Panel>
            <PanelHeader
              title="Store health"
              action={
                <Link href="/seller/analytics" className="press text-xs font-medium text-accent">
                  Details
                </Link>
              }
            />
            <StaleArea stale={insights.isPlaceholderData}>
              <dl className="divide-y divide-line">
                <StatLine label="Today" value={`${formatMoneyCompact(today.sales)} · ${today.orders} order${today.orders === 1 ? "" : "s"}`} />
                {i?.averageOrderValue != null && (
                  <StatLine
                    label="Average order"
                    value={
                      <span className="inline-flex items-center gap-1.5">
                        {formatMoneyCompact(i.averageOrderValue)}
                        <DeltaChip current={i.averageOrderValue} previous={i.previousAverageOrderValue} />
                      </span>
                    }
                  />
                )}
                {i && i.customers > 0 && (
                  <StatLine label="Repeat customers" value={formatShare(i.returningCustomers / i.customers)} />
                )}
                {i?.avgConfirmMinutes != null && (
                  <StatLine
                    label="Time to confirm"
                    value={formatMinutes(i.avgConfirmMinutes)}
                    tone={i.avgConfirmMinutes > 45 ? "warning" : undefined}
                  />
                )}
                {i?.avgDispatchHours != null && <StatLine label="Time to dispatch" value={formatMinutes(i.avgDispatchHours * 60)} />}
                {i?.cancellationRate != null && (
                  <StatLine
                    label="Cancellation rate"
                    value={formatShare(i.cancellationRate, 1)}
                    tone={i.cancellationRate >= 0.1 ? "danger" : i.cancellationRate >= 0.05 ? "warning" : undefined}
                  />
                )}
                {d?.avgRating ? (
                  <StatLine label="Rating" value={`${d.avgRating.toFixed(1)}★ · ${d.reviewCount} reviews`} />
                ) : null}
                {a && a.openReturns > 0 && <StatLine label="Open returns" value={a.openReturns} tone="warning" />}
              </dl>
            </StaleArea>
          </Panel>
        </div>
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
              title={`Order pipeline · ${words}`}
              action={
                <Link href="/seller/orders" className="press text-xs font-medium text-accent">
                  Orders
                </Link>
              }
            />
            <div className="p-5">
              {i ? (
                <StaleArea stale={insights.isPlaceholderData}>
                  <StatusPipeline breakdown={i.statusBreakdown} emptyLabel="No orders placed in this window." />
                </StaleArea>
              ) : (
                <div className="h-24 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
              )}
              {s && s.openValue > 0 && (
                <p className="mt-4 flex items-center gap-2 rounded-xl bg-surface-muted px-3.5 py-2.5 text-xs text-muted">
                  <Gauge className="size-3.5 shrink-0" aria-hidden />
                  <span>
                    <span className="font-semibold text-foreground tabular-nums">{formatMoney(s.openValue)}</span> in orders
                    still open
                  </span>
                </p>
              )}
            </div>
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
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Panel>
            <PanelHeader
              title="New orders"
              action={
                <Link href="/seller/orders" className="press text-xs font-medium text-accent">
                  View all{s && s.queues.new > 0 ? ` (${s.queues.new})` : ""}
                </Link>
              }
            />
            {recent.length > 0 ? (
              <ul className="divide-y divide-line">
                {recent.map((order) => {
                  const late = isVendorOrderOverdue(order);
                  return (
                    <li key={order.id}>
                      <Link href={`/seller/orders/${order.id}`} className="press flex items-center gap-3 px-5 py-3.5 hover:bg-surface-muted">
                        <Media src={order.items[0]?.imageUrl ?? null} name={order.items[0]?.name ?? "Item"} sizes="36px" className="size-9 shrink-0 rounded-lg" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {order.number} · {order.buyerName}
                          </p>
                          <p className={`mt-0.5 text-xs ${late ? "font-medium text-danger" : "text-muted"}`}>
                            {formatVendorOrderWaitLabel(order)}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-sm font-semibold tabular-nums">{formatMoney(order.total)}</span>
                          <VendorStatusBadge status={order.status} />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">No new orders waiting. They&apos;ll appear here as customers check out.</p>
            )}
          </Panel>

          <Panel>
            <PanelHeader
              title={`Best sellers · ${words}`}
              action={
                <Link href="/seller/analytics" className="press text-xs font-medium text-accent">
                  Analytics
                </Link>
              }
            />
            <StaleArea stale={analytics.isPlaceholderData}>
              {a?.topProducts.length ? (
                <ol className="divide-y divide-line">
                  {a.topProducts.slice(0, 5).map((product, rank) => {
                    const share = a.periodSales > 0 ? product.revenue / a.periodSales : 0;
                    return (
                      <li key={product.productId} className="flex items-center gap-3 px-5 py-3.5">
                        <span className="w-4 shrink-0 text-center text-xs font-semibold text-muted tabular-nums">{rank + 1}</span>
                        <Media src={product.imageUrl} name={product.name} sizes="36px" className="size-9 shrink-0 rounded-lg" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{product.name}</p>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="h-1 flex-1 overflow-hidden rounded-full bg-surface-muted">
                              <span className="block h-full rounded-full bg-chart-1" style={{ width: `${Math.min(100, share * 100)}%` }} />
                            </span>
                            <span className="shrink-0 text-xs text-muted tabular-nums">{product.unitsSold} sold</span>
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-semibold tabular-nums">{formatMoneyCompact(product.revenue)}</span>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted">
                  <Star className="size-4" aria-hidden />
                  No delivered sales in this window yet.
                </p>
              )}
            </StaleArea>
          </Panel>

          <Panel>
            <PanelHeader
              title="Restock soon"
              action={
                <Link href="/seller/inventory" className="press text-xs font-medium text-accent">
                  Inventory
                </Link>
              }
            />
            {restock.length > 0 ? (
              <ul className="divide-y divide-line">
                {restock.map((product) => (
                  <li key={product.id}>
                    <Link href={`/seller/products/${product.id}`} className="press flex items-center gap-3 px-5 py-3.5 hover:bg-surface-muted">
                      <Media src={product.imageUrl} name={product.name} sizes="36px" className="size-9 shrink-0 rounded-lg" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{product.name}</span>
                      <Badge tone={isOutOfStock(product.stock) ? "danger" : "warning"}>
                        {isOutOfStock(product.stock) ? "Out of stock" : `${product.stock} left`}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : d ? (
              <dl className="divide-y divide-line">
                <StatLine label="Total products" value={d.totalProducts} />
                <StatLine label="Live and visible" value={d.activeProducts} />
                <StatLine label="Active vouchers" value={d.activeVoucherCount} />
                <p className="flex items-center gap-2 px-5 py-3 text-xs text-muted">
                  <BadgeCheck className="size-3.5 text-success" aria-hidden />
                  Everything is well stocked.
                </p>
              </dl>
            ) : null}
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
      {sellsProducts && (
        <Link href="/seller/analytics" className="press inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
          See full analytics for the last {words}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}
