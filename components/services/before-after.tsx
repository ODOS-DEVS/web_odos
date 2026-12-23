"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronsLeftRight } from "lucide-react";
import { Media } from "@/components/ui/media";
import { cn } from "@/libs/cn";

/**
 * Drag to compare the same place before and after the work.
 *
 * The "after" photograph fills the frame; the "before" sits on top and is
 * clipped to the left of the handle. A native range input lies over the whole
 * frame, so the keyboard (arrow keys, Home, End) and screen readers work
 * without any custom handling, and a pointer drag anywhere moves the handle.
 */
export function BeforeAfter({
  before,
  after,
  name,
  className,
  sizes = "(min-width: 1024px) 65vw, 100vw",
  fit = "cover",
  intro = false,
}: {
  before: string;
  after: string;
  name: string;
  className?: string;
  sizes?: string;
  fit?: "cover" | "contain";
  /** Sweep the handle once when first seen, to show that it moves. */
  intro?: boolean;
}) {
  const [position, setPosition] = useState(50);
  const frame = useRef<HTMLDivElement>(null);
  const touched = useRef(false);

  useEffect(() => {
    const node = frame.current;
    if (!intro || !node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        // 50 -> 18 -> 82 -> 50, eased, about two seconds. Any touch stops it.
        const keys = [50, 18, 82, 50];
        const span = 650;
        const start = performance.now() + 250;
        const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
        const step = (now: number) => {
          if (touched.current) return;
          const elapsed = Math.max(0, now - start);
          const leg = Math.min(keys.length - 2, Math.floor(elapsed / span));
          const t = Math.min(1, (elapsed - leg * span) / span);
          setPosition(keys[leg] + (keys[leg + 1] - keys[leg]) * ease(t));
          if (elapsed < span * (keys.length - 1)) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.6 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [intro]);

  // Pointer drags on the frame itself, so a tap anywhere jumps the handle there.
  const moveTo = useCallback((clientX: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const next = ((clientX - box.left) / box.width) * 100;
    setPosition(Math.min(100, Math.max(0, next)));
  }, []);

  const imgClass = fit === "contain" ? "object-contain" : "object-cover";

  return (
    <div
      ref={frame}
      className={cn("relative isolate touch-pan-y overflow-hidden select-none", className)}
      onPointerDown={(event) => {
        touched.current = true;
        if (event.pointerType === "mouse" && event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        moveTo(event.clientX);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) moveTo(event.clientX);
      }}
    >
      <Media src={after} name={name} sizes={sizes} className="absolute inset-0" imgClassName={imgClass} />
      <div
        className="absolute inset-0"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        aria-hidden
      >
        <Media src={before} name={name} sizes={sizes} className="absolute inset-0" imgClassName={imgClass} />
      </div>

      <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
        Before
      </span>
      <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
        After
      </span>

      {/* The divider and its grip. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.15)]"
        style={{ left: `${position}%` }}
      >
        <span className="absolute top-1/2 left-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-neutral-900 shadow-lg ring-1 ring-black/10">
          <ChevronsLeftRight className="size-5" />
        </span>
      </div>

      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(position)}
        onChange={(event) => {
          touched.current = true;
          setPosition(Number(event.target.value));
        }}
        aria-label="Compare before and after"
        aria-valuetext={`${Math.round(position)}% before`}
        className="peer absolute inset-0 z-10 size-full cursor-ew-resize opacity-0"
      />
      {/* Focus ring for keyboard users, drawn on the frame since the input is invisible. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] ring-accent ring-inset peer-focus-visible:ring-4"
      />
    </div>
  );
}
