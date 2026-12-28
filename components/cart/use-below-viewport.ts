"use client";

import { useEffect, useRef, useState, type DependencyList } from "react";

/**
 * True while the referenced element is still below the bottom of the screen.
 *
 * Cart and checkout show a slim sticky bar on phones that carries the total
 * and the main button; it steps aside once the real summary scrolls into view
 * (and stays away once the shopper has scrolled past it), so there are never
 * two Pay buttons on screen.
 */
export function useBelowViewport<T extends HTMLElement>(deps: DependencyList = []) {
  const ref = useRef<T>(null);
  const [below, setBelow] = useState(true);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const viewport = entry.rootBounds?.bottom ?? window.innerHeight;
        setBelow(!entry.isIntersecting && entry.boundingClientRect.top >= viewport);
      },
      { rootMargin: "0px 0px -24px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return [ref, below] as const;
}
