"use client";

import { useEffect, useMemo, useRef } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useMounted } from "./use-mounted";
import type { Product } from "@/types/catalog";

const LIMIT = 12;

/**
 * One previously-viewed product, as this device remembers it.
 *
 * Deliberately no price. A price captured when the shopper looked is a price
 * that can be wrong by the time they look again, and a stale number on a card
 * is exactly the sort of inaccuracy this revamp exists to remove. The name and
 * the picture are enough to recognise something; the product page is where the
 * money is stated, and it is always current there.
 */
export type ViewedProduct = {
  productId: string;
  name: string;
  imageUrl: string | null;
};

type State = {
  items: ViewedProduct[];
  remember: (product: Product) => void;
  clear: () => void;
};

const useStore = create<State>()(
  persist(
    (set) => ({
      items: [],
      remember: (product) =>
        set((state) => {
          const entry: ViewedProduct = {
            productId: product.id,
            name: product.name,
            imageUrl: product.images[0] ?? null,
          };
          // Newest first, and looking at the same thing twice moves it up
          // rather than adding a second copy.
          const kept = state.items.filter((item) => item.productId !== product.id);
          return { items: [entry, ...kept].slice(0, LIMIT) };
        }),
      clear: () => set({ items: [] }),
    }),
    { name: "odos-recently-viewed-v1" },
  ),
);

/**
 * What this browser has looked at, for shoppers the API cannot remember.
 *
 * `useRecordProductView` already reports views to the backend, which is what
 * fills the `recently_viewed` home-feed section — but it returns early when
 * nobody is signed in, because the API attributes events to a user. Most of a
 * marketplace's traffic is signed out, so for most visitors that section never
 * appears and the site forgets them between pages.
 *
 * This fills that gap on the device and nowhere else. Nothing here is sent
 * anywhere: it is a list of things you looked at, held in your own browser,
 * with a control to clear it. For a signed-in shopper the server's history is
 * better — it crosses devices — so the home page prefers that and falls back
 * to this.
 *
 * Gated on `useMounted` like the cart and both favourites stores, so the first
 * client render matches the HTML the server sent.
 */
export function useRecentlyViewed() {
  const ready = useMounted();
  const stored = useStore((state) => state.items);
  const remember = useStore((state) => state.remember);
  const clear = useStore((state) => state.clear);

  const items = useMemo(() => (ready ? stored : []), [ready, stored]);

  return { items, remember, clear };
}

/**
 * Records a view once the product is actually known.
 *
 * Takes the product rather than an id because the list stores a name and a
 * picture, which only exist once the query has resolved — and guards on the
 * id so a re-render with a new object identity, or Strict Mode running the
 * effect twice, does not rewrite the entry it just wrote.
 */
export function useRememberViewedProduct(product: Product | undefined) {
  const remember = useStore((state) => state.remember);
  const recorded = useRef<string | null>(null);

  useEffect(() => {
    if (!product || recorded.current === product.id) return;
    recorded.current = product.id;
    remember(product);
  }, [product, remember]);
}
