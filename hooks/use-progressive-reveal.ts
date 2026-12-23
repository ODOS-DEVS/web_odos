"use client";

import { useCallback, useState } from "react";

/**
 * Reveals an already-loaded list a batch at a time as the reader scrolls, for
 * lists the API returns whole. Pair it with `<InfiniteSentinel>`:
 *
 *   const reveal = useProgressiveReveal(rows.length, 12, filterSignature);
 *   rows.slice(0, reveal.count) … <InfiniteSentinel {...reveal.sentinel} />
 *
 * A change of `resetKey` (a new filter or sort) starts again from the first
 * batch. It is adjusted during render rather than in an effect, so the new
 * results never paint at the old, larger count first.
 */
export function useProgressiveReveal(total: number, step: number, resetKey = "") {
  const [count, setCount] = useState(step);
  const [lastKey, setLastKey] = useState(resetKey);
  if (resetKey !== lastKey) {
    setLastKey(resetKey);
    setCount(step);
  }
  const showMore = useCallback(() => setCount((current) => current + step), [step]);
  const hasMore = count < total;
  return {
    count,
    hasMore,
    showMore,
    sentinel: { hasMore, loading: false, onLoadMore: showMore },
  };
}
