"use client";

import { useRef, useState } from "react";
import type { Product } from "@/types/catalog";
import { Media } from "@/components/ui/media";
import { cn } from "@/libs/cn";

export function ProductGallery({ product }: { product: Product }) {
  const [active, setActive] = useState(0);
  const images = product.images.length ? product.images : [null];
  const current = images[Math.min(active, images.length - 1)];
  // Phones swipe the main photo; thumbnails stay for anyone who prefers to tap.
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const step = (direction: -1 | 1) =>
    setActive((index) => (index + direction + images.length) % images.length);

  return (
    <div className="flex flex-col gap-3 lg:flex-row-reverse lg:items-start">
      <div
        className="relative min-w-0 touch-pan-y lg:flex-1"
        onTouchStart={(event) => {
          const touch = event.touches[0];
          touchStart.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start || images.length < 2) return;
          const touch = event.changedTouches[0];
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5)
            step(dx < 0 ? 1 : -1);
        }}
      >
        <Media
          // Re-mount per image so the entrance animation replays on change.
          key={current ?? "none"}
          src={current}
          alt={product.name}
          name={product.name}
          priority
          sizes="(min-width: 1024px) 45vw, 100vw"
          className="rise-in aspect-square w-full min-w-0 rounded-2xl"
        />
        {images.length > 1 && (
          <span
            aria-live="polite"
            className="absolute right-3 bottom-3 rounded-full bg-foreground/75 px-2.5 py-1 text-xs font-medium text-background tabular-nums lg:hidden"
          >
            {Math.min(active, images.length - 1) + 1} / {images.length}
          </span>
        )}
      </div>
      {images.length > 1 && (
        <div
          className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto overscroll-x-contain px-4 sm:mx-0 sm:gap-3 sm:px-0 lg:flex-col lg:overflow-visible"
          role="group"
          aria-label="Product images"
        >
          {images.map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Show image ${index + 1} of ${images.length}`}
              aria-pressed={index === active}
              className={cn(
                "shrink-0 overflow-hidden rounded-lg border-2 transition-colors focus-visible:outline-offset-2",
                index === active
                  ? "border-foreground"
                  : "border-transparent hover:border-line",
              )}
            >
              <Media
                src={src}
                name={product.name}
                sizes="80px"
                className="size-16 sm:size-20"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
