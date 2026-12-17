import type { CSSProperties } from "react";
import type { Product, Store } from "@/types/catalog";
import { cn } from "@/libs/cn";
import { CardSkeleton } from "@/components/ui/card-skeleton";
import { ProductCard } from "./product-card";

export function ProductGrid({
  products,
  stores,
  columns = 4,
  className,
  scrollOnMobile = true,
  priority = false,
}: {
  products: Product[];
  /** id → Store, used to label each card with its vendor. */
  stores?: Map<string, Store>;
  /** Max columns at `lg`. Use 3 next to a sidebar. */
  columns?: 3 | 4;
  className?: string;
  /** Set false to stack cards vertically on mobile instead of a horizontal snap-scroll row. */
  scrollOnMobile?: boolean;
  /**
   * Whether this grid's first row is above the fold.
   *
   * Off by default, and that default is the point. Every grid used to mark its
   * first four images `priority`, which is a declaration that the browser
   * should fetch them ahead of everything else. The home page carries five
   * grids, so twenty images were competing for that privilege and eighteen of
   * them were below the fold — the net effect of prioritising everything is
   * prioritising nothing, while the bandwidth is spent anyway.
   *
   * Only the grid a visitor actually sees first should set this.
   */
  priority?: boolean;
}) {
  return (
    <ul
      className={cn(
        "gap-4",
        scrollOnMobile
          ? "no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-5 overflow-x-auto overscroll-x-contain px-5 pb-1 sm:mx-0 sm:px-0 sm:pb-0"
          : "grid grid-cols-2 gap-x-3",
        "sm:grid sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 sm:overflow-visible",
        columns === 4 && "lg:grid-cols-4",
        className,
      )}
    >
      {products.map((product, index) => (
        <li
          key={product.id}
          className={cn("rise-in sm:w-auto sm:shrink", scrollOnMobile ? "w-[84%] shrink-0 snap-start" : "w-full")}
          // Short stagger, capped so long lists never feel slow.
          style={{ "--i": Math.min(index, 8) } as CSSProperties}
        >
          <ProductCard
            product={product}
            storeName={product.storeId ? stores?.get(product.storeId)?.name : undefined}
            storeVerified={
              product.storeId ? stores?.get(product.storeId)?.verificationStatus === "verified" : undefined
            }
            priority={priority && index < 4}
          />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({
  count = 8,
  className,
  scrollOnMobile = true,
}: {
  count?: number;
  className?: string;
  scrollOnMobile?: boolean;
}) {
  return (
    <ul
      className={cn(
        "gap-4",
        scrollOnMobile ? "no-scrollbar -mx-4 flex overflow-hidden px-5 sm:mx-0 sm:px-0" : "grid grid-cols-2 gap-x-3",
        "sm:grid sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-4",
        className,
      )}
      aria-busy="true"
      aria-label="Loading products"
    >
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className={cn("sm:w-auto sm:shrink", scrollOnMobile ? "w-[84%] shrink-0" : "w-full")}>
          <CardSkeleton />
        </li>
      ))}
    </ul>
  );
}
