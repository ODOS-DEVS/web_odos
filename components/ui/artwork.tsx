import type { CSSProperties } from "react";
import { cn } from "@/libs/cn";

/**
 * Placeholder artwork: a flat OKLCH tint chosen by `hue` with an emoji.
 * Swap for `next/image` (and add the API's image host to `remotePatterns`)
 * once real product photos are available.
 */
export function Artwork({
  emoji,
  hue,
  className,
  emojiClassName,
  shift = 0,
}: {
  emoji: string;
  hue: number;
  className?: string;
  emojiClassName?: string;
  /** Nudges the hue so gallery thumbnails look like different shots. */
  shift?: number;
}) {
  const h = hue + shift;
  const style: CSSProperties = {
    backgroundColor: `oklch(0.94 0.04 ${h})`,
  };
  return (
    <div
      className={cn("relative grid place-items-center overflow-hidden", className)}
      style={style}
      aria-hidden
    >
      <span
        className={cn("select-none", emojiClassName ?? "text-6xl")}
        style={{ transform: `rotate(${shift ? -6 : 0}deg)` }}
      >
        {emoji}
      </span>
    </div>
  );
}
