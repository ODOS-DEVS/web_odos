"use client";

import { useEffect, type RefObject } from "react";

/** Below Tailwind's `sm` (640px): where the docks open full screen. */
const PHONE = "(max-width: 39.999rem)";

/**
 * Makes a floating dock behave as a full-screen sheet on a phone.
 *
 * While `open` and the screen is phone-sized it:
 * - writes the *visual* viewport's height and top to `--vvh` / `--vvt` on the
 *   element, so a panel sized with them shrinks when the on-screen keyboard
 *   opens and the message box stays above it (iOS Safari does not resize the
 *   layout viewport for the keyboard, so `100dvh` alone hides the input);
 * - locks the page behind it, so a swipe in the conversation does not scroll
 *   the shop underneath.
 *
 * From `sm` up it does nothing: the dock is a small non-modal panel there.
 */
export function usePhoneSheet(open: boolean, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const query = window.matchMedia(PHONE);
    if (!query.matches) return;

    const node = ref.current;
    const viewport = window.visualViewport;
    const sync = () => {
      if (!node || !viewport) return;
      node.style.setProperty("--vvh", `${viewport.height}px`);
      node.style.setProperty("--vvt", `${viewport.offsetTop}px`);
    };
    sync();
    viewport?.addEventListener("resize", sync);
    viewport?.addEventListener("scroll", sync);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      viewport?.removeEventListener("resize", sync);
      viewport?.removeEventListener("scroll", sync);
      document.body.style.overflow = previousOverflow;
      node?.style.removeProperty("--vvh");
      node?.style.removeProperty("--vvt");
    };
  }, [open, ref]);
}

/**
 * Classes for a dock panel: a full-screen sheet below `sm` (sized from the
 * visual viewport, see `usePhoneSheet`), the caller's floating panel from `sm`.
 */
export const phoneSheetClass =
  "max-sm:z-50 max-sm:inset-x-0 max-sm:top-[var(--vvt,0px)] max-sm:bottom-auto max-sm:h-[var(--vvh,100dvh)] max-sm:w-full max-sm:max-w-none max-sm:rounded-none max-sm:border-0 max-sm:pb-[env(safe-area-inset-bottom)]";
