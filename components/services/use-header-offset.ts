"use client";

import { useEffect, useState } from "react";

/**
 * How far down a sticky bar must sit to clear the site header.
 *
 * The header changes height between a phone and a laptop and may scroll away,
 * so a hard-coded `top` would either hide the bar under it or leave a gap.
 * Measured from its live position instead.
 */
export function useHeaderOffset(): number {
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const header = document.querySelector<HTMLElement>("header");
    if (!header) return;

    // Where the header's bottom edge actually is on screen, not what its
    // CSS claims: the header is styled sticky but its wrapper is only its own
    // height, so it scrolls away. Following the real edge keeps the bar
    // flush under it while visible and at the top once it has gone.
    let frame = 0;
    const measure = () => {
      frame = 0;
      setOffset(Math.max(0, Math.round(header.getBoundingClientRect().bottom)));
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(header);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule);
    };
  }, []);

  return offset;
}
