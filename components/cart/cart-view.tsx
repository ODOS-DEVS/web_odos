"use client";

import { useMemo } from "react";
import { ShoppingBag } from "lucide-react";
import { useStoreMap } from "@/hooks/use-catalog";
import { useCart } from "@/hooks/use-cart";
import { useDeliveryQuote } from "@/hooks/use-delivery-quote";
import { groupLines, lineUnitPrice } from "@/libs/cart";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CartGroup } from "./cart-group";
import { OrderSummary } from "./order-summary";

function CartSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]" aria-busy="true" aria-label="Loading cart">
      <div className="space-y-5">
        {[0, 1].map((i) => (
          <div key={i} className="h-64 animate-pulse rounded-2xl bg-surface-muted" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl bg-surface-muted" />
    </div>
  );
}

export function CartView() {
  const { ready, lines, subtotal, count } = useCart();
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
  const quote = useDeliveryQuote({
    subtotal,
    items: orderable.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPrice: lineUnitPrice(l) })),
  });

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

  const shipping = quote.data?.shippingAmount ?? null;
  const packageFor = (storeId: string | null) => quote.data?.packages.find((p) => p.storeId === storeId);

  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="space-y-5">
        {groups.map((group) => (
          <CartGroup key={group.storeId ?? "unknown"} group={group} pkg={packageFor(group.storeId)} />
        ))}
      </div>

      <OrderSummary
        // Totals describe what can be bought. Including a closed shop's items
        // would quote a figure the shopper cannot actually pay.
        totals={{
          items: orderableSubtotal,
          delivery: shipping,
          total: orderableSubtotal + (shipping ?? 0),
          vendors: groups.length - blocked.length,
        }}
        className="lg:sticky lg:top-40"
      >
        {/* Checkout would refuse these anyway -- the server will not take an
            order for a shop that cannot sell -- but learning that after
            entering an address and choosing a payment method is the worst
            possible moment. The cart already knows. */}
        {blocked.length > 0 ? (
          <>
            <Button size="lg" variant="accent" className="w-full" disabled>
              Checkout · {orderable.length} {orderable.length === 1 ? "item" : "items"}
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
              Checkout · {count} {count === 1 ? "item" : "items"}
            </ButtonLink>
            <p className="mt-3 text-center text-xs text-muted">You pay once. Each vendor delivers their own package.</p>
          </>
        )}
      </OrderSummary>
    </div>
  );
}
