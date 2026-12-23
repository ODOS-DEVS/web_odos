"use client";

import { useMemo } from "react";
import { ArrowRight, ImageOff } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { buttonStyles } from "@/components/ui/button";
import { useRotatingWindow } from "@/hooks/use-rotating-window";
import { cn } from "@/libs/cn";
import { discountPercent, formatMoney } from "@/libs/format";
import { productHref } from "@/libs/product-url";
import { TILE_BACKGROUNDS, type Tile } from "@/libs/home-editorial";
import type { Product } from "@/types/catalog";

/** One hero plus two rows. The deals query returns up to 12, so this is a page of them. */
const TILE_COUNT = 3;

function toTile(product: Product, index: number): Tile {
  const off = discountPercent(product.price, product.compareAtPrice);
  return {
    id: product.id,
    href: productHref(product),
    // "TODAY'S BEST DEAL" per the approved design. Still only on a real
    // markdown: a full-price product topping the collage up says "NEW IN",
    // because calling it a deal would promise a discount that does not exist.
    // The saving is not lost -- the struck-through original price below shows
    // it, and shows the actual amount rather than a percentage.
    eyebrow: off ? "TODAY'S BEST DEAL" : "NEW IN",
    cta: off ? "Shop this deal" : "Shop now",
    title: product.name,
    price: formatMoney(product.price),
    originalPrice: product.compareAtPrice ? formatMoney(product.compareAtPrice) : "",
    imageSrc: product.images[0] ?? "",
    bgClass: TILE_BACKGROUNDS[index % TILE_BACKGROUNDS.length],
    layout: index === 0 ? "hero" : "row",
  };
}

/**
 * The discounted-product collage.
 *
 * It renders what it is handed and fetches nothing. It used to do both: it
 * queried the markdowns itself, found too few to fill three tiles, and topped
 * the collage up with ordinary recent products captioned "NEW IN". That is how
 * a section headed with deals came to be mostly things that were not reduced.
 * Choosing what belongs in a deals block is the deals section's job, and it
 * only reaches for this layout when there are genuinely enough markdowns to
 * fill it.
 *
 * Two earlier fixes are still load-bearing and worth keeping in view:
 *
 * - The hero's title is fluid and capped at two lines. It was a flat 68px, so
 *   a two-word product name fitted and "Classic Men Sleeves" wrapped, pushed
 *   the price past the bottom of the card and clipped it. The card is a column
 *   where the image gives way, so the price can never be what gets pushed out.
 * - It pages through everything it is given, pausing while anyone is looking
 *   at it, rather than showing the same three products forever.
 */
export function PromoCollage({ products }: { products: Product[] }) {
  const pool = useMemo(() => products, [products]);

  const { page, pageIndex, pageCount, goTo, pauseHandlers } = useRotatingWindow(
    pool,
    TILE_COUNT,
  );

  // A final page with one item would rotate into a half-empty collage, so fall
  // back to the top of the list to fill it.
  const filled = page.length === TILE_COUNT ? page : pool.slice(0, TILE_COUNT);
  const tiles = filled.map(toTile);

  // The page after this one, rendered as hidden preloads. Without it every
  // rotation starts with an empty frame while the next photo downloads, which
  // is the one thing that makes an automatic carousel feel broken.
  const upcoming = useMemo(() => {
    if (pageCount < 2) return [];
    const next = (pageIndex + 1) % pageCount;
    return pool
      .slice(next * TILE_COUNT, next * TILE_COUNT + TILE_COUNT)
      .map((product) => product.images[0])
      .filter(Boolean);
  }, [pool, pageIndex, pageCount]);

  if (tiles.length === 0) return null;

  const [hero, ...rest] = tiles;

  return (
    <div {...pauseHandlers}>
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        {/* Keyed by product: without it React reuses the <img> across a
            rotation and the browser keeps painting the old photo until the
            new one decodes, so the hero showed a shirt captioned "Aqua Rich
            Brightening Body Oil". */}
        <PromoTileCard key={hero.id} tile={hero} className="lg:min-h-115" />
        {rest.length > 0 && (
          // auto-rows-fr so two tiles split the hero's height evenly; with one
          // the row sizes to its content instead of stretching into a slab.
          <div
            className={cn(
              "grid grid-cols-1 gap-3 sm:gap-4",
              rest.length > 1 && "lg:auto-rows-fr",
            )}
          >
            {rest.map((tile) => (
              <PromoTileCard key={tile.id} tile={tile} />
            ))}
          </div>
        )}
      </div>

      {upcoming.length > 0 && (
        <div aria-hidden className="pointer-events-none absolute size-0 overflow-hidden">
          {upcoming.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element -- a 1px warm-up, not a rendered image.
            <img key={src} src={src} alt="" width={1} height={1} loading="eager" decoding="async" />
          ))}
        </div>
      )}

      {pageCount > 1 && (
        <div className="mt-3 flex items-center justify-center gap-2 sm:mt-4">
          {Array.from({ length: pageCount }, (_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => goTo(index)}
              aria-label={`Show deals ${index + 1} of ${pageCount}`}
              aria-current={index === pageIndex ? "true" : undefined}
              className={cn(
                "press h-1.5 rounded-full transition-all duration-300",
                index === pageIndex
                  ? "w-6 bg-accent"
                  : "w-1.5 bg-line hover:bg-muted",
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * A blurred copy of the tile's own photo, filling the space the contained image
 * leaves behind.
 *
 * The photo itself stays `object-contain` for the reason recorded below -- a
 * vendor uploads whatever shape their camera gave them, and cropping to fill was
 * cutting the tops off garments and the ends off bottles. But a flat tint behind
 * a portrait photo in a wide box reads as a letterboxed mistake however pale it
 * is, which is exactly how it looked on the live homepage.
 *
 * Scaled past the edges so the blur has no visible border, and `aria-hidden`
 * because it is the same picture twice and a screen reader should hear about it
 * once.
 */
function TileBackdrop({ src }: { src: string }) {
  return (
    <Image
      src={src}
      alt=""
      aria-hidden
      fill
      // Only ever rendered behind a contained image, so it never needs to be
      // sharp -- a small source is enough and costs almost nothing.
      sizes="320px"
      className="scale-125 object-cover blur-2xl saturate-[1.35] opacity-45 motion-reduce:transform-none"
    />
  );
}

/**
 * The tile's picture, or a quiet stand-in when the vendor hasn't uploaded one.
 * A deal can be listed without photos; passing next/image an empty `src` makes
 * the browser refetch the page and logs an error, so a missing photo renders
 * no <img> at all.
 */
function TilePhoto({ src, alt, sizes }: { src: string; alt: string; sizes: string }) {
  if (!src) {
    return (
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 text-white/55">
        <ImageOff className="size-6 sm:size-7" aria-hidden />
        <span className="text-[10px] font-medium sm:text-xs">No photo yet</span>
      </div>
    );
  }
  return (
    <>
      <TileBackdrop src={src} />
      <Image
        src={src}
        alt={alt}
        fill
        className="z-10 object-contain object-center p-2 transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none sm:p-3"
        sizes={sizes}
      />
    </>
  );
}

function PromoTileCard({ tile, className }: { tile: Tile; className?: string }) {
  if (tile.layout === "hero") {
    return (
      <Link
        href={tile.href}
        className={cn(
          "group grid min-h-36 grid-cols-[minmax(0,40%)_1fr] gap-3 rounded-2xl p-3 touch-manipulation select-none transition-transform duration-300 ease-out active:scale-[0.99] sm:min-h-44 sm:grid-cols-[minmax(0,36%)_1fr] sm:gap-5 sm:rounded-3xl sm:p-4 lg:flex lg:flex-col lg:gap-0 hover:-translate-y-1",
          tile.bgClass,
          className,
        )}
      >
        {/* On desktop the image takes the slack (`flex-1 min-h-0`) so a long
            title lengthens the card's text block rather than overflowing it.

            `object-contain` rather than `cover`: vendors upload whatever shape
            their camera gave them, and cropping to fill was cutting the tops
            off garments and the ends off bottles. The pale backdrop is what
            makes containing look deliberate instead of letterboxed, and it
            stays legible whichever tile colour this card drew. */}
        <div className="relative aspect-square h-full min-h-0 w-full overflow-hidden rounded-xl bg-white/[0.07] sm:rounded-2xl lg:mb-5 lg:aspect-auto lg:h-auto lg:min-h-48 lg:flex-1">
          <TilePhoto src={tile.imageSrc} alt={tile.title} sizes="(min-width: 1280px) 43vw, (min-width: 1024px) 46vw, 38vw" />
        </div>

        <div className="flex min-w-0 flex-grow flex-col justify-center pr-1 lg:flex-grow-0 lg:shrink-0 lg:justify-end lg:px-2 lg:pb-2">
          <div className="mb-1 flex items-center justify-between sm:mb-2 lg:mb-3">
            <p className="text-[9px] font-bold uppercase tracking-wider text-accent-on-dark min-[380px]:text-[10px] sm:text-xs lg:text-sm">
              {tile.eyebrow}
            </p>
            <span
              className={buttonStyles({
                size: "sm",
                className: "hidden lg:flex w-fit gap-2 rounded-full border-none bg-white/10 text-white px-4 transition-colors group-hover:bg-white/20",
              })}
            >
              {tile.cta}
              <ArrowRight className="size-4 text-accent-on-dark" aria-hidden />
            </span>
          </div>

          {/* Fluid rather than a fixed 68px, and never more than two lines:
              that combination is what used to push the price off the card. */}
          <h3 className="mb-1 line-clamp-2 text-lg font-extrabold uppercase leading-[1.05] tracking-tight text-white min-[380px]:text-2xl sm:text-3xl lg:mb-2 lg:text-[clamp(2rem,3.4vw,3.75rem)]">
            {tile.title}
          </h3>

          <div className="flex flex-col items-start gap-2 lg:flex-row lg:items-end lg:justify-between lg:gap-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 lg:gap-3">
              <span className="text-sm font-bold text-white sm:text-lg lg:text-2xl">{tile.price}</span>
              <span className="text-[11px] text-white/50 line-through decoration-1 sm:text-sm lg:text-base">{tile.originalPrice}</span>
            </div>
            <span
              className={buttonStyles({
                size: "sm",
                className: "flex h-8 w-fit gap-1.5 rounded-full border-none bg-white/10 px-3 text-[11px] text-white transition-colors sm:h-9 sm:px-4 sm:text-xs lg:hidden group-hover:bg-white/20",
              })}
            >
              {tile.cta}
              <ArrowRight className="size-3.5 text-accent-on-dark sm:size-4" aria-hidden />
            </span>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={tile.href}
      className={cn(
        "group grid min-h-36 grid-cols-[minmax(0,40%)_1fr] items-center gap-3 rounded-2xl p-3 touch-manipulation select-none transition-transform duration-300 ease-out active:scale-[0.99] sm:min-h-44 sm:grid-cols-[minmax(0,36%)_1fr] sm:gap-5 sm:rounded-3xl sm:p-4 lg:h-full lg:grid-cols-[minmax(0,45%)_1fr] lg:gap-6 hover:-translate-y-1",
        tile.bgClass,
        className
      )}
    >
      {/* Square at every width. The 5/4 desktop crop meant the same product
          was framed differently on a phone and a laptop, and tall bottles lost
          their caps on one of them. */}
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-white/[0.07] sm:rounded-2xl">
        <TilePhoto src={tile.imageSrc} alt={tile.title} sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 22vw, 38vw" />
      </div>

      <div className="flex min-w-0 flex-col justify-center py-1 pr-1 sm:py-2 sm:pr-3 lg:pr-4">
        <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-accent-on-dark min-[380px]:text-[10px] sm:mb-1.5 sm:text-xs">
          {tile.eyebrow}
        </p>
        <h3 className="mb-1 line-clamp-2 text-base font-extrabold uppercase leading-tight text-white min-[380px]:text-lg sm:mb-1.5 sm:text-xl lg:text-[clamp(1.1rem,1.6vw,1.75rem)]">
          {tile.title}
        </h3>
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 sm:mb-4">
          <span className="text-sm font-bold text-white sm:text-base lg:text-lg">{tile.price}</span>
          <span className="text-[11px] text-white/50 line-through decoration-1 sm:text-sm">{tile.originalPrice}</span>
        </div>
        <span
          className={buttonStyles({
            size: "sm",
            className: "h-8 w-fit gap-1.5 rounded-full border-none bg-white/10 px-3 py-1.5 text-[11px] text-white transition-colors sm:h-9 sm:px-4 sm:text-xs group-hover:bg-white/20",
          })}
        >
          {tile.cta}
          <ArrowRight className="size-3.5 text-accent-on-dark" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
