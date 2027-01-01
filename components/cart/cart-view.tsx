"use client";

import { useMemo } from "react";
import { ShoppingBag } from "lucide-react";
import { useStoreMap } from "@/hooks/use-catalog";
import { useAddresses } from "@/hooks/use-addresses";
import { useFreshCart } from "@/hooks/use-fresh-cart";
import { useDeliveryQuote } from "@/hooks/use-delivery-quote";
import { groupLines, lineUnitPrice } from "@/libs/cart";
import { quotedShipping, quoteVisits, visitsNote } from "@/libs/delivery-quote";
import { formatMoney } from "@/libs/format";
import { isPoint } from "@/libs/geo";
import { matchGhanaRegion } from "@/libs/ghana-locations";
import { cn } from "@/libs/cn";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CartGroup } from "./cart-group";
import { OrderSummary } from "./order-summary";
import { useBelowViewport } from "./use-below-viewport";

function CartSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]" aria-busy="true" aria-label="Loading cart">
      <div className="space-y-5">
        {[0, 1].map((i) => (
          <div key={i} className="h-64 animate-pulse rounded-xl bg-surface-muted" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-xl bg-surface-muted" />
    </div>
  );
}

export function CartView() {
  const { ready, lines, count } = useFreshCart();
  const { map: stores, isSuccess: storesLoaded } = useStoreMap();

  const groups = useMemo(
    () => groupLines(lines, stores, { storesLoaded }),
    [lines, stores, storesLoaded],
  );
  const blocked = groups.filter((group) => group.unavailable);
  // Priced on what can actually be ordered. Quoting delivery for a shop that
  // cannot take the order inflates the total the shopper is looking at.
  const orderable = useMemo(
    () => groups.filter((group) => !group.unavailable).flatMap((group) => group.lines),
    [groups],
  );
  const orderableSubtotal = useMemo(
    () => orderable.reduce((sum, line) => sum + lineUnitPrice(line) * line.quantity, 0),
    [orderable],
  );
  const { addresses } = useAddresses();
  const home = addresses.find((a) => a.isDefault) ?? addresses[0];
  const quote = useDeliveryQuote({
    subtotal: orderableSubtotal,
    region: home && (matchGhanaRegion(home.region) ?? undefined),
    pin: home && isPoint(home) ? home : null,
    items: orderable.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPrice: lineUnitPrice(l) })),
  });

  // Below lg the summary sits under every vendor group, so on a phone the
  // checkout button is several screens down. A slim bar carries the total and
  // the button until the summary itself scrolls into view.
  const [summaryRef, summaryBelow] = useBelowViewport<HTMLDivElement>([ready, lines.length]);

  if (!ready) return <CartSkeleton />;

  if (groups.length === 0) {
    return (
      <EmptyState
        as="h2"
        icon={<ShoppingBag className="size-7 text-muted" aria-hidden />}
        iconBadge
        title="Your cart is empty"
        description="Add items from any store. You can mix vendors and check out once."
        className="py-24"
        action={
          <ButtonLink href="/products" size="lg">
            Browse products
          </ButtonLink>
        }
      />
    );
  }

  const shipping = quotedShipping(quote.data);
  // Without a pinned address the price is worked out at checkout.
  const deliveryPending = quote.data ? "At checkout" : undefined;
  const packageFor = (storeId: string | null) => quote.data?.packages.find((p) => p.storeId === storeId);
  const canCheckout = blocked.length === 0;

  return (
    <div className="grid grid-cols-1 items-start gap-6 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 space-y-4 sm:space-y-5">
        {groups.map((group) => (
          <CartGroup key={group.storeId ?? "unknown"} group={group} pkg={packageFor(group.storeId)} deliveryPending={deliveryPending} priced={shipping !== null} />
        ))}
      </div>

      <div ref={summaryRef} className="min-w-0 lg:sticky lg:top-40">
      <OrderSummary
        // Totals describe what can be bought. Including a closed shop's items
        // would quote a figure the shopper cannot actually pay.
        totals={{
          items: orderableSubtotal,
          delivery: shipping,
          total: orderableSubtotal + (shipping ?? 0),
        }}
        deliveryNote={quote.data && shipping !== null ? visitsNote(quote.data.packages.length, quoteVisits(quote.data).length) : undefined}
        deliveryPending={deliveryPending}
        itemCount={blocked.length > 0 ? orderable.length : count}
      >
        {/* Checkout would refuse these anyway -- the server will not take an
            order for a shop that cannot sell -- but learning that after
            entering an address and choosing a payment method is the worst
            possible moment. The cart already knows. */}
        {blocked.length > 0 ? (
          <>
            <Button size="lg" variant="accent" className="w-full" disabled>
              Go to checkout
            </Button>
            <p className="mt-3 text-center text-xs text-warning">
              {blocked.length === 1
                ? "One shop in your cart isn’t taking orders. Remove its items to continue."
                : `${blocked.length} shops in your cart aren’t taking orders. Remove their items to continue.`}
            </p>
          </>
        ) : (
          <>
            <ButtonLink href="/checkout" size="lg" variant="accent" className="w-full">
              Go to checkout
            </ButtonLink>
            <p className="mt-3 text-center text-[13px] text-muted">You pay once, whichever shops you buy from.</p>
          </>
        )}
      </OrderSummary>
      </div>

      {/* Phones and tablets: total and checkout in thumb reach, above the
          bottom tab bar (3.5rem + safe area below 640px). Hidden once the
          summary's own button is on screen, so there are never two. */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 border-t border-line bg-background/95 backdrop-blur-xl transition-transform duration-200 motion-reduce:transition-none sm:bottom-0 sm:pb-[env(safe-area-inset-bottom)] lg:hidden no-print",
          !summaryBelow ? "pointer-events-none translate-y-full opacity-0" : "translate-y-0",
        )}
        aria-hidden={!summaryBelow || undefined}
        inert={!summaryBelow || undefined}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[13px] text-muted">
              Total{shipping === null ? ", before delivery" : ""}
            </p>
            <p className="truncate text-lg font-semibold tracking-tight tabular-nums">
              {formatMoney(orderableSubtotal + (shipping ?? 0))}
            </p>
          </div>
          {canCheckout ? (
            <ButtonLink href="/checkout" size="lg" variant="accent" className="shrink-0">
              Checkout
            </ButtonLink>
          ) : (
            <Button size="lg" variant="accent" className="shrink-0" disabled>
              Checkout
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
