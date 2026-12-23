"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight, PackageCheck, Truck } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Media } from "@/components/ui/media";
import { cn } from "@/libs/cn";
import { useQuery } from "@tanstack/react-query";
import { useCampaigns } from "@/hooks/use-catalog";
import { catalogQueries } from "@/services/queries";
import { hueFromSeed } from "@/libs/seed";
import { isOwnedImage } from "@/libs/image-host";
import { useStockedCategories } from "@/hooks/use-stocked-categories";

/**
 * The hero.
 *
 * The headline names the three things ODOS is before it explains any of them:
 * the products, the shops behind them, and the single place they share. The
 * supporting line carries the local identity -- these are Ghanaian businesses --
 * and the promise that matters most on a multi-vendor site, which is that many
 * of them still mean one checkout.
 *
 * No search box here. The header carries one on every page -- inline at `md`
 * and up, a full-width row of its own below that -- and it is sticky, so it is
 * never further than the top of the screen. A second box in the fold was the
 * same affordance twice within one screenful.
 *
 * The hero does carry **the campaign running right now**, as a line rather than
 * a banner. One campaign is live; giving it a slab here would push the
 * catalogue below the fold to advertise something the page shows again further
 * down.
 *
 * The collage tiles are drawn from categories that actually hold stock. Books &
 * Stationery was one of the three and sells nothing, so a third of the hero
 * pointed at an empty page.
 */
export function Hero() {
  const { categories, isPending: categoriesPending } = useStockedCategories();
  const { data: campaignData } = useCampaigns();

  const tiles = categories.slice(0, 3);
  // Keep the collage shape even before data arrives.
  const slots = [0, 1, 2].map((i) => tiles[i]);

  // UX-003: each tile shows a real listing's photograph from its category,
  // picked on the server (see libs/hero-photos.ts) so it is in the HTML. A
  // category with no photograph we host shows its name set as type; while the
  // answer is coming the tile is a plain placeholder -- never initials.
  const slugs = categoriesPending ? [] : tiles.map((category) => category.slug);
  const photos = useQuery(catalogQueries.heroPhotos(slugs));
  const photoFor = (index: number) => {
    const category = slots[index];
    if (!category) return null;
    if (category.imageUrl && isOwnedImage(category.imageUrl)) return { src: category.imageUrl, alt: category.name };
    return photos.data?.[category.slug] ?? null;
  };
  const settled = photos.isSuccess || photos.isError;

  // Featured first, then whatever the admin ranked highest -- the same order
  // the campaigns section uses, so the hero never advertises a different
  // campaign from the one shown below it.
  const campaign = [...(campaignData ?? [])].sort(
    (a, b) => Number(b.isFeatured) - Number(a.isFeatured) || b.displayPriority - a.displayPriority,
  )[0];

  return (
    <section className="overflow-hidden border-b border-line">
      <Container className="grid grid-cols-1 items-center gap-8 py-10 min-[400px]:gap-10 min-[400px]:py-12 sm:py-14 md:grid-cols-[minmax(0,1fr)_minmax(17rem,0.8fr)] md:gap-8 md:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,0.72fr)] lg:gap-20 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:gap-16">
        <div className="rise-in max-w-xl">
          <p className="mb-3 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-accent-soft px-2.5 py-1.5 text-[10px] leading-tight font-medium text-accent min-[400px]:gap-2 min-[400px]:px-3 min-[400px]:text-xs">
            <Truck className="size-3.5" aria-hidden />
            Every vendor delivers their own part
          </p>
          {/* Three lines, broken by hand rather than left to wrap: the rhythm
              is what the sentence is doing -- what you want, who sells it, and
              where it all is -- and a soft wrap at an arbitrary width loses it.
              The accent falls on the last line because that is the claim, not
              the subject.

              `md` is deliberately *smaller* than `sm`, which looks like a typo
              and is not: 768px is where the collage moves alongside the text
              and halves the column it lives in. At the `sm` size "Everything
              you love." no longer fits that narrower column and wrapped to a
              fourth line, breaking the phrase in the middle. Every size here is
              the largest that still holds the longest line in one piece. */}
          <h1 className="text-[1.75rem] leading-[1.06] font-semibold tracking-[-0.03em] min-[360px]:text-[2rem] sm:text-[2.75rem] md:text-[2rem] lg:text-[3rem] xl:text-[3.5rem]">
            Everything you love.
            <br />
            Every store.
            <br />
            <span className="whitespace-nowrap text-accent">One marketplace.</span>
          </h1>
          <p className="mt-4 max-w-md text-[13px] leading-[1.55] text-muted min-[360px]:text-sm min-[360px]:leading-6 sm:text-base sm:leading-7">
            Discover products, explore trusted Ghanaian stores, find great deals and shop from
            multiple vendors with one convenient checkout.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-1.5 min-[320px]:gap-2 min-[360px]:flex min-[360px]:flex-wrap min-[360px]:gap-3">
            <ButtonLink
              href="/products"
              size="md"
              variant="primary"
              className="h-10 w-full gap-1 px-1.5 text-[11px] min-[320px]:gap-1.5 min-[320px]:text-xs min-[360px]:h-11 min-[360px]:w-auto min-[360px]:gap-2 min-[360px]:px-5 min-[360px]:text-sm"
            >
              Start shopping
              <ArrowRight className="hidden size-3.5 shrink-0 min-[320px]:block min-[360px]:size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink
              href="/stores"
              size="md"
              variant="outline"
              className="h-10 w-full px-1.5 text-[11px] min-[320px]:text-xs min-[360px]:h-11 min-[360px]:w-auto min-[360px]:px-5 min-[360px]:text-sm"
            >
              Browse stores
            </ButtonLink>
          </div>

          {campaign && (
            <Link
              href={`/campaigns/${campaign.slug}`}
              className="press group mt-4 inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface py-1.5 pr-3 pl-1.5 text-xs transition-colors hover:border-foreground/40 min-[400px]:mt-5 sm:text-sm"
            >
              <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-foreground sm:text-xs">
                Now on
              </span>
              <span className="min-w-0 truncate font-medium">{campaign.title}</span>
              <ArrowRight
                className="size-3.5 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5 sm:size-4"
                aria-hidden
              />
            </Link>
          )}

          <p className="mt-4 inline-flex items-start gap-2 text-[11px] leading-4 text-muted min-[400px]:mt-5 min-[400px]:text-xs sm:items-center sm:text-sm">
            <PackageCheck className="size-4 text-success" aria-hidden />
            Track every package separately, right up to your door
          </p>
        </div>

        <div
          className="rise-in mx-auto grid w-full max-w-md grid-cols-2 gap-2 min-[400px]:gap-3 sm:gap-4 lg:max-w-[34rem] xl:max-w-[39rem]"
          style={{ "--i": 2 } as CSSProperties}
        >
          {slots.map((category, index) => {
            const photo = photoFor(index);
            const src = photo?.src ?? null;
            const typographic = Boolean(category) && !src && settled;
            const waiting = !src && !typographic;
            const tile = (
              <>
                {typographic && category ? (
                  <div
                    className="flex size-full items-start p-4 sm:p-6"
                    style={{ backgroundColor: `oklch(0.94 0.04 ${hueFromSeed(category.name)})` }}
                  >
                    <p
                      className={cn(
                        "font-semibold leading-[1.05] tracking-[-0.02em] text-foreground",
                        index === 0 ? "text-2xl sm:text-4xl" : "text-lg sm:text-2xl",
                      )}
                    >
                      {category.name}
                    </p>
                  </div>
                ) : waiting ? (
                  <div className="size-full animate-pulse bg-surface-muted motion-reduce:animate-none" />
                ) : (
                  <Media
                    src={src}
                    name={photo?.alt ?? category?.name ?? "ODOS"}
                    priority
                    sizes={index === 0 ? "(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, 50vw" : "(min-width: 1280px) 15vw, (min-width: 1024px) 20vw, 45vw"}
                    className="size-full"
                    imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
                  />
                )}
                {category && src && (
                  <div className="absolute inset-x-1.5 bottom-1.5 rounded-lg bg-black/75 px-2 py-1.5 text-white backdrop-blur-md min-[400px]:inset-x-2 min-[400px]:bottom-2 min-[400px]:rounded-xl min-[400px]:px-3 min-[400px]:py-2 sm:inset-x-3 sm:bottom-3 sm:rounded-2xl sm:px-4 sm:py-3">
                    <p className="truncate text-[11px] leading-tight font-semibold min-[400px]:text-xs sm:text-sm">{category.name}</p>
                    <p className="mt-0.5 text-[9px] leading-tight text-white/75 min-[400px]:text-[10px] sm:text-xs">Shop now</p>
                  </div>
                )}
              </>
            );
            // UX-003: three tiles in a 2×2 grid always left one cell empty.
            // Now the first tile is tall and spans both rows, with two
            // squares beside it, so the collage is always full.
            const box = cn(
              "group relative overflow-hidden rounded-xl bg-surface-muted min-[400px]:rounded-2xl sm:rounded-3xl",
              index === 0 ? "row-span-2" : "aspect-square",
            );
            return category ? (
              <Link key={category.id} href={`/categories/${category.slug}`} className={box}>
                {tile}
              </Link>
            ) : (
              <div key={index} className={box} aria-hidden>
                {tile}
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
