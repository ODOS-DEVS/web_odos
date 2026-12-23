"use client";

import { ProductGrid, ProductGridSkeleton } from "@/components/product/product-grid";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { useCategories } from "@/hooks/use-catalog";
import { useHomeFeed } from "@/hooks/use-feed";
import type { FeedSection } from "@/services/feed.service";
import type { Category } from "@/types/catalog";
import { shelf } from "@/libs/home-rows";

/** Rows beyond this are more of the same; the catalogue is reachable without them. */
const MAX_SECTIONS = 3;

/**
 * Where a row's "see all" should go.
 *
 * Every entry here is a destination that actually holds what the row is
 * showing. The previous map sent `trending` to `/products?tag=popular`, a
 * filter exactly one product in a hundred satisfies — so the link under a full
 * row of trending products opened a near-empty page. A link that disappoints
 * is worse than no link, which is what the rows without an honest destination
 * get.
 */
function hrefFor(section: FeedSection, categories: Category[]): string | undefined {
  switch (section.key) {
    case "wishlist":
      return "/wishlist";
    case "category_spotlight": {
      // The API names the category rather than slugging it, so it is matched
      // against the live taxonomy instead of being slugified here — a guess at
      // the slug for "Beauty & Cosmetics" is a 404 waiting to happen.
      const match = categories.find((category) => category.name === section.category);
      return match ? `/categories/${match.slug}` : undefined;
    }
    case "recommended":
    case "trending":
      // No filter reproduces "what the model picked", so this points at the
      // catalogue rather than at a tag that would return almost nothing.
      return "/products";
    default:
      // `recently_viewed` among others: a history has no listing page, and
      // inventing one would be a link to somewhere that does not exist.
      return undefined;
  }
}

/**
 * The personalised rows: recommendations, trending, the week's spotlight
 * category, and — for a signed-in shopper — their own history and saved items.
 * All of it computed server-side by `/home-feed/`.
 *
 * Sections the API omits simply do not render, so a signed-out visitor sees
 * best-sellers and a returning one sees their own, without this page guessing
 * which. It is capped at three: the API can return five, and five near-identical
 * grids of eight is the same page scrolled three times.
 */
export function FeedSections({ limit }: { limit?: number | null } = {}) {
  const { data, isPending, isError } = useHomeFeed();
  const { data: categoryData } = useCategories();

  if (isPending) {
    return (
      <Container className="py-6">
        <div className="h-7 w-48 animate-pulse rounded-full bg-surface-muted" aria-busy="true" />
        <div className="mt-5">
          <ProductGridSkeleton count={4} />
        </div>
      </Container>
    );
  }

  // A feed failure must not take the homepage down — the catalogue sections around it still work.
  if (isError || !data?.sections.length) return null;

  return (
    <>
      {data.sections.filter((section) => section.products.length > 0).slice(0, MAX_SECTIONS).map((section) => (
        <Container key={section.key} className="py-6">
          <SectionHeading
            title={section.title}
            description={section.subtitle ?? undefined}
            href={hrefFor(section, categoryData ?? [])}
          />
          <div className="mt-5">
            <ProductGrid products={shelf(section.products, limit)} />
          </div>
        </Container>
      ))}
    </>
  );
}
