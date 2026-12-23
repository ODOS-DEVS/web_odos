import type { VendorAnalyticsPeriod } from "@/types/vendor";
import { apiFetch } from "./http";

/* ---------- Wire shapes ---------- */

type VendorInsightsRead = {
  currency?: string;
  period: string;
  period_days: number;
  period_sales: number;
  period_orders: number;
  previous_period_sales: number;
  previous_period_orders: number;
  units_sold: number;
  average_order_value?: number | null;
  previous_average_order_value?: number | null;
  customers: number;
  returning_customers: number;
  new_customers: number;
  cancelled_orders: number;
  cancellation_rate?: number | null;
  status_breakdown: Record<string, number>;
  avg_confirm_minutes?: number | null;
  confirm_sample?: number;
  avg_dispatch_hours?: number | null;
  dispatch_sample?: number;
  weekday_points: { weekday: number; sales: number; orders: number }[];
  top_cities: { city: string; sales: number; orders: number }[];
};

type VendorOrderSummaryRead = {
  total: number;
  by_status: Record<string, number>;
  queues: Record<string, number>;
  overdue: number;
  overdue_minutes: number;
  cancellation_requests: number;
  open_value: number;
  oldest_open_at?: string | null;
};

/* ---------- Client shapes ---------- */

export type VendorInsights = {
  currency: string;
  period: VendorAnalyticsPeriod;
  periodDays: number;
  sales: number;
  orders: number;
  previousSales: number;
  previousOrders: number;
  unitsSold: number;
  averageOrderValue: number | null;
  previousAverageOrderValue: number | null;
  customers: number;
  returningCustomers: number;
  newCustomers: number;
  cancelledOrders: number;
  cancellationRate: number | null;
  statusBreakdown: Record<string, number>;
  avgConfirmMinutes: number | null;
  confirmSample: number;
  avgDispatchHours: number | null;
  dispatchSample: number;
  /** 0 = Monday … 6 = Sunday. */
  weekdays: { weekday: number; sales: number; orders: number }[];
  topCities: { city: string; sales: number; orders: number }[];
};

export type VendorOrderSummary = {
  total: number;
  byStatus: Record<string, number>;
  queues: { new: number; active: number; done: number };
  overdue: number;
  overdueMinutes: number;
  cancellationRequests: number;
  openValue: number;
  oldestOpenAt: string | null;
};

const INSIGHTS = (period: string) => `/vendor/analytics/insights?period=${encodeURIComponent(period)}`;
const ORDER_SUMMARY = "/vendor/orders/summary";

export const vendorInsightsService = {
  /** Window-on-window comparison, customer mix and fulfilment speed. */
  async insights(period: VendorAnalyticsPeriod): Promise<VendorInsights> {
    const r = await apiFetch<VendorInsightsRead>(INSIGHTS(period), { revalidate: false });
    return {
      currency: r.currency ?? "GHS",
      period: (r.period as VendorAnalyticsPeriod) ?? period,
      periodDays: r.period_days,
      sales: r.period_sales,
      orders: r.period_orders,
      previousSales: r.previous_period_sales,
      previousOrders: r.previous_period_orders,
      unitsSold: r.units_sold,
      averageOrderValue: r.average_order_value ?? null,
      previousAverageOrderValue: r.previous_average_order_value ?? null,
      customers: r.customers,
      returningCustomers: r.returning_customers,
      newCustomers: r.new_customers,
      cancelledOrders: r.cancelled_orders,
      cancellationRate: r.cancellation_rate ?? null,
      statusBreakdown: r.status_breakdown ?? {},
      avgConfirmMinutes: r.avg_confirm_minutes ?? null,
      confirmSample: r.confirm_sample ?? 0,
      avgDispatchHours: r.avg_dispatch_hours ?? null,
      dispatchSample: r.dispatch_sample ?? 0,
      weekdays: r.weekday_points ?? [],
      topCities: r.top_cities ?? [],
    };
  },

  /** Whole-history counters for the Orders page — not counted off the rows loaded so far. */
  async orderSummary(): Promise<VendorOrderSummary> {
    const r = await apiFetch<VendorOrderSummaryRead>(ORDER_SUMMARY, { revalidate: false });
    return {
      total: r.total,
      byStatus: r.by_status ?? {},
      queues: { new: r.queues?.new ?? 0, active: r.queues?.active ?? 0, done: r.queues?.done ?? 0 },
      overdue: r.overdue,
      overdueMinutes: r.overdue_minutes,
      cancellationRequests: r.cancellation_requests,
      openValue: r.open_value,
      oldestOpenAt: r.oldest_open_at ?? null,
    };
  },
};
