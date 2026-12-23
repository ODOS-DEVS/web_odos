/**
 * Photographs for the home hero's category tiles (UX-003).
 *
 * Round 1 borrowed "a listing's photo" per category on the client, from the
 * first six listings, without asking whether the photo was one the site may
 * show. A tile whose first listings had no photo, or only a foreign-hosted one
 * that `Media` declines, fell back to initials -- three flat blocks reading
 * F / GF / PE at 1440. These helpers pick, per category, the first listing with
 * a photo we host, from a larger sample, and run on the server so the tiles
 * arrive in the HTML already photographed.
 */
export type HeroPhoto = { src: string; alt: string };

type Listing = { name: string; images: readonly string[] };
type Categorised = { slug: string; productCount: number | null };

/** How many listings per category to look through for a photograph. */
export const HERO_PHOTO_SAMPLE = 24;

/** The first listing with a photo we host, or null so the tile sets its name in type instead. */
export function pickHeroPhoto(listings: readonly Listing[], isOwned: (src: string) => boolean): HeroPhoto | null {
  for (const listing of listings) {
    const src = listing.images.find((image) => image && isOwned(image));
    if (src) return { src, alt: listing.name };
  }
  return null;
}

/**
 * The hero's three categories, worked out the way `useStockedCategories` does
 * (taxonomy order; counted ones need stock; an unanswered probe counts as
 * stocked), so the server prefetches exactly the key the client asks for.
 */
export function heroCategorySlugs<C extends Categorised>(
  categories: readonly C[],
  probeFound: (slug: string) => boolean | undefined,
): string[] {
  return categories
    .filter((category) =>
      category.productCount !== null ? category.productCount > 0 : probeFound(category.slug) ?? true,
    )
    .slice(0, 3)
    .map((category) => category.slug);
}
