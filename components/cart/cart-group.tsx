"use client";

import Link from "next/link";
import { AlertTriangle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CartGroup as CartGroupData } from "@/types/cart";
import type { PackageQuote } from "@/types/delivery";
import { cn } from "@/libs/cn";
import { productHref } from "@/libs/product-url";
import { useCart } from "@/hooks/use-cart";
import { maxQuantity, lineUnitPrice } from "@/libs/cart";
import { formatMoney, formatMoneyCompact } from "@/libs/format";
import { Media } from "@/components/ui/media";
import { Price } from "@/components/ui/price";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { LineNote } from "./line-note";

/** One vendor's part of the cart. `pkg` is that vendor's live delivery quote (undefined while loading). */
export function CartGroup({
  group,
  pkg,
  priced,
  deliveryPending = "Calculating…",
}: {
  group: CartGroupData;
  pkg?: PackageQuote;
  /** Whether the quote's delivery price is final. */
  priced: boolean;
  /** Said in place of the delivery price while there isn't one. */
  deliveryPending?: string;
}) {
  const { notes, setQuantity, remove, restore } = useCart();
  const { store, lines, subtotal, name } = group;

  const threshold = pkg && pkg.freeThreshold > 0 ? pkg.freeThreshold : null;
  const remaining = pkg?.amountToFreeDelivery ?? null;
  const progress = threshold ? Math.min(subtotal / threshold, 1) : 1;
  const unlocked = threshold !== null && (pkg?.feeWaived || remaining === null || remaining <= 0);

  const removeLine = (key: string, lineName: string) => {
    const line = lines.find((l) => l.key === key);
    remove(key);
    toast(`Removed ${lineName}`, { action: { label: "Undo", onClick: () => line && restore(line) } });
  };

  const heading = `vendor-${group.storeId ?? "unknown"}`;

  return (
    <section
      aria-labelledby={heading}
      className={cn(
        "overflow-hidden rounded-xl border bg-surface",
        group.unavailable ? "border-warning/50" : "border-line",
      )}
    >
      <header className="flex items-center gap-3 border-b border-line px-4 py-3.5 sm:px-5">
        <Media src={store?.logoUrl} name={name} sizes="36px" className="size-9 shrink-0 rounded-full ring-1 ring-line" imgClassName="object-contain p-0.5" />
        <div className="min-w-0 flex-1">
          <h2 id={heading} className="truncate text-[15px] font-semibold">
            {store ? (
              <Link href={`/stores/${store.slug}`} className="underline-offset-2 hover:underline">
                {name}
              </Link>
            ) : (
              name
            )}
          </h2>
          {group.unavailable && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-warning">
              <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
              This shop isn&apos;t taking orders right now
            </p>
          )}
        </div>
      </header>

      <ul className="divide-y divide-line">
        {lines.map((line) => (
          <li key={line.key} className="flex gap-3 p-4 sm:gap-4 sm:p-5">
            <Link href={productHref({ id: line.productId, name: line.name })} className="shrink-0" aria-label={line.name}>
              <Media src={line.imageUrl} name={line.name} sizes="96px" className="size-20 rounded-lg sm:size-24" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
              <div className="flex flex-col gap-1 min-[400px]:flex-row min-[400px]:items-start min-[400px]:justify-between min-[400px]:gap-3">
                <div className="min-w-0">
                  <Link href={productHref({ id: line.productId, name: line.name })} className="line-clamp-2 text-[15px] font-medium break-words underline-offset-2 hover:underline">
                    {line.name}
                  </Link>
                  {(line.size || line.color) && (
                    <p className="mt-0.5 text-[13px] text-muted">{[line.size && `Size ${line.size}`, line.color].filter(Boolean).join(", ")}</p>
                  )}
                  {line.negotiatedUnitPrice != null ? (
                    // The shopper negotiated this one. Showing list here, as
                    // the cart used to, quoted a price they were not going to
                    // be charged -- and struck through it is also the proof
                    // the agreement survived the trip to the basket.
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">
                      <span className="font-semibold tabular-nums">
                        {formatMoney(line.negotiatedUnitPrice)}
                      </span>
                      <span className="text-muted tabular-nums line-through">{formatMoney(line.price)}</span>
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                        Your agreed price
                      </span>
                    </p>
                  ) : (
                    <Price value={line.price} className="mt-1 text-sm" />
                  )}
                  <LineNote line={line} note={notes[line.key]} />
                </div>
                <p className="order-first shrink-0 font-semibold tabular-nums min-[400px]:order-0">
                  {/* UX-026: same format as the unit price beside it ("GH₵150", not "GH₵150.00"). */}
                  {formatMoneyCompact(lineUnitPrice(line) * line.quantity)}
                </p>
              </div>
              <div className="flex items-center justify-between gap-3">
                {/* "md" so each button is 44px on a touch screen; "sm" was 36px. */}
                <QuantityStepper
                  size="md"
                  label={`Quantity of ${line.name}`}
                  value={line.quantity}
                  max={maxQuantity(line)}
                  onChange={(next) => setQuantity(line.key, next)}
                />
                <button
                  type="button"
                  onClick={() => removeLine(line.key, line.name)}
                  className="press inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm text-muted hover:bg-surface-muted hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                >
                  <Trash2 className="size-4" aria-hidden />
                  <span className="hidden min-[400px]:inline">Remove</span>
                  <span className="sr-only min-[400px]:hidden">Remove {line.name}</span>
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <footer className="border-t border-line px-4 py-4 text-sm sm:px-5">
        {threshold !== null && (
          <div className="mb-4">
            <p className={unlocked ? "font-medium text-success" : "text-muted"}>
              {unlocked
                ? "You’ve unlocked free delivery from this vendor"
                : `Add ${formatMoneyCompact(remaining ?? Math.max(threshold - subtotal, 0))} more for free delivery`}
            </p>
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"
              role="progressbar"
              aria-label="Progress to free delivery"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
            >
              <div
                className="h-full origin-left rounded-full bg-success transition-transform duration-500 ease-out"
                style={{ transform: `scaleX(${progress})` }}
              />
            </div>
          </div>
        )}
        <dl className="space-y-1.5">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Subtotal</dt>
            <dd className="tabular-nums">{formatMoney(subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Delivery</dt>
            <dd className="tabular-nums">{!pkg || !priced ? <span className="text-muted">{deliveryPending}</span> : pkg.deliveryFee === 0 ? "Free" : formatMoney(pkg.deliveryFee)}</dd>
          </div>
        </dl>
      </footer>
    </section>
  );
}
