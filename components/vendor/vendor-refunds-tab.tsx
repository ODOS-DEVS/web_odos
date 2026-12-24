"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Banknote, ExternalLink, Info } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { TogglePill } from "@/components/ui/toggle-pill";
import { useVendorRefunds } from "@/hooks/use-vendor-ops";
import { formatDate, formatMoney } from "@/libs/format";

const STATUS_TONE: Record<string, BadgeTone> = {
  pending: "warning",
  processing: "accent",
  successful: "success",
  failed: "danger",
};

/** Money already returned to the shopper. Everything else is still with ODOS. */
const SETTLED = new Set(["successful", "failed"]);

const STATUS_LABEL: Record<string, string> = {
  pending: "ODOS refunding",
  processing: "ODOS refunding",
  successful: "Refunded",
  failed: "Refund failed",
};

/**
 * Refunds on a vendor's orders — to read, not to act on.
 *
 * A vendor is settled when a package is delivered, so a cancelled paid order
 * never reached them: ODOS is still holding that money and ODOS gives it back.
 * There is nothing here for a vendor to pay or approve.
 *
 * They need to see it because only paid orders reach them in the first place.
 * An order appears, then disappears from their list when it is cancelled, and
 * without this page they are left wondering what became of it.
 */
export function VendorRefundsTab() {
  const query = useVendorRefunds();
  const [filter, setFilter] = useState<"open" | "all">("open");

  const rows = useMemo(() => {
    const all = query.data ?? [];
    return filter === "open" ? all.filter((r) => !SETTLED.has(r.status)) : all;
  }, [query.data, filter]);

  if (query.isError) {
    return <QueryError title="We couldn't load your refunds" error={query.error} onRetry={() => query.refetch()} />;
  }
  if (query.isPending) {
    return <div className="h-80 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />;
  }

  const openCount = (query.data ?? []).filter((r) => !SETTLED.has(r.status)).length;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2.5 rounded-lg border border-line bg-surface-muted/50 p-3.5 text-sm leading-6 text-foreground/80">
        <Info className="mt-1 size-4 shrink-0 text-muted" aria-hidden />
        <p>
          You are paid when an order is delivered, so a cancelled order was never settled to you.
          ODOS refunds the customer from the payment it still holds — nothing here comes out of
          your earnings.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Show refunds">
        <TogglePill selected={filter === "open"} onClick={() => setFilter("open")}>
          In progress{openCount > 0 ? ` (${openCount})` : ""}
        </TogglePill>
        <TogglePill selected={filter === "all"} onClick={() => setFilter("all")}>
          All refunds
        </TogglePill>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Banknote className="size-10 text-muted" aria-hidden />}
          title={filter === "open" ? "No refunds in progress" : "No refunds yet"}
          description="When a customer cancels a paid order, it shows here so you know why it left your orders."
        />
      ) : (
        <ul className="space-y-3">
          {rows.map((refund) => (
            <li key={refund.id} className="rounded-xl border border-line bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/seller/orders/${refund.orderId}`}
                      aria-label={`Open order ${refund.orderNumber}`}
                      className="press -my-2 inline-flex min-h-11 max-w-full min-w-0 items-center gap-1 rounded-md font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:my-0 sm:min-h-0"
                    >
                      <span className="whitespace-nowrap">{refund.orderNumber}</span>
                      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                    </Link>
                    <Badge tone={STATUS_TONE[refund.status] ?? "neutral"}>
                      {STATUS_LABEL[refund.status] ?? refund.status}
                    </Badge>
                    {refund.wholeOrder && <Badge tone="neutral">Whole order</Badge>}
                  </div>
                  <p className="mt-1 text-sm break-words text-muted">
                    {refund.customerName ?? "Customer"} cancelled on{" "}
                    <time dateTime={refund.createdAt}>{formatDate(refund.createdAt)}</time>
                  </p>
                  {refund.reasonNote && (
                    <p className="mt-1.5 text-sm break-words text-muted">&ldquo;{refund.reasonNote}&rdquo;</p>
                  )}
                </div>

                <div className="flex basis-full items-baseline gap-2 sm:block sm:basis-auto sm:shrink-0 sm:text-right">
                  <p className="text-lg font-semibold tabular-nums">{formatMoney(refund.amount)}</p>
                  <p className="mt-0.5 text-[13px] text-muted">refunded to the customer</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
