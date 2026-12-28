"use client";

import { useCallback, useState } from "react";

/**
 * Shows a long, already-loaded list a screenful at a time as the vendor scrolls.
 *
 * For lists the seller centre has to hold whole anyway — the catalogue, the
 * stock sheet, the customer roster, reviews — because their filters, sorts and
 * counters work across every row. Pair with `InfiniteSentinel`:
 *
 *   const reveal = useVendorReveal(rows.length, 20, filterKey);
 *   rows.slice(0, reveal.count) … <InfiniteSentinel {...reveal.sentinel} />
 *
 * `resetKey` puts the window back to the first screenful when a filter, sort or
 * search changes, so a new result never opens scrolled 200 rows deep.
 */
export function useVendorReveal(total: number, step = 20, resetKey: unknown = null) {
  const [state, setState] = useState({ key: resetKey, count: step });
  // Reset during render rather than in an effect: no flash of the old window.
  let count = state.count;
  if (!Object.is(state.key, resetKey)) {
    count = step;
    setState({ key: resetKey, count: step });
  }

  // The sentinel re-arms only when `loading` goes back to false, so flip it for
  // a frame: if the next screenful still leaves it in view, it asks again.
  const [loading, setLoading] = useState(false);
  const loadMore = useCallback(() => {
    setLoading(true);
    setState((prev) => ({ ...prev, count: prev.count + step }));
    requestAnimationFrame(() => setLoading(false));
  }, [step]);

  return {
    count,
    sentinel: { hasMore: count < total, loading, onLoadMore: loadMore },
  };
}
