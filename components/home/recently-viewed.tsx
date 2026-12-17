"use client";

import Link from "next/link";
import { Container } from "@/components/ui/container";
import { Media } from "@/components/ui/media";
import { SectionHeading } from "@/components/ui/section-heading";
import { useRecentlyViewed } from "@/hooks/use-recently-viewed";
import { productHref } from "@/libs/product-url";

/**
 * Pick up where you left off — for shoppers the server cannot remember.
 *
 * The API fills a `recently_viewed` home-feed section from the views
 * `useRecordProductView` reports, but that call returns early when nobody is
 * signed in, because events are attributed to a user. Most of a marketplace's
 * traffic is signed out, so for most visitors the site forgot them the moment
 * they left a product page.
 *
 * This renders the device's own list instead, and **only** when the API has
 * not supplied one — a signed-in shopper's server history is the better answer
 * because it crosses devices, and showing both would be the same row twice.
 *
 * Nothing here leaves the browser. It is also why these are pictures and names
 * and not prices: a price captured when someone looked can be wrong by the
 * time they look again, and the product page states the current one.
 */
export function RecentlyViewed({ hidden = false, limit }: { hidden?: boolean; limit?: number | null }) {
  const { items, clear } = useRecentlyViewed();

  // Two is a row; one is a reminder of the page you just closed.
  if (hidden || items.length < 2) return null;

  return (
    <Container className="mt-20">
      <SectionHeading title="Pick up where you left off" description="Products you looked at on this device." />
      <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-5 gap-4 overflow-x-auto overscroll-x-contain px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-6">
        {items.slice(0, limit ?? items.length).map((item) => (
          <li key={item.productId} className="w-32 shrink-0 snap-start sm:w-auto sm:shrink">
            <Link
              href={productHref({ id: item.productId, name: item.name })}
              className="press group block touch-manipulation select-none"
            >
              <Media
                src={item.imageUrl}
                name={item.name}
                sizes="(min-width: 1024px) 15vw, (min-width: 640px) 22vw, 33vw"
                className="aspect-square rounded-2xl"
                imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
              />
              <p className="mt-2.5 line-clamp-2 text-[13px] leading-snug font-medium">{item.name}</p>
            </Link>
          </li>
        ))}
      </ul>
      {/* A browsing history should always be erasable from the device holding
          it, and without going looking for a settings page to do it. */}
      <button
        type="button"
        onClick={clear}
        className="press mt-4 text-xs text-muted underline underline-offset-2 hover:text-foreground"
      >
        Clear this list
      </button>
    </Container>
  );
}
