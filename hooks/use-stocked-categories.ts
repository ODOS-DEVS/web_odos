"use client";

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { catalogQueries } from "@/services/queries";
import { useCategories } from "./use-catalog";
import type { Category } from "@/types/catalog";

/**
 * The categories that actually have something to sell.
 *
 * `/catalog/categories` returns the taxonomy, not the stock. Production's
 * Books & Stationery is live, is one of three tiles in the hero collage, and
 * holds zero products; staging additionally returns Electricians and Web & app
 * developers -- service categories in the product taxonomy, also empty. Every
 * one of them renders as an ordinary category and leads to a page with nothing
 * on it.
 *
 * `CategoryRead` carries no product count, so the count has to be asked for.
 * This asks with the *same* query the tile navigates to -- `?category=<slug>`,
 * one row -- which is what makes the answer exact rather than approximate: if
 * the probe comes back empty, the page behind the link is empty, by
 * construction. Deriving it instead from a sample of the product list would
 * only ever be a guess, and would hide a category whose stock happens to sit
 * past the sample.
 *
 * Seven single-row responses, fired in parallel, cached for as long as the
 * category list itself. They are not on the critical path: the caller renders
 * the full taxonomy until the answers arrive, so the worst case is a tile that
 * disappears, never a homepage that waits.
 *
 * A failed probe counts as stocked. Hiding the whole taxonomy because the
 * network blinked is a far worse outcome than briefly offering one empty
 * category, and the destination already handles having nothing to show.
 */
export function useStockedCategories(): { categories: Category[]; isPending: boolean } {
  const { data, isPending: categoriesPending } = useCategories();
  const categories = useMemo(() => data ?? [], [data]);

  const probes = useQueries({
    queries: categories.map((category) => ({
      ...catalogQueries.products({ category: category.slug, limit: 1 }),
      // The answer changes only when a vendor lists or delists, so it can be
      // held as long as the taxonomy it annotates.
      staleTime: 10 * 60 * 1000,
      retry: 1,
    })),
  });

  // `useQueries` hands back a fresh array every render, so memoising on it
  // directly would memoise nothing. What actually changes the answer is each
  // probe's status and whether it found a row, which is what this collapses to.
  const signature = probes.map((probe) => `${probe.status}:${probe.data?.length ?? 0}`).join("|");
  const anyPending = probes.some((probe) => probe.isPending);

  return useMemo(() => {
    const stocked = categories.filter((category, index) => {
      const probe = probes[index];
      if (!probe || probe.isPending || probe.isError) return true;
      return (probe.data?.length ?? 0) > 0;
    });

    return { categories: stocked, isPending: categoriesPending || anyPending };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories, categoriesPending, anyPending, signature]);
}
