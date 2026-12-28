"use client";

import { useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/libs/cn";

/**
 * Loads the next page by itself as the reader nears the end of a list.
 *
 * Place it straight after the list. When it comes within `rootMargin` of the
 * viewport and there is more to fetch, it calls `onLoadMore` once; it calls
 * again only after `loading` has gone back to false, so a slow page is never
 * requested twice. Keyboard and screen-reader users get the same behaviour,
 * since scrolling by any means brings it into view, and the status is
 * announced politely.
 *
 * Used in place of "Show more" buttons and page numbers across the site.
 */
export function InfiniteSentinel({
  hasMore,
  loading,
  onLoadMore,
  rootMargin = "800px 0px",
  endLabel,
  className,
}: {
  hasMore: boolean;
  loading: boolean;
  onLoadMore: () => void;
  /** How far ahead of the viewport to start fetching. */
  rootMargin?: string;
  /** Shown once everything is loaded. Omit to show nothing. */
  endLabel?: string;
  className?: string;
}) {
  const node = useRef<HTMLDivElement>(null);
  // The latest callback without re-subscribing the observer on every render.
  const load = useRef(onLoadMore);
  useEffect(() => {
    load.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    const target = node.current;
    if (!target || !hasMore || loading) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          load.current();
        }
      },
      { rootMargin },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loading, rootMargin]);

  return (
    <div ref={node} className={cn("flex min-h-10 items-center justify-center py-4", className)} aria-live="polite">
      {loading ? (
        <span className="inline-flex items-center gap-2 text-sm text-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Loading more…
        </span>
      ) : !hasMore && endLabel ? (
        <span className="text-xs text-muted">{endLabel}</span>
      ) : null}
    </div>
  );
}
