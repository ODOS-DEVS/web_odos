"use client";

import { useCallback, useRef, useState } from "react";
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
}: {
  before: string;
  after: string;
  name: string;
  className?: string;
  sizes?: string;
  fit?: "cover" | "contain";
}) {
  const [position, setPosition] = useState(50);
  const frame = useRef<HTMLDivElement>(null);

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
        onChange={(event) => setPosition(Number(event.target.value))}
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
