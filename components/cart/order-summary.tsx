"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { CartLine } from "@/types/cart";
import { lineUnitPrice } from "@/libs/cart";
import { formatMoney } from "@/libs/format";
import { cn } from "@/libs/cn";
import { Media } from "@/components/ui/media";

type Totals = { items: number; delivery: number | null; total: number };

/**
 * The money panel shared by cart, checkout and the order page.
 *
 * Reading order is the order a shopper checks: what they're buying, any code,
 * the arithmetic, then one total that is visibly the largest number on the
 * panel. Everything else stays at body size so the total doesn't compete.
 */
export function OrderSummary({
  totals,
  discount = 0,
  deliveryNote,
  deliveryPending = "Calculating…",
  itemCount,
  lines,
  voucher,
  children,
  className,
}: {
  totals: Totals;
  discount?: number;
  /** Under "Delivery": how it arrives, when that is known. */
  deliveryNote?: string;
  /** Said in place of the delivery price while there isn't one. */
  deliveryPending?: string;
  /** Shown beside "Items" so the count isn't repeated on the button. */
  itemCount?: number;
  /** Checkout passes the lines so the shopper can see what they're paying for without going back. */
  lines?: CartLine[];
  /** A promo-code control, placed between the items and the arithmetic. */
  voucher?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const total = totals.total - discount;
  // On phones the item list folds behind a toggle: a long basket otherwise
  // pushes the total and the Pay button a whole screen further down. From lg
  // up it sits in the sticky side column and is always shown.
  const [linesOpen, setLinesOpen] = useState(false);
  const linesId = useId();
  const lineCount = lines?.reduce((sum, line) => sum + line.quantity, 0) ?? 0;

  return (
    <section
      aria-labelledby="order-summary-heading"
      className={cn("rounded-xl border border-line bg-surface p-5 sm:p-6", className)}
    >
      <h2 id="order-summary-heading" className="text-base font-semibold tracking-tight">
        Order summary
      </h2>

      {lines && lines.length > 0 && (
        <button
          type="button"
          onClick={() => setLinesOpen((open) => !open)}
          aria-expanded={linesOpen}
          aria-controls={linesId}
          className="press -mx-2 mt-3 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-lg px-2 text-left text-sm font-medium hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-foreground lg:hidden"
        >
          <span>
            {linesOpen ? "Hide" : "Show"} {lineCount} {lineCount === 1 ? "item" : "items"}
          </span>
          <ChevronDown className={cn("size-4 text-muted transition-transform motion-reduce:transition-none", linesOpen && "rotate-180")} aria-hidden />
        </button>
      )}
      {lines && lines.length > 0 && (
        <ul
          id={linesId}
          className={cn(
            "mt-2 max-h-72 space-y-3 overflow-y-auto border-b border-line pb-4 lg:mt-4 lg:block",
            !linesOpen && "hidden",
          )}
          aria-label="Items in this order"
        >
          {lines.map((line) => (
            <li key={line.key} className="flex items-center gap-3 text-sm">
              <span className="relative shrink-0">
                <Media src={line.imageUrl} name={line.name} sizes="48px" className="size-12 rounded-lg" />
                {line.quantity > 1 && (
                  <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-foreground px-1 text-[11px] font-semibold text-background tabular-nums">
                    <span className="sr-only">Quantity </span>
                    {line.quantity}
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-1 font-medium">{line.name}</span>
                {(line.size || line.color) && (
                  <span className="block text-[13px] text-muted">
                    {[line.size && `Size ${line.size}`, line.color].filter(Boolean).join(", ")}
                  </span>
                )}
              </span>
              <span className="shrink-0 tabular-nums">{formatMoney(lineUnitPrice(line) * line.quantity)}</span>
            </li>
          ))}
        </ul>
      )}

      {voucher && (
        <div className={cn("border-b border-line py-4", lines?.length && !linesOpen && "mt-2 border-t lg:mt-0 lg:border-t-0")}>
          {voucher}
        </div>
      )}

      <dl className={cn("space-y-2.5 text-sm", lines?.length || voucher ? "mt-4" : "mt-5")}>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">
            Items
            {itemCount !== undefined && <span className="tabular-nums"> ({itemCount})</span>}
          </dt>
          <dd className="tabular-nums">{formatMoney(totals.items)}</dd>
        </div>
        {discount > 0 && (
          <div className="flex justify-between gap-4 text-success">
            <dt>Discount</dt>
            <dd className="tabular-nums">−{formatMoney(discount)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <dt className="text-muted">
            Delivery
            {deliveryNote && <span className="mt-0.5 block text-xs">{deliveryNote}</span>}
          </dt>
          <dd className="text-right tabular-nums">
            {totals.delivery === null ? (
              <span className="text-muted">{deliveryPending}</span>
            ) : totals.delivery === 0 ? (
              "Free"
            ) : (
              formatMoney(totals.delivery)
            )}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 border-t border-line pt-4">
          <dt className="font-semibold">{totals.delivery === null ? "Total before delivery" : "Total"}</dt>
          <dd className="text-xl font-semibold tracking-tight tabular-nums">{formatMoney(total)}</dd>
        </div>
      </dl>
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}
