"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useMounted } from "./use-mounted";

const LIMIT = 6;

/**
 * The last few things this browser searched for.
 *
 * Deliberately local rather than sent to the API. ODOS has no "my searches"
 * feature to build on, the backend already receives a `search` behaviour event
 * for its own ranking, and a search history is the kind of thing a shopper
 * expects to be able to clear from the device they typed it on. Keeping it on
 * the device also means a signed-out visitor gets the same convenience as a
 * signed-in one, which is most of ODOS's traffic.
 *
 * Persisted through zustand like the cart and both favourites stores, rather
 * than read out of `localStorage` in an effect: the store rehydrates itself and
 * `useMounted` holds the list empty until hydration is over, so the first
 * client render matches the HTML the server sent.
 */
type State = {
  terms: string[];
  remember: (term: string) => void;
  forget: (term: string) => void;
  clear: () => void;
};

const useStore = create<State>()(
  persist(
    (set) => ({
      terms: [],
      remember: (term) =>
        set((state) => {
          const value = term.trim();
          if (!value) return state;
          // Case-insensitive de-dupe, newest first: searching the same thing
          // twice moves it up the list rather than adding a second copy.
          const kept = state.terms.filter((item) => item.toLowerCase() !== value.toLowerCase());
          return { terms: [value, ...kept].slice(0, LIMIT) };
        }),
      forget: (term) => set((state) => ({ terms: state.terms.filter((item) => item !== term) })),
      clear: () => set({ terms: [] }),
    }),
    { name: "odos-recent-searches-v1" },
  ),
);

export function useRecentSearches() {
  const ready = useMounted();
  const stored = useStore((state) => state.terms);
  const remember = useStore((state) => state.remember);
  const forget = useStore((state) => state.forget);
  const clear = useStore((state) => state.clear);

  const recent = useMemo(() => (ready ? stored : []), [ready, stored]);

  return { recent, remember, forget, clear };
}
