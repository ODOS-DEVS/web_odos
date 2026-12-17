"use client";

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { catalogQueries } from "@/services/queries";
import { useCategories } from "./use-catalog";
import type { Category } from "@/types/catalog";

/**
 * The categories that actually have something to sell.
 *
 * `/catalog/categories` returns the taxonomy; whether anything is in it is a
 * separate question. Production's Books & Stationery is live, is one of three
 * tiles in the hero collage, and holds zero products; staging additionally
 * returns Electricians and Web & app developers -- service categories in the
 * product taxonomy, also empty. Each renders as an ordinary category and leads
 * to a page with nothing on it.
 *
 * The answer comes from whichever source can give it:
 *
 *  1. **`productCount` on the category**, when the API sends it. The backend
 *     counts with the same filters the listing applies, so the number and the
 *     page agree by construction, and this costs no request at all.
 *  2. **A probe**, for any category the API did not count. It asks with the
 *     *same* query the tile navigates to -- `?category=<slug>`, one row --
 *     which is what makes the answer exact: if the probe is empty, the page
 *     behind the link is empty, by construction. Deriving it from a sample of
 *     the product list would only be a guess, and would hide a category whose
 *     stock happens to sit past the sample.
 *
 * The fallback is not dead weight waiting to be deleted. `product_count` ships
 * in a backend release that has not been deployed, the two environments
 * deploy separately, and a client that assumed the field would hide the entire
 * taxonomy anywhere it was missing. `null` means "not counted" and is
 * deliberately distinct from `0`.
 *
 * Probes are off the critical path: callers render the full taxonomy until the
 * answers arrive, so the worst case is a tile that disappears, never a page
 * that waits. A failed probe counts as stocked -- hiding the taxonomy because
 * the network blinked is far worse than briefly offering one empty category,
 * and the destination already handles having nothing to show.
 */
export function useStockedCategories(): { categories: Category[]; isPending: boolean } {
  const { data, isPending: categoriesPending } = useCategories();
  const categories = useMemo(() => data ?? [], [data]);

  // Only what the API left unanswered. Once `product_count` is deployed this
  // list is empty and the hook makes no requests of its own.
  const needProbe = useMemo(
    () => categories.filter((category) => category.productCount === null),
    [categories],
  );

  const probes = useQueries({
    queries: needProbe.map((category) => ({
      ...catalogQueries.products({ category: category.slug, limit: 1 }),
      // The answer changes only when a vendor lists or delists, so it can be
      // held as long as the taxonomy it annotates.
      staleTime: 10 * 60 * 1000,
      retry: 1,
    })),
  });

  // `useQueries` returns a fresh array every render, so memoising on it
  // directly would memoise nothing. What changes the answer is each probe's
  // status and whether it found a row, which is what this collapses to.
  const signature = probes.map((probe) => `${probe.status}:${probe.data?.length ?? 0}`).join("|");
  const anyPending = probes.some((probe) => probe.isPending);

  return useMemo(() => {
    const probeBySlug = new Map(needProbe.map((category, index) => [category.slug, probes[index]]));

    const stocked = categories.filter((category) => {
      if (category.productCount !== null) return category.productCount > 0;

      const probe = probeBySlug.get(category.slug);
      if (!probe || probe.isPending || probe.isError) return true;
      return (probe.data?.length ?? 0) > 0;
    });

    return { categories: stocked, isPending: categoriesPending || anyPending };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories, needProbe, categoriesPending, anyPending, signature]);
}
