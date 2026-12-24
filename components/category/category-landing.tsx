"use client";

import Link from "next/link";
import { notFound, useSearchParams } from "next/navigation";
import { ChevronRight, PackageSearch } from "lucide-react";
import { FilterChip } from "@/components/product/filter-chip";
import { ProductGrid, ProductGridSkeleton } from "@/components/product/product-grid";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { SectionHeading } from "@/components/ui/section-heading";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { newestFirst } from "@/libs/catalog";
import { buildHref } from "@/libs/url";
import { catalogQueries } from "@/services/queries";
import { useCategories, useStoreMap } from "@/hooks/use-catalog";

/**
 * The endpoint's own ceiling. Reaching it means the category holds more than
 * this page loaded, which is what `countLabel` reports with a "+".
 */
const CATEGORY_PAGE_LIMIT = 100;

/**
 * A category's own page: its types, its newest arrivals and what is in it.
 *
 * Distinct from `/products?category=slug`, which is the full filterable grid. This is the
 * browsable entry point that earns its own URL and metadata, and hands off to that grid for
 * anything more specific.
 *
 * The products are asked for **by category**, not filtered out of the general
 * listing. That listing is capped at 100 rows across the whole catalogue, so
 * narrowing it in the browser showed whatever of this category happened to
 * fall inside those 100 -- which on staging meant Gents showed 2 products of
 * 19, Beauty & Cosmetics 33 of 58, and Baby & Toddler and Hair & Wigs rendered
 * "Nothing in this category yet" over 12 and 9 products respectively. A
 * category that sorts past the first hundred was invisible on its own page.
 *
 * "Shop by type" narrows this page rather than leaving it. The chips used to
 * link into `/products?category=…&subcategory=…`, so choosing a type threw away
 * the page you were reading — its heading, its newest arrivals, the rest of its
 * types — to show the same products in a different grid. Choosing one is a
 * refinement, not a departure, and comparing two types should not mean going
 * back between each.
 *
 * The choice lives in `?type=` rather than component state, so the view
 * survives a refresh, can be linked to or opened in a new tab, and the back
 * button steps through the types the way it looks like it should.
 */
export function CategoryLanding({ slug }: { slug: string }) {
  const categories = useCategories();
  const { map: storeMap } = useStoreMap();
  const searchParams = useSearchParams();

  // Resolved before the early returns below, because hooks cannot be.
  const category = categories.data?.find((c) => c.slug === slug);

  /**
   * The chosen type, matched back against the ones this category offers.
   *
   * A `?type=` naming something this category does not sell is ignored rather
   * than queried: it would come back empty, and an empty grid under a chip row
   * with nothing selected reads as a broken category rather than a bad link.
   * Matching case-insensitively and then using the category's own spelling
   * keeps the chip lit when a shared URL differs only in case.
   */
  const requestedType = searchParams.get("type")?.trim() ?? "";
  const activeType =
    category?.subcategories.find((name) => name.toLowerCase() === requestedType.toLowerCase()) ?? null;

  /**
   * Asked for by subcategory rather than filtered here: the API matches a
   * product's subcategory slugs as well as its label, and this side can only
   * see the label.
   *
   * `keepPreviousData` leaves the current products on screen while the next
   * type loads. Unmounting the grid for a skeleton makes the page jump on
   * every chip, which is the thing that makes a filter feel like a navigation.
   */
  const products = useQuery({
    ...catalogQueries.products({
      category: slug,
      limit: CATEGORY_PAGE_LIMIT,
      ...(activeType ? { subcategory: activeType } : {}),
    }),
    placeholderData: keepPreviousData,
  });

  if (categories.isError) {
    return (
      <Container className="py-10">
        <QueryError title="We couldn't load this category" error={categories.error} onRetry={() => categories.refetch()} />
      </Container>
    );
  }

  if (categories.isPending) {
    return (
      <Container className="py-10">
        <div className="h-9 w-56 animate-pulse rounded-md bg-surface-muted" aria-busy="true" />
        <div className="mt-8">
          <ProductGridSkeleton count={8} />
        </div>
      </Container>
    );
  }

  if (!category) notFound();

  const inCategory = products.data ?? [];
  const newest = newestFirst(inCategory).slice(0, 8);

  const plural = (count: number) => `${count} product${count === 1 ? "" : "s"}`;

  /**
   * How many products to claim.
   *
   * The API's own count when it sends one and nothing is filtered: it is the
   * true total, counted with the same filters this page queried. Under a
   * chosen type it cannot be used at all -- it counts the whole category, and
   * printing "19 products" above a dozen shirts is exactly the kind of number
   * this page has already been wrong about once.
   *
   * Falling back to what was loaded, a "+" is appended when that hit the
   * endpoint's ceiling, because "100 products" is a figure this page cannot
   * stand behind.
   */
  const loadedLabel = `${plural(inCategory.length)}${inCategory.length >= CATEGORY_PAGE_LIMIT ? "+" : ""}`;
  const countLabel =
    !activeType && category.productCount !== null ? plural(category.productCount) : loadedLabel;

  /** This page, with the type swapped. `null` clears it. */
  const typeHref = (name: string | null) =>
    buildHref(`/categories/${category.slug}`, {}, { type: name ?? undefined });

  /** The full filterable grid, carrying whatever is selected here. */
  const browseAllHref = buildHref(
    "/products",
    {},
    { category: category.slug, subcategory: activeType ?? undefined },
  );

  return (
    <Container className="py-8 sm:py-10">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/categories" className="inline-flex min-h-10 items-center hover:text-foreground sm:min-h-0">
          Categories
        </Link>
        <ChevronRight className="mx-1 inline size-3.5 align-[-2px]" aria-hidden />
        <span className="text-foreground" aria-current="page">{category.name}</span>
      </nav>

      <header className="mt-3 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5 sm:mt-5 sm:pb-6">
        <div className="flex min-w-0 items-center gap-4">
          <Media src={category.imageUrl} name={category.name} sizes="64px" className="size-14 shrink-0 rounded-xl sm:size-16" />
          <div className="min-w-0">
            <h1 className="text-[1.75rem] leading-tight font-bold break-words tracking-[-0.03em] sm:text-4xl">{category.name}</h1>
            <p className="mt-1 text-sm text-muted">
              {category.subtitle || `${countLabel} on ODOS`}
            </p>
          </div>
        </div>
        {/* The hand-off to the filterable grid carries the chosen type, so
            "Browse all" continues the refinement rather than discarding it. */}
        <ButtonLink href={browseAllHref} variant="outline" className="w-full sm:w-auto">
          {activeType ? `Browse all ${activeType.toLowerCase()}` : "Browse all"}
        </ButtonLink>
      </header>

      {category.subcategories.length > 0 && (
        <section className="mt-6 sm:mt-8" aria-label="Shop by type">
          <h2 className="text-sm font-medium text-muted">Shop by type</h2>
          {/* Links rather than buttons, and to this page rather than away from
              it: the type is in the URL, so each chip is a real address that
              can be opened in a new tab, shared, and stepped back through. */}
          <ul className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto overscroll-x-contain px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            <li>
              <FilterChip href={typeHref(null)} active={!activeType}>
                All
              </FilterChip>
            </li>
            {category.subcategories.map((name) => (
              <li key={name}>
                <FilterChip href={typeHref(name)} active={activeType === name}>
                  {name}
                </FilterChip>
              </li>
            ))}
          </ul>
        </section>
      )}

      {products.isPending ? (
        <div className="mt-10">
          <ProductGridSkeleton count={8} />
        </div>
      ) : inCategory.length === 0 ? (
        <div className="mt-10">
          {/* A type with nothing in it is a different situation from a
              category with nothing in it, and sending someone to /products
              over the first one throws away the category they were browsing
              and the other types they had not tried. */}
          {activeType ? (
            <EmptyState
              icon={<PackageSearch className="size-10 text-muted" aria-hidden />}
              title={`No ${activeType.toLowerCase()} in ${category.name} right now`}
              description="No vendor has listed under this type yet. Try another type, or see everything in this category."
              action={<ButtonLink href={typeHref(null)}>See all {category.name.toLowerCase()}</ButtonLink>}
            />
          ) : (
            <EmptyState
              icon={<PackageSearch className="size-10 text-muted" aria-hidden />}
              title={`Nothing in ${category.name} yet`}
              description="No vendor has listed in this category so far. Try another category, or browse everything."
              action={<ButtonLink href="/products">Browse all products</ButtonLink>}
            />
          )}
        </div>
      ) : (
        // While the next type loads, the previous one stays on screen under a
        // dimmed, non-interactive layer. The alternative -- unmounting the
        // grid for a skeleton -- makes the page jump on every chip.
        <div className={products.isPlaceholderData ? "pointer-events-none opacity-60 transition-opacity" : "transition-opacity"}>
          {/* "New in" is the whole category's newest. Under a chosen type the
              page is already a narrow slice, and splitting a handful of
              products into "newest" and "all" shows most of them twice. */}
          {!activeType && (
            <section className="mt-10">
              <SectionHeading title="New in" href={browseAllHref} />
              <ProductGrid products={newest} stores={storeMap} />
            </section>
          )}

          <section className={activeType ? "mt-10" : "mt-16"}>
            <SectionHeading
              title={activeType ?? `All ${category.name.toLowerCase()}`}
              description={countLabel}
              href={browseAllHref}
            />
            <ProductGrid products={inCategory.slice(0, activeType ? 24 : 12)} stores={storeMap} />
          </section>
        </div>
      )}
    </Container>
  );
}
