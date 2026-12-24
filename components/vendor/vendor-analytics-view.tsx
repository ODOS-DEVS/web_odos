"use client";

import { useMemo, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  CircleDollarSign,
  MapPin,
  PackageCheck,
  Percent,
  RotateCcw,
  ShoppingBag,
  Tag,
  Timer,
  Truck,
  Users,
  XCircle,
} from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { TrendChart } from "@/components/vendor/charts/trend-chart";
import {
  DeltaChip,
  KpiGridSkeleton,
  KpiTile,
  RankedBars,
  SplitBar,
  StaleArea,
  StatusPipeline,
  UpdatingHint,
  WeekdayBars,
} from "@/components/vendor/insights/insight-ui";
import { PageHeader, Panel, PanelHeader, SegmentedControl, StackedField, TableScroll } from "@/components/vendor/vendor-ui";
import { formatDate, formatMoney, formatMoneyCompact } from "@/libs/format";
import { bestWeekday, formatMinutes, formatShare } from "@/libs/vendor-insights";
import { useVendorAnalytics, useVendorInsights, useVendorProducts } from "@/hooks/use-vendor";
import { useVendorPerformance } from "@/hooks/use-vendor-ops";
import { useVendorPromoOverview } from "@/hooks/use-vendor-store";
import type { VendorAnalyticsPeriod } from "@/types/vendor";

const PERIODS: { value: VendorAnalyticsPeriod; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
];

const DAYS: Record<VendorAnalyticsPeriod, number> = { "7d": 7, "30d": 30, "90d": 90 };

type PerfSort = "revenue" | "units" | "orders";

function SpeedFigure({
  icon,
  label,
  value,
  note,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  note: string;
  tone?: "warning" | "danger" | "success";
}) {
  const color = tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : tone === "success" ? "text-success" : "";
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 shrink-0 text-muted/70">{icon}</span>
      <div className="min-w-0">
        <p className="text-[13px] text-muted">{label}</p>
        <p className={`mt-0.5 text-lg font-semibold tracking-tight tabular-nums ${color}`}>{value}</p>
        <p className="text-xs text-muted">{note}</p>
      </div>
    </div>
  );
}

export function VendorAnalyticsView() {
  const [period, setPeriod] = useState<VendorAnalyticsPeriod>("30d");
  const [metric, setMetric] = useState<"sales" | "orders">("sales");
  const [perfSort, setPerfSort] = useState<PerfSort>("revenue");

  // Every window-dependent query keeps its previous answer while the next one
  // loads (`keepPreviousData` in the hooks). Switching period dims what is on
  // screen; nothing is unmounted, so the page keeps its height and scroll.
  const analytics = useVendorAnalytics(period);
  const insights = useVendorInsights(period);
  const performance = useVendorPerformance(DAYS[period]);
  const promos = useVendorPromoOverview(DAYS[period]);
  const products = useVendorProducts();

  const a = analytics.data;
  const i = insights.data;
  const switching =
    analytics.isPlaceholderData || insights.isPlaceholderData || performance.isPlaceholderData || promos.isPlaceholderData;

  const productsById = useMemo(() => new Map((products.data ?? []).map((p) => [p.id, p])), [products.data]);

  // The performance hook returns a Map keyed by product id, not a list.
  const rows = useMemo(() => {
    const list = [...(performance.data?.values() ?? [])].map((row) => {
      const product = productsById.get(row.productId);
      return { ...row, name: product?.name ?? "Removed product", imageUrl: product?.imageUrl ?? null, stock: product?.stock ?? null };
    });
    const key = { revenue: "grossSales", units: "unitsSold", orders: "orderCount" }[perfSort] as "grossSales" | "unitsSold" | "orderCount";
    return list.sort((x, y) => y[key] - x[key]);
  }, [performance.data, productsById, perfSort]);
  const perfTotal = rows.reduce((sum, row) => sum + row.grossSales, 0);

  const best = i ? bestWeekday(i.weekdays) : null;
  const words = PERIODS.find((p) => p.value === period)?.label ?? period;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description={`How your store performed over the last ${words}, compared with the ${words} before.`}
        actions={
          <>
            <UpdatingHint active={switching} />
            <SegmentedControl label="Period" value={period} onChange={setPeriod} options={PERIODS} />
          </>
        }
      />

      {analytics.isError && !a ? (
        <QueryError title="We couldn't load your analytics" error={analytics.error} onRetry={() => analytics.refetch()} />
      ) : analytics.isPending || !a ? (
        <>
          <KpiGridSkeleton />
          <KpiGridSkeleton />
        </>
      ) : (
        <>
          <h3 className="-mb-3 text-sm font-semibold">Sales</h3>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiTile
              label="Revenue"
              value={formatMoneyCompact(a.periodSales)}
              icon={<CircleDollarSign className="size-4" aria-hidden />}
              delta={i && <DeltaChip current={i.sales} previous={i.previousSales} />}
              hint={i ? `${formatMoneyCompact(i.previousSales)} the ${words} before` : undefined}
              spark={a.dailyPoints.map((p) => p.sales)}
              stale={switching}
            />
            <KpiTile
              label="Orders"
              value={a.periodOrders}
              icon={<ShoppingBag className="size-4" aria-hidden />}
              delta={i && <DeltaChip current={i.orders} previous={i.previousOrders} />}
              hint={i ? `${i.previousOrders} the ${words} before` : undefined}
              spark={a.dailyPoints.map((p) => p.orders)}
              stale={switching}
            />
            <KpiTile
              label="Average order value"
              value={i?.averageOrderValue != null ? formatMoneyCompact(i.averageOrderValue) : a.periodOrders > 0 ? formatMoneyCompact(a.periodSales / a.periodOrders) : "—"}
              icon={<Percent className="size-4" aria-hidden />}
              delta={i && <DeltaChip current={i.averageOrderValue} previous={i.previousAverageOrderValue} />}
              hint={i && i.unitsSold > 0 ? `${i.unitsSold} item${i.unitsSold === 1 ? "" : "s"} sold` : undefined}
              stale={switching}
            />
            <KpiTile
              label="Customers"
              value={i ? i.customers : "…"}
              icon={<Users className="size-4" aria-hidden />}
              hint={i && i.customers > 0 ? `${formatShare(i.returningCustomers / i.customers)} came back` : "No buyers in this window yet"}
              stale={switching}
            />
          </div>
          {i && (
            <>
            <h3 className="-mb-3 pt-2 text-sm font-semibold">Fulfilment</h3>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <KpiTile
                label="Time to confirm"
                value={i.avgConfirmMinutes != null ? formatMinutes(i.avgConfirmMinutes) : "—"}
                icon={<Timer className="size-4" aria-hidden />}
                hint={i.confirmSample > 0 ? `Average of ${i.confirmSample} order${i.confirmSample === 1 ? "" : "s"}, from payment` : "No confirmations in this window"}
                tone={i.avgConfirmMinutes != null && i.avgConfirmMinutes > 45 ? "warning" : "default"}
                stale={switching}
              />
              <KpiTile
                label="Time to dispatch"
                value={i.avgDispatchHours != null ? formatMinutes(i.avgDispatchHours * 60) : "—"}
                icon={<Truck className="size-4" aria-hidden />}
                hint={i.dispatchSample > 0 ? `Average of ${i.dispatchSample} package${i.dispatchSample === 1 ? "" : "s"}, from payment` : "Nothing dispatched in this window"}
                stale={switching}
              />
              <KpiTile
                label="Cancellation rate"
                value={i.cancellationRate != null ? formatShare(i.cancellationRate, 1) : "—"}
                icon={<XCircle className="size-4" aria-hidden />}
                hint={`${i.cancelledOrders} cancelled`}
                tone={i.cancellationRate != null && i.cancellationRate >= 0.1 ? "danger" : i.cancellationRate != null && i.cancellationRate >= 0.05 ? "warning" : "default"}
                stale={switching}
              />
              <KpiTile
                label="Open returns"
                value={a.openReturns}
                icon={<RotateCcw className="size-4" aria-hidden />}
                hint={a.openReturns > 0 ? "Waiting on your answer" : "None open"}
                tone={a.openReturns > 0 ? "warning" : "default"}
                href="/seller/returns"
              />
            </div>
            </>
          )}
        </>
      )}

      <Panel>
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h3 className="text-sm font-semibold">{metric === "sales" ? "Revenue" : "Orders"} per day</h3>
            {a && (
              <p className="mt-0.5 text-xs text-muted">
                {a.todayOrders} order{a.todayOrders === 1 ? "" : "s"} today, {a.weekOrders} this week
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
        <div className="p-4 sm:p-5">
          {analytics.isPending ? (
            <div className="h-56 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
          ) : (
            <StaleArea stale={analytics.isPlaceholderData}>
              <TrendChart points={a?.dailyPoints ?? []} metric={metric} />
            </StaleArea>
          )}
        </div>
      </Panel>

      {insights.isError && !i ? (
        <QueryError title="We couldn't load your order insights" error={insights.error} onRetry={() => insights.refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel>
            <PanelHeader title="Order pipeline" />
            <div className="p-4 sm:p-5">
              {i ? (
                <StaleArea stale={insights.isPlaceholderData}>
                  <StatusPipeline breakdown={i.statusBreakdown} emptyLabel="No orders placed in this window." />
                </StaleArea>
              ) : (
                <div className="h-28 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Customers" />
            <div className="space-y-5 p-4 sm:p-5">
              {!i ? (
                <div className="h-28 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
              ) : i.customers === 0 ? (
                <p className="py-6 text-center text-sm text-muted">No one bought in this window yet.</p>
              ) : (
                <StaleArea stale={insights.isPlaceholderData} className="space-y-5">
                  <SplitBar left={{ label: "Returning", value: i.returningCustomers }} right={{ label: "New", value: i.newCustomers }} />
                  <div className="grid grid-cols-2 gap-4 border-t border-line pt-4">
                    <SpeedFigure
                      icon={<Users className="size-4" aria-hidden />}
                      label="Repeat rate"
                      value={formatShare(i.returningCustomers / i.customers)}
                      note="Bought before, or more than once"
                    />
                    <SpeedFigure
                      icon={<PackageCheck className="size-4" aria-hidden />}
                      label="Orders per customer"
                      value={(i.orders / i.customers).toFixed(1)}
                      note={`${i.orders} orders, ${i.customers} people`}
                    />
                  </div>
                </StaleArea>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Best days to sell" />
            <div className="p-4 sm:p-5">
              {i ? (
                <StaleArea stale={insights.isPlaceholderData}>
                  <WeekdayBars points={i.weekdays} format={formatMoneyCompact} />
                  {best && (
                    <p className="mt-4 flex items-start gap-2 text-xs text-muted">
                      <CalendarDays className="mt-px size-3.5 shrink-0" aria-hidden />
                      <span>
                        <span className="font-medium text-foreground">{best.name}</span> brought in the most:{" "}
                        {formatMoney(best.sales)} from {best.orders} order{best.orders === 1 ? "" : "s"}. A good day for a flash sale.
                      </span>
                    </p>
                  )}
                </StaleArea>
              ) : (
                <div className="h-40 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Where orders go" />
            <div className="p-4 sm:p-5">
              {!i ? (
                <div className="h-40 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
              ) : i.topCities.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">No deliveries in this window yet.</p>
              ) : (
                <StaleArea stale={insights.isPlaceholderData}>
                  <RankedBars
                    rows={i.topCities.map((city) => ({
                      key: city.city,
                      label: (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="size-3.5 text-muted" aria-hidden />
                          {city.city}
                        </span>
                      ),
                      value: city.orders,
                      detail: formatMoney(city.sales),
                    }))}
                    format={(n) => `${n} order${n === 1 ? "" : "s"}`}
                  />
                </StaleArea>
              )}
            </div>
          </Panel>
        </div>
      )}

      <Panel>
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <h3 className="text-sm font-semibold">Product performance</h3>
          <SegmentedControl
            label="Sort products by"
            value={perfSort}
            onChange={setPerfSort}
            options={[
              { value: "revenue", label: "Revenue" },
              { value: "units", label: "Units" },
              { value: "orders", label: "Orders" },
            ]}
          />
        </div>
        <div className="p-4 sm:p-5">
          {performance.isPending ? (
            <div className="h-40 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
          ) : rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No products sold in this window.</p>
          ) : (
            <StaleArea stale={performance.isPlaceholderData}>
              {/* Phones: one block per product, the figures labelled, instead of a table to swipe through. */}
              <ul className="divide-y divide-line md:hidden">
                {rows.map((row) => {
                  const share = perfTotal > 0 ? row.grossSales / perfTotal : 0;
                  return (
                    <li key={row.productId} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-start gap-3">
                        <Media src={row.imageUrl} name={row.name} sizes="40px" className="size-10 shrink-0 rounded-lg" />
                        <p className="line-clamp-2 min-w-0 flex-1 text-sm font-medium break-words">{row.name}</p>
                        <p className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(row.grossSales)}</p>
                      </div>
                      <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 pl-[3.25rem]">
                        <StackedField label="Units">{row.unitsSold}</StackedField>
                        <StackedField label="Orders">{row.orderCount}</StackedField>
                        <StackedField label="Share">{formatShare(share)}</StackedField>
                        <StackedField label="Stock">
                          <span className={row.stock !== null && row.stock <= 0 ? "font-medium text-danger" : undefined}>{row.stock ?? "—"}</span>
                        </StackedField>
                        <StackedField label="Last sold" className="col-span-2">
                          {row.lastSoldAt ? formatDate(row.lastSoldAt) : "—"}
                        </StackedField>
                      </dl>
                    </li>
                  );
                })}
              </ul>
              <div className="hidden md:block">
              <TableScroll>
                <table className="w-full text-sm">
                  <caption className="sr-only">Units sold and revenue per product</caption>
                  <thead>
                    <tr className="border-b border-line text-left text-xs text-muted">
                      <th scope="col" className="pb-3 font-medium">Product</th>
                      <th scope="col" className="pr-4 pb-3 text-right font-medium">Units</th>
                      <th scope="col" className="pr-4 pb-3 text-right font-medium">Orders</th>
                      <th scope="col" className="pr-4 pb-3 text-right font-medium">Revenue</th>
                      <th scope="col" className="pb-3 font-medium">Share</th>
                      <th scope="col" className="pr-4 pb-3 text-right font-medium">Stock</th>
                      <th scope="col" className="pb-3 text-right font-medium">Last sold</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((row) => {
                      const share = perfTotal > 0 ? row.grossSales / perfTotal : 0;
                      return (
                        <tr key={row.productId}>
                          <td className="py-3 pr-4">
                            <span className="flex items-center gap-3">
                              <Media src={row.imageUrl} name={row.name} sizes="36px" className="size-9 shrink-0 rounded-lg" />
                              <span className="max-w-[16rem] truncate font-medium">{row.name}</span>
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-right tabular-nums">{row.unitsSold}</td>
                          <td className="py-3 pr-4 text-right tabular-nums">{row.orderCount}</td>
                          <td className="py-3 pr-4 text-right font-medium tabular-nums">{formatMoney(row.grossSales)}</td>
                          <td className="py-3 pr-4">
                            <span className="flex items-center gap-2">
                              <span className="h-1 w-16 bg-surface-muted">
                                <span className="block h-full bg-chart-1" style={{ width: `${share * 100}%` }} />
                              </span>
                              <span className="w-9 text-right text-xs text-muted tabular-nums">{formatShare(share)}</span>
                            </span>
                          </td>
                          <td className={`py-3 pr-4 text-right tabular-nums ${row.stock !== null && row.stock <= 0 ? "font-medium text-danger" : ""}`}>
                            {row.stock ?? "—"}
                          </td>
                          <td className="py-3 text-right text-xs whitespace-nowrap text-muted tabular-nums">{row.lastSoldAt ? formatDate(row.lastSoldAt) : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableScroll>
              </div>
            </StaleArea>
          )}
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Promotion performance" />
        <div className="p-4 sm:p-5">
          {promos.isPending ? (
            <div className="h-32 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
          ) : promos.isError ? (
            <QueryError title="We couldn't load promotion analytics" error={promos.error} onRetry={() => promos.refetch()} />
          ) : !promos.data?.channels.length ? (
            <EmptyState
              icon={<Tag className="size-10 text-muted" aria-hidden />}
              title="No promotion data yet"
              description="Once your vouchers and campaigns start getting views, their funnel shows up here."
            />
          ) : (
            <StaleArea stale={promos.isPlaceholderData} className="space-y-5">
              <dl className="flex flex-wrap gap-x-8 gap-y-3 sm:gap-x-10">
                <div>
                  <dt className="text-[13px] text-muted">Discount given</dt>
                  <dd className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums">{formatMoneyCompact(promos.data.totalDiscountGiven)}</dd>
                </div>
                <div>
                  <dt className="text-[13px] text-muted">Redemptions</dt>
                  <dd className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums">{promos.data.totalRedemptions}</dd>
                </div>
              </dl>
              <ul className="divide-y divide-line border-t border-line md:hidden">
                {promos.data.channels.map((channel) => (
                  <li key={channel.entityType} className="py-3 last:pb-0">
                    <p className="text-sm font-medium capitalize">{channel.entityType}</p>
                    <dl className="mt-1.5 grid grid-cols-2 gap-x-6 gap-y-1">
                      <StackedField label="Tracked">{channel.trackedEntities}</StackedField>
                      <StackedField label="Views">{channel.impressions}</StackedField>
                      <StackedField label="Clicks">{channel.clicks}</StackedField>
                      <StackedField label="Click-through">{formatShare(channel.clickThroughRate, 1)}</StackedField>
                      <StackedField label="Conversions">{channel.conversions}</StackedField>
                    </dl>
                  </li>
                ))}
              </ul>
              <div className="hidden md:block">
              <TableScroll>
                <table className="w-full text-sm">
                  <caption className="sr-only">Promotion funnel by channel</caption>
                  <thead>
                    <tr className="border-b border-line text-left text-xs text-muted">
                      <th scope="col" className="pb-3 font-medium">Channel</th>
                      <th scope="col" className="pr-4 pb-3 text-right font-medium">Tracked</th>
                      <th scope="col" className="pr-4 pb-3 text-right font-medium">Views</th>
                      <th scope="col" className="pr-4 pb-3 text-right font-medium">Clicks</th>
                      <th scope="col" className="pr-4 pb-3 text-right font-medium">Click-through</th>
                      <th scope="col" className="pb-3 text-right font-medium">Conversions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {promos.data.channels.map((channel) => (
                      <tr key={channel.entityType}>
                        <td className="py-3 pr-4 font-medium capitalize">{channel.entityType}</td>
                        <td className="py-3 pr-4 text-right tabular-nums">{channel.trackedEntities}</td>
                        <td className="py-3 pr-4 text-right tabular-nums">{channel.impressions}</td>
                        <td className="py-3 pr-4 text-right tabular-nums">{channel.clicks}</td>
                        <td className="py-3 pr-4 text-right tabular-nums">{formatShare(channel.clickThroughRate, 1)}</td>
                        <td className="py-3 text-right tabular-nums">{channel.conversions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
              </div>
            </StaleArea>
          )}
        </div>
      </Panel>
      <p className="flex items-start gap-2 text-xs text-muted">
        <BarChart3 className="mt-px size-3.5 shrink-0" aria-hidden />
        Sales count orders you have confirmed, from the day they were placed. Pending and cancelled orders are left out.
      </p>
    </div>
  );
}
