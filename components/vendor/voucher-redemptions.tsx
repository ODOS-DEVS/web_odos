"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Receipt } from "lucide-react";
import { formatDate, formatMoney } from "@/libs/format";
import { useVoucherRedemptions } from "@/hooks/use-vendor-ops";

/**
 * Per-voucher redemption history, collapsed by default so opening the vouchers page does not
 * fire one request per voucher.
 */
export function VoucherRedemptions({ voucherId, count }: { voucherId: string; count: number }) {
  const [open, setOpen] = useState(false);
  const { data, isPending, isError } = useVoucherRedemptions(open ? voucherId : undefined);

  if (count === 0) return null;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="press -my-2 inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-medium text-accent focus-visible:outline-2 focus-visible:outline-foreground sm:min-h-9 sm:text-xs"
      >
        <Receipt className="size-3.5" aria-hidden />
        {open ? "Hide" : "View"} redemptions
        <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      {open && (
        <div className="mt-2 rounded-lg bg-surface-muted p-3">
          {isPending ? (
            <p className="text-xs text-muted">Loading redemptions…</p>
          ) : isError ? (
            <p className="text-xs text-danger">We couldn&apos;t load redemptions for this voucher.</p>
          ) : !data?.length ? (
            <p className="text-xs text-muted">No redemptions recorded yet.</p>
          ) : (
            <ul className="space-y-0.5">
              {data.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 text-xs">
                  <Link href={`/seller/orders/${r.orderId}`} className="press flex min-h-9 min-w-0 items-center truncate font-medium underline-offset-4 hover:underline">
                    Order {r.orderId.slice(0, 8)}
                  </Link>
                  <span className="flex shrink-0 items-baseline gap-3 text-muted">
                    <time dateTime={r.createdAt}>{formatDate(r.createdAt)}</time>
                    <span className="w-16 text-right font-medium sm:w-20 text-foreground tabular-nums">{formatMoney(r.discountAmount)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
