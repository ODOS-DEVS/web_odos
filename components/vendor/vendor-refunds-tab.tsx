"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Banknote, Clock, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { TogglePill } from "@/components/ui/toggle-pill";
import { useSettleVendorRefund, useVendorRefunds } from "@/hooks/use-vendor-ops";
import { formatDate, formatMoney } from "@/libs/format";
import type { VendorRefund } from "@/types/vendor";

const STATUS_TONE: Record<string, BadgeTone> = {
  pending: "warning",
  processing: "accent",
  successful: "success",
  failed: "danger",
};

/** Nothing left for the vendor to do. Everything else is their queue. */
const SETTLED = new Set(["successful", "failed"]);

/**
 * How long is left before ODOS settles this refund on the vendor's behalf.
 *
 * Deliberately plain about what happens at zero. A vendor cannot refuse a refund, so
 * the countdown is not a deadline to decide by — it is how long they have to do it
 * themselves before it is done for them.
 */
function windowLabel(hours: number | null): { text: string; overdue: boolean } | null {
  if (hours === null) return null;
  if (hours <= 0) return { text: "With ODOS", overdue: true };
  if (hours < 1) return { text: `${Math.round(hours * 60)} min left`, overdue: false };
  return { text: `${Math.floor(hours)}h left`, overdue: false };
}

export function VendorRefundsTab() {
  const query = useVendorRefunds();
  const settle = useSettleVendorRefund();
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [confirming, setConfirming] = useState<VendorRefund | null>(null);

  const rows = useMemo(() => {
    const all = query.data ?? [];
    return filter === "open" ? all.filter((r) => !SETTLED.has(r.status)) : all;
  }, [query.data, filter]);

  if (query.isError) {
    return <QueryError title="We couldn't load your refunds" error={query.error} onRetry={() => query.refetch()} />;
  }
  if (query.isPending) {
    return <div className="h-80 animate-pulse rounded-2xl bg-surface-muted" aria-busy="true" />;
  }

  const openCount = (query.data ?? []).filter((r) => !SETTLED.has(r.status)).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <TogglePill selected={filter === "open"} onClick={() => setFilter("open")}>
          Needs settling{openCount > 0 ? ` (${openCount})` : ""}
        </TogglePill>
        <TogglePill selected={filter === "all"} onClick={() => setFilter("all")}>
          All refunds
        </TogglePill>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Banknote className="size-10 text-muted" aria-hidden />}
          title={filter === "open" ? "Nothing to settle" : "No refunds yet"}
          description={
            filter === "open"
              ? "Refunds raised against your orders appear here, with time to settle them yourself."
              : "When a customer cancels a paid order, the refund shows up here."
          }
        />
      ) : (
        <ul className="space-y-3">
          {rows.map((refund) => {
            const window = windowLabel(refund.hoursRemaining);
            const settling = settle.isPending && settle.variables === refund.id;

            return (
              <li key={refund.id} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/seller/orders/${refund.orderId}`}
                        className="press inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline"
                      >
                        {refund.orderNumber}
                        <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                      </Link>
                      <Badge tone={STATUS_TONE[refund.status] ?? "neutral"}>{refund.status}</Badge>
                      {refund.wholeOrder && <Badge tone="neutral">Whole order</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {refund.customerName ?? "Customer"} · raised{" "}
                      <time dateTime={refund.createdAt}>{formatDate(refund.createdAt)}</time>
                    </p>
                    {refund.reasonNote && (
                      <p className="mt-1.5 text-sm text-muted">&ldquo;{refund.reasonNote}&rdquo;</p>
                    )}
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-lg font-semibold tabular-nums">{formatMoney(refund.amount)}</p>
                    {window && (
                      <p
                        className={`mt-0.5 inline-flex items-center gap-1 text-xs ${
                          window.overdue ? "text-danger" : "text-muted"
                        }`}
                      >
                        <Clock className="size-3.5" aria-hidden />
                        {window.text}
                      </p>
                    )}
                  </div>
                </div>

                {!SETTLED.has(refund.status) && (
                  <div className="mt-4 flex justify-end border-t border-line pt-3.5">
                    <Button size="sm" disabled={settling} onClick={() => setConfirming(refund)}>
                      {settling ? "Settling…" : "Refund now"}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(confirming)}
        onCancel={() => setConfirming(null)}
        title="Refund this customer now?"
        // Honest about both halves: it is leaving either way, and doing it now is
        // the only part the vendor controls.
        description={
          confirming
            ? `${formatMoney(confirming.amount)} goes into ${confirming.customerName ?? "the customer"}'s ODOS wallet straight away, and comes out of your settlement for order ${confirming.orderNumber}. This refund is already owed — settling now just means they are not left waiting.`
            : ""
        }
        confirmLabel="Refund now"
        onConfirm={() => {
          const target = confirming;
          setConfirming(null);
          if (!target) return;
          settle.mutate(target.id, {
            onSuccess: () => toast.success(`${formatMoney(target.amount)} refunded to the customer's wallet`),
            onError: (error) =>
              toast.error(error instanceof Error ? error.message : "We couldn't settle that refund"),
          });
        }}
      />
    </div>
  );
}
