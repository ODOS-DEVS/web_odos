import type { Metadata } from "next";
import { HydrationBoundary } from "@tanstack/react-query";
import { CategoryLanding } from "@/components/category/category-landing";
import { dehydrated, getServerQueryClient, prefetchAll } from "@/libs/query-client.server";
import { pageMetadata } from "@/libs/page-metadata";
import { first } from "@/libs/url";
import { catalogQueries } from "@/services/queries";

export async function generateMetadata({ params }: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  // Shares the per-request query client with the page body, so the title costs no extra request.
  const categories = await getServerQueryClient().fetchQuery(catalogQueries.categories());
  const category = categories.find((c) => c.slug === slug);
  if (!category) return { title: "Category" };
  return pageMetadata({
    title: category.name,
    description: category.subtitle || `Shop ${category.name.toLowerCase()} from local vendors on ODOS.`,
    path: `/categories/${category.slug}`,
    image: category.imageUrl,
  });
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/categories/[slug]">) {
  const { slug } = await params;
  const queryClient = getServerQueryClient();

  /**
   * The type the URL asks for, validated against the ones this category has.
   *
   * Prefetching an unvalidated `?type=` would warm a key the client never
   * reads — `CategoryLanding` ignores a type the category does not offer — and
   * the page would then fetch the unfiltered view in the browser anyway.
   */
  const categories = await queryClient.fetchQuery(catalogQueries.categories());
  const requested = first((await searchParams).type)?.trim() ?? "";
  const activeType =
    categories
      .find((category) => category.slug === slug)
      ?.subcategories.find((name) => name.toLowerCase() === requested.toLowerCase()) ?? null;

  await prefetchAll(
    queryClient,
    // Must match what `CategoryLanding` asks for exactly, limit included: a
    // different key is a cache miss, and the page would fetch the category
    // again in the browser after rendering a skeleton it did not need.
    catalogQueries.products({
      category: slug,
      limit: 100,
      ...(activeType ? { subcategory: activeType } : {}),
    }),
    catalogQueries.stores(),
  );

  return (
    <HydrationBoundary state={dehydrated(queryClient)}>
      <CategoryLanding slug={slug} />
    </HydrationBoundary>
  );
}
