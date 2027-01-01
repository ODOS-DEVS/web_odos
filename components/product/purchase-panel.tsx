"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import type { Product } from "@/types/catalog";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { TogglePill } from "@/components/ui/toggle-pill";
import { formatMoneyCompact } from "@/libs/format";
import { swatchColor } from "@/libs/color";
import { cn } from "@/libs/cn";
import { MakeOfferDialog } from "@/components/negotiation/make-offer-dialog";
import { AddToCartButton } from "./add-to-cart-button";
import { initialOption, missingChoice } from "@/libs/variant-choice";

/**
 * Phones: once the inline Add to cart button has scrolled up out of view, a
 * bar above the tab bar keeps the price, the chosen variant and the button
 * within reach (UX-010 / ODOS-14). While it shows, it sets --sticky-cta-h so
 * the Help launcher moves above it.
 */
function useScrolledPast(ref: React.RefObject<HTMLElement | null>) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  useEffect(() => {
    const root = document.documentElement;
    if (past) root.style.setProperty("--sticky-cta-h", "4.25rem");
    else root.style.removeProperty("--sticky-cta-h");
    return () => {
      root.style.removeProperty("--sticky-cta-h");
    };
  }, [past]);
  return past;
}

function SizeGroup({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string | null;
  onChange: (next: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">
        Size
        {value && <span className="ml-2 font-normal text-muted">{value}</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <TogglePill key={option} selected={value === option} onClick={() => onChange(option)}>
            {option}
          </TogglePill>
        ))}
      </div>
    </fieldset>
  );
}

/** Colour circle swatches, not text pills — matches how every fashion retailer picks colour (H&M, adidas, lululemon). */
function ColorGroup({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string | null;
  onChange: (next: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">
        Colour
        {value && <span className="ml-2 font-normal text-muted">{value}</span>}
      </legend>
      <div className="flex flex-wrap gap-2.5">
        {options.map((option) => {
          const selected = value === option;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              aria-label={option}
              title={option}
              onClick={() => onChange(option)}
              className={cn(
                "press grid size-10 place-items-center rounded-full ring-1 ring-line ring-offset-2 ring-offset-surface pointer-coarse:size-11",
                selected && "ring-2 ring-foreground",
              )}
            >
              <span
                className="grid size-7 place-items-center rounded-full ring-1 ring-inset ring-black/10"
                style={{ backgroundColor: swatchColor(option) }}
              >
                {selected && <Check className="size-4 mix-blend-difference text-white" aria-hidden />}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function PurchasePanel({
  product,
  shopClosed = false,
}: {
  product: Product;
  /** The shop is on vacation or otherwise not taking orders, so checkout would refuse it. */
  shopClosed?: boolean;
}) {
  const [quantity, setQuantity] = useState(1);
  // UX-016: only a sole option is preselected. Preselecting the first one
  // meant a shopper who never chose a size got an S.
  const [size, setSize] = useState<string | null>(initialOption(product.sizes));
  const [color, setColor] = useState<string | null>(initialOption(product.colors));
  const toChoose = missingChoice(product, size, color);

  const soldOut = product.stock <= 0;
  const max = Math.min(Math.max(product.stock, 1), 20);
  const lowStock = !soldOut && product.stock <= 5;
  const inlineRow = useRef<HTMLDivElement>(null);
  const showSticky = useScrolledPast(inlineRow) && !soldOut && !shopClosed;
  const variant = [color, size].filter(Boolean).join(" · ");

  return (
    <div className="space-y-5">
      {product.colors.length > 0 && <ColorGroup options={product.colors} value={color} onChange={setColor} />}
      {product.sizes.length > 0 && <SizeGroup options={product.sizes} value={size} onChange={setSize} />}

      <div ref={inlineRow} className="flex flex-wrap items-center gap-3">
        <QuantityStepper value={quantity} onChange={setQuantity} max={max} />
        <AddToCartButton
          product={product}
          quantity={quantity}
          size={size}
          color={color}
          disabled={soldOut || shopClosed || Boolean(toChoose)}
          label={toChoose ?? undefined}
          className="min-w-52 flex-1"
        />
      </div>

      <p className="text-sm text-muted" aria-live="polite">
        {shopClosed ? (
          <span className="font-medium text-warning">This shop isn&apos;t taking orders right now</span>
        ) : soldOut ? (
          "Currently sold out"
        ) : lowStock ? (
          <span className="font-medium text-warning">Only {product.stock} left in stock</span>
        ) : (
          <>Subtotal {formatMoneyCompact(product.price * quantity)}</>
        )}
      </p>

      {/* After the size and colour, because the seller agrees a price for exactly those. */}
      {product.isNegotiable && !shopClosed && (
        <div className="rounded-xl border border-line p-4">
          <p className="text-sm font-semibold">This seller accepts offers</p>
          <p className="mt-1 text-sm text-muted">
            Propose your own price. If the seller agrees you can check out at that price, and only you can use it.
          </p>
          {product.negotiationNote && <p className="mt-2 text-xs text-muted">Seller says: {product.negotiationNote}</p>}
          <MakeOfferDialog
            product={product}
            selectedColor={color}
            selectedSize={size}
            toChoose={toChoose}
            className="mt-3 w-full sm:w-auto"
          />
        </div>
      )}

      {showSticky && (
        <div className="rise-in fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-background/95 px-4 py-2.5 backdrop-blur-xl sm:hidden no-print">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold tabular-nums">{formatMoneyCompact(product.price * quantity)}</p>
              <p className="truncate text-xs text-muted">
                {quantity > 1 ? `${quantity} × ` : ""}
                {variant || product.name}
              </p>
            </div>
            {toChoose ? (
              <button
                type="button"
                onClick={() => inlineRow.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
                className="press min-h-11 shrink-0 rounded-lg border border-foreground px-4 py-2.5 text-sm font-semibold"
              >
                {toChoose}
              </button>
            ) : (
              <AddToCartButton product={product} quantity={quantity} size={size} color={color} className="shrink-0" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
