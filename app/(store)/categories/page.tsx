import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { HydrationBoundary } from "@tanstack/react-query";
import { Container } from "@/components/ui/container";
import { Media } from "@/components/ui/media";
import { dehydrated, getServerQueryClient } from "@/libs/query-client.server";
import { catalogQueries } from "@/services/queries";
import type { Category } from "@/types/catalog";

export const metadata: Metadata = {
  title: "All categories",
  description: "Every category on ODOS, from fashion and electronics to groceries and hardware.",
  alternates: { canonical: "/categories" },
};

/**
 * Drops the categories that hold nothing.
 *
 * "All categories" should mean all the ones a shopper can shop, not every row
 * in the taxonomy table. Books & Stationery is live on production and sells
 * nothing; staging adds two service categories that were never meant to be
 * here at all. Listing them sends people to a page whose only honest content
 * is an apology -- and the home page already hides them, so leaving them here
 * would make the two disagree about what ODOS sells.
 *
 * `product_count` answers this for free once the backend carrying it is
 * deployed. Until then each uncounted category is asked for one row, with the
 * same query its own page runs, so the answer cannot disagree with what that
 * page will show. That costs a handful of small requests **per revalidation
 * window** rather than per visitor, because this page is prerendered -- which
 * is what makes it worth doing here and a probe worth avoiding elsewhere.
 *
 * A probe that fails leaves its category in. A network blink should not empty
 * the directory.
 */
async function withStock(
  queryClient: ReturnType<typeof getServerQueryClient>,
  categories: Category[],
): Promise<Category[]> {
  const settled = await Promise.all(
    categories.map(async (category) => {
      if (category.productCount !== null) return category.productCount > 0;
      try {
        const rows = await queryClient.fetchQuery(
          catalogQueries.products({ category: category.slug, limit: 1 }),
        );
        return rows.length > 0;
      } catch {
        return true;
      }
    }),
  );
  return categories.filter((_, index) => settled[index]);
}

export default async function CategoriesPage() {
  const queryClient = getServerQueryClient();
  // Fetched rather than prefetched: the heading counts them, so the page needs the value itself.
  //
  // A failure here used to fail the whole build. This page is prerendered from a
  // live API call, so a backend restart -- a deploy, a blip -- took the website
  // build down with it. That is how a release got blocked by the API being
  // mid-deploy rather than by anything wrong with the code.
  //
  // The fetch carries `revalidate: 60`, so a degraded page is at most a minute
  // old before Next regenerates it. A minute of a degraded /categories is a far
  // better trade than a release that cannot ship, so the failure stops here.
  let categories: Category[] = [];
  let unavailable = false;
  try {
    categories = await queryClient.fetchQuery(catalogQueries.categories());
    categories = await withStock(queryClient, categories);
  } catch {
    unavailable = true;
  }

  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      <Container className="py-8 sm:py-12">
        <header className="mb-10 max-w-2xl">
          <h1 className="text-3xl font-semibold sm:text-4xl">All categories</h1>
          <p className="mt-2 text-muted">
            {unavailable
              ? "We couldn't load the categories just now. Refresh in a moment and they'll be back."
              : `${categories.length} categories across every store on ODOS. Pick one to see what vendors are selling.`}
          </p>
        </header>

        <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((category, index) => (
            <li key={category.id} className="rise-in" style={{ "--i": Math.min(index, 8) } as CSSProperties}>
              <Link href={`/categories/${category.slug}`} className="press group block">
                <div className="aspect-square overflow-hidden rounded-2xl">
                  <Media
                    src={category.imageUrl}
                    name={category.name}
                    className="size-full"
                    imgClassName="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06] motion-reduce:transition-none"
                    sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 45vw"
                  />
                </div>
                <p className="mt-2.5 font-medium">{category.name}</p>
                {/* Shown only when the API counted it -- see `CategoryStrip`. */}
                {category.productCount !== null && (
                  <p className="mt-0.5 text-xs text-muted tabular-nums">
                    {category.productCount} {category.productCount === 1 ? "item" : "items"}
                  </p>
                )}
                {category.subtitle && <p className="mt-0.5 line-clamp-2 text-xs text-muted">{category.subtitle}</p>}
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </HydrationBoundary>
  );
}
