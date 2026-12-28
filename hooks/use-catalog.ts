"use client";

import { useMemo } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ProductListParams, StoreListParams } from "@/services/catalog.service";
import { catalogQueries, reviewQueries } from "@/services/queries";
import type { Store } from "@/types/catalog";
import { useSession } from "./use-auth";

export const useCategories = () => useQuery(catalogQueries.categories());

export const useMarkets = () => useQuery(catalogQueries.markets());

export const useCampaigns = () => useQuery(catalogQueries.campaigns());

export const useDealsHub = () => useQuery(catalogQueries.dealsHub());

export const useUpcomingFlashEvents = () => useQuery(catalogQueries.upcomingFlash());

/**
 * A campaign. `pages` asks for more of its products.
 *
 * Page one is what the server prefetched, so the default keeps that cache hit;
 * asking for more is a different key and a separate request, which is what lets
 * a campaign of 193 products be more than the first 30.
 */
export const useCampaign = (slug: string, pages = 1) => useQuery(catalogQueries.campaign(slug, pages));

/** A campaign with its products loaded a page at a time as the shopper scrolls. */
export const useCampaignPages = (slug: string) => useInfiniteQuery(catalogQueries.campaignPages(slug));

export const usePromoBanners = () => useQuery(catalogQueries.promoBanners());

export const useStores = (params: StoreListParams = {}) => useQuery(catalogQueries.stores(params));

export const useStoreSections = (storeId: string | undefined) =>
  useQuery({ ...catalogQueries.storeSections(storeId ?? ""), enabled: Boolean(storeId) });

export const useStoreSection = (storeId: string | undefined, sectionSlug: string) =>
  useQuery({
    ...catalogQueries.storeSection(storeId ?? "", sectionSlug),
    enabled: Boolean(storeId && sectionSlug),
  });

export const useProducts = (params: ProductListParams = {}) => useQuery(catalogQueries.products(params));

/**
 * One store's full catalogue, filtered by the API rather than in the browser.
 *
 * The unparameterised product list is capped at 100 rows across the whole catalogue, so
 * narrowing that list client-side silently loses products once the catalogue outgrows the
 * page — which it has. Idle until a store is known.
 */
export const useStoreProducts = (storeId: string | undefined) =>
  useQuery({
    ...catalogQueries.products(storeId ? { store_id: storeId } : {}),
    enabled: Boolean(storeId),
  });

export const useProduct = (id: string) => useQuery(catalogQueries.product(id));

/** Server-side catalogue search. Idle until there is something to search for. */
export const useProductSearch = (query: string | undefined) =>
  useQuery({ ...catalogQueries.search(query ?? ""), enabled: Boolean(query?.trim()) });

export const useDealProducts = () => useQuery(catalogQueries.deals());

/** How the home page should be arranged. Never errors — see `homepageService.layout`. */
export const useHomepageLayout = () => useQuery(catalogQueries.homepageLayout());

/**
 * The list that arrives with the page was fetched for nobody in particular, so
 * a signed-in shopper reads it again to leave out people they blocked.
 */
export function useProductReviews(productId: string) {
  const viewer = useSession()?.user.id;
  return useQuery(reviewQueries.forProduct(productId, viewer));
}

/**
 * One storefront, fetched by slug.
 *
 * This used to pull the whole store list and search it. That list is the
 * shopper's "shops on ODOS" and drops stores with nothing to sell, so a
 * provider who only does services was never in it: their profile — the page
 * their own service listings link to — rendered as not-found. The detail
 * endpoint takes a slug now, so the page asks for the one store it needs.
 *
 * Cheaper as well as correct: three screens were each fetching every store on
 * ODOS to read one of them.
 */
export function useStoreBySlug(slug: string) {
  return useQuery({ ...catalogQueries.store(slug), enabled: Boolean(slug) });
}

/** id → Store lookup for rendering a product's or cart line's vendor. */
export function useStoreMap() {
  const query = useStores();
  const map = useMemo(() => new Map<string, Store>((query.data ?? []).map((s) => [s.id, s])), [query.data]);
  return { ...query, map };
}

/**
 * The "for you" rail. Works signed out, where the API returns popular picks
 * and flags them as not personalised.
 */
export function useRecommendedForYou(limit = 12) {
  return useQuery(catalogQueries.recommendedForYou(limit));
}

/** Products related to one product, ranked by the API. */
export function useSimilarProducts(productId: string | undefined, limit = 8) {
  return useQuery({ ...catalogQueries.similarProducts(productId ?? "", limit), enabled: Boolean(productId) });
}
