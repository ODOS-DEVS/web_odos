"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Brings a list's top back into view when what it lists changes (a new filter,
 * sort or tab) — but only if the reader had scrolled past it.
 *
 * Filter links keep the scroll position (`scroll={false}`) so the page does not
 * jump to the very top. With infinite scroll that left someone deep in the old
 * results staring at the footer of a much shorter new list. This returns them
 * to the start of the new results instead, not to the top of the page. Give the
 * target a `scroll-mt-*` class to clear the sticky header.
 */
export function useScrollToListTop(ref: RefObject<HTMLElement | null>, signature: string) {
  const previous = useRef(signature);

  useEffect(() => {
    if (previous.current === signature) return;
    previous.current = signature;
    const node = ref.current;
    if (!node) return;
    if (node.getBoundingClientRect().top >= 0) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [ref, signature]);
}
