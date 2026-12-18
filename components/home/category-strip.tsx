"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Category } from "@/types/catalog";
import { Media } from "@/components/ui/media";
import { cn } from "@/libs/cn";

/**
 * The categories, as round tiles.
 *
 * Round and compact on purpose. The hero directly above already shows three
 * categories as large rectangular artwork, and repeating that shape here would
 * make the first two screens of the marketplace the same four pictures twice.
 * This section's job is the opposite one: show the shopper *all* of it, at a
 * glance, in less height than one hero tile.
 *
 * It scrolls on a phone and becomes a grid from `sm` up, where all seven fit on
 * one row and nothing has to be discovered by swiping.
 *
 * Each tile links to the category's own page rather than to a filtered product
 * grid. `/categories/<slug>` is where that content lives -- it has the
 * subcategories, its own title and description, and a hand-off to the full
 * filterable listing -- and it is where `/categories` sends people, so the two
 * routes into a category now agree.
 */
export function CategoryStrip({ categories }: { categories: Category[] }) {
  const pathname = usePathname();

  return (
    <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-5 overflow-x-auto overscroll-x-contain px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-x-4 sm:gap-y-6 sm:overflow-visible sm:px-0 md:grid-cols-5 lg:grid-cols-7">
      {categories.map((category) => {
        const href = `/categories/${category.slug}`;
        const current = pathname === href;

        return (
          <li key={category.id} className="shrink-0 sm:shrink">
            <Link
              href={href}
              aria-current={current ? "page" : undefined}
              className="press group flex w-20 snap-start flex-col items-center gap-2.5 sm:w-full"
            >
              <Media
                src={category.imageUrl}
                name={category.name}
                sizes="96px"
                className={cn(
                  "size-20 rounded-full ring-2 transition-[box-shadow,transform] duration-200 ease-[var(--ease-snap)] group-hover:-translate-y-0.5 motion-reduce:transform-none sm:size-24",
                  current ? "ring-accent" : "ring-transparent group-hover:ring-foreground",
                )}
              />
              <span className="flex min-w-0 flex-col items-center gap-0.5">
                <span
                  className={cn(
                    "line-clamp-2 text-center text-sm font-medium",
                    current && "text-accent",
                  )}
                >
                  {category.name}
                </span>
                {/*
                  Only shown when the API counted it. The count is optional by
                  design: an older deployment does not send it, and inventing
                  one from however many products a page happens to have loaded
                  is how "2 products" ends up printed under a category holding
                  nineteen.
                */}
                {category.productCount !== null && (
                  <span className="text-center text-[11px] text-muted tabular-nums">
                    {category.productCount} {category.productCount === 1 ? "item" : "items"}
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Holds the strip's height while the taxonomy and its counts arrive.
 *
 * Without it the section collapsed to its heading and then pushed the rest of
 * the page down a moment later -- and this sits directly under the fold, so
 * that shift lands on whatever the shopper was about to tap.
 */
export function CategoryStripSkeleton({ count = 7 }: { count?: number }) {
  return (
    <ul
      className="no-scrollbar -mx-4 flex gap-5 overflow-hidden px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-x-4 sm:gap-y-6 sm:px-0 md:grid-cols-5 lg:grid-cols-7"
      aria-busy="true"
      aria-label="Loading categories"
    >
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex w-20 shrink-0 flex-col items-center gap-2.5 sm:w-full sm:shrink">
          <span className="size-20 animate-pulse rounded-full bg-surface-muted sm:size-24" />
          <span className="h-3.5 w-14 animate-pulse rounded bg-surface-muted" />
        </li>
      ))}
    </ul>
  );
}
