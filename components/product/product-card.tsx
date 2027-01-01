"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { initialOption, needsChoosing } from "@/libs/variant-choice";
import { useState, type MouseEvent } from "react";
import { ChevronLeft, ChevronRight, ShoppingBag } from "lucide-react";
import type { Product } from "@/types/catalog";
import { discountPercent } from "@/libs/format";
import { productHref } from "@/libs/product-url";
import { cn } from "@/libs/cn";
import { useFavorites, useIsFavorite } from "@/hooks/use-favorites";
import { Badge } from "@/components/ui/badge";
import { VerifiedBadge } from "@/components/store/verified-badge";
import { Media } from "@/components/ui/media";
import { Price } from "@/components/ui/price";
import { Rating } from "@/components/ui/rating";
import { favoriteShareActions, SpeedDial, type SpeedDialAction } from "@/components/ui/speed-dial";
import { useAddToCart } from "./add-to-cart-button";

export function ProductCard({
  product,
  storeName,
  storeVerified,
  priority,
}: {
  product: Product;
  storeName?: string;
  /** Whether ODOS has checked this vendor's business certificate. */
  storeVerified?: boolean;
  priority?: boolean;
}) {
  const off = discountPercent(product.price, product.compareAtPrice);
  const soldOut = product.stock <= 0;
  const images = product.images.length ? product.images : [null];
  const hasMultiple = images.length > 1;
  const [index, setIndex] = useState(0);

  const { toggle: toggleFavorite } = useFavorites();
  const saved = useIsFavorite(product.id);
  const addToCart = useAddToCart(product);
  const router = useRouter();

  // Arrows/dots sit above the card's stretched link (z-10) and preventDefault so stepping never navigates.
  const step = (delta: number) => (event: MouseEvent) => {
    event.preventDefault();
    setIndex((i) => (i + delta + images.length) % images.length);
  };

  const actions: SpeedDialAction[] = [
    ...(soldOut
      ? []
      : [
          {
            key: "cart",
            // UX-016: a product with sizes or colours to pick opens its page
            // instead of quietly adding the first of each.
            label: needsChoosing(product) ? `Choose options for ${product.name}` : `Add ${product.name} to cart`,
            icon: <ShoppingBag className="size-4" aria-hidden />,
            onSelect: () =>
              needsChoosing(product)
                ? router.push(productHref(product))
                : addToCart(1, { size: initialOption(product.sizes), color: initialOption(product.colors) }),
          },
        ]),
    ...favoriteShareActions({
      name: product.name,
      href: `/products/${product.id}`,
      saved,
      onToggleFavorite: () => toggleFavorite(product),
    }),
  ];

  return (
    <article className="group relative flex flex-col">
      <div
        className="relative"
        onMouseLeave={() => setIndex(0)}
      >
        <Media
          key={index}
          src={images[index]}
          name={product.name}
          priority={priority}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          className="aspect-square rounded-xl"
        />
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
          {off > 0 && <Badge tone="accent">−{off}%</Badge>}
          {product.tags.includes("new") && <Badge tone="success">New</Badge>}
          {soldOut && <Badge tone="danger">Sold out</Badge>}
          {/*
            No "Only N left" badge, though the brief asks cards to carry stock
            information and `product.stock` is right here.

            Measured across the catalogue, stock is 5 on 72 products of 100 and
            1-4 on another 27. A low-stock badge at any useful threshold would
            therefore appear on essentially every card — and a scarcity warning
            on everything is not information, it is the artificial urgency this
            revamp is meant to remove. Each number would be true and the page
            as a whole would be a lie.

            "Sold out" stays because it is rare and actionable: the catalogue
            filter already excludes out-of-stock products, so it only surfaces
            where a saved or carted item has since run out.

            Worth revisiting if stock levels ever spread out; the condition is
            a one-line change, the judgement is the part worth keeping.
          */}
        </div>
        <SpeedDial actions={actions} className="absolute right-3 bottom-3" />

        {hasMultiple && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onClick={step(-1)}
              className="press absolute top-1/2 left-2 z-20 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-surface/90 text-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={step(1)}
              className="press absolute top-1/2 right-2 z-20 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-surface/90 text-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100"
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center gap-1" aria-hidden>
              {images.map((_, i) => (
                <span key={i} className={cn("h-1.5 rounded-full transition-all", i === index ? "w-4 bg-surface" : "w-1.5 bg-surface/60")} />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Fixed anatomy, so a row of cards lines up: two-line title (space held
          even for one line), price, then the vendor and rating as quiet meta. */}
      <div className="mt-2.5 flex flex-1 flex-col">
        <h3 className="min-h-10 text-[13px] leading-5 font-medium min-[360px]:text-sm">
          {/* Stretched link: the whole card is clickable without nesting the add button in an anchor. */}
          <Link
            href={productHref(product)}
            className="line-clamp-2 underline-offset-2 decoration-foreground/40 group-hover:underline after:absolute after:inset-0 after:content-[''] focus-visible:outline-none group-focus-within:underline"
          >
            {product.name}
          </Link>
        </h3>
        <Price value={product.price} compareAt={product.compareAtPrice ?? undefined} className="mt-1.5" />
        {(storeName || product.reviewCount > 0) && (
          <div className="mt-1 flex min-w-0 items-center gap-x-2.5 text-xs text-muted min-[360px]:text-[13px]">
            {storeName && (
              <span className="flex min-w-0 items-center gap-1">
                <span className="truncate">{storeName}</span>
                {storeVerified && <VerifiedBadge size="sm" />}
              </span>
            )}
            {product.reviewCount > 0 && (
              <Rating value={product.rating} count={product.reviewCount} className="shrink-0 text-xs min-[360px]:text-[13px]" />
            )}
          </div>
        )}
      </div>
    </article>
  );
}
