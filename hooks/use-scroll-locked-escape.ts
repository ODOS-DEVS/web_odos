"use client";

import { useEffect, useRef, type RefObject } from "react";

/** Everything that can hold focus inside a dialog, in tab order. */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * While `open`: locks body scroll, closes on Escape, and keeps focus inside.
 * Shared by every drawer and dialog.
 *
 * The focus half was missing, and `aria-modal="true"` makes its absence
 * worse rather than better: the page behind is hidden from assistive
 * technology, so a dialog opened with focus still on `<body>` left a keyboard
 * user tabbing through elements their screen reader would not announce,
 * looking for a dialog it could not reach. Every dialog in the app behaved
 * this way — the quote request, leave a review, cancel a booking, raise a
 * dispute, confirm, and the drawers.
 *
 * Pass `container` to get the full treatment: focus moves to the first
 * control inside on open, Tab and Shift+Tab wrap at the ends rather than
 * escaping to the page behind, and focus returns to whatever opened the
 * dialog when it closes. Called without it, the hook behaves exactly as it
 * always did.
 */
export function useScrollLockedEscape(
  open: boolean,
  onClose: () => void,
  container?: RefObject<HTMLElement | null>,
) {
  // Captured before the dialog steals focus, restored after it gives it back,
  // so closing returns the keyboard to the button that opened it rather than
  // to the top of the document.
  const openedBy = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    openedBy.current = document.activeElement as HTMLElement | null;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab" || !container?.current) return;

      const focusable = [...container.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (element) => element.offsetParent !== null,
      );
      if (focusable.length === 0) {
        // Nothing to land on: keep the keyboard in the dialog anyway rather
        // than releasing it into a page the screen reader cannot see.
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !container.current.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // After paint: the dialog is portalled and its contents do not exist yet
    // on the tick the hook runs.
    const focusTimer = window.setTimeout(() => {
      const target = container?.current;
      if (!target || target.contains(document.activeElement)) return;
      const first = [...target.querySelectorAll<HTMLElement>(FOCUSABLE)].find(
        (element) => element.offsetParent !== null,
      );
      // The dialog itself as a last resort, so the screen reader at least
      // announces where it is.
      (first ?? target).focus();
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      // Only when focus has nowhere to be. Unmounting a portalled dialog
      // drops the keyboard on `<body>`, which is the case worth rescuing; a
      // close that deliberately moved focus somewhere else — a redirect, a
      // newly revealed field — must not be overridden.
      if (document.activeElement === document.body && openedBy.current?.isConnected) {
        openedBy.current.focus();
      }
    };
  }, [open, onClose, container]);
}
