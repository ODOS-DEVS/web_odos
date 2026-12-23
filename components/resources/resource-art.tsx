import Image from "next/image";
import {
  BookOpen,
  Lightbulb,
  ListChecks,
  Megaphone,
  MessagesSquare,
  Play,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/libs/cn";
import { clockDuration } from "@/libs/resource-format";
import { ownedImageOrNull } from "@/libs/image-host";
import type { ResourceKind, ResourceSummary } from "@/types/resources";

export const KIND_ICON: Record<ResourceKind, LucideIcon> = {
  video: Play,
  guide: ListChecks,
  spotlight: Sparkles,
  tip: Lightbulb,
  update: Megaphone,
  story: BookOpen,
  faq: MessagesSquare,
};

/**
 * Each format has its own quiet surface, so a row of resources without
 * pictures still reads as a mix of things rather than a wall of grey. The
 * tints come from the theme tokens, so dark mode follows.
 */
export const KIND_SURFACE: Record<ResourceKind, string> = {
  video: "bg-foreground text-background",
  guide: "bg-accent-soft text-accent",
  spotlight: "bg-warning-soft text-warning",
  tip: "bg-success-soft text-success",
  update: "bg-surface-muted text-foreground",
  story: "bg-danger-soft text-danger",
  faq: "bg-surface-muted text-foreground",
};

/** The picture a resource can honestly show, or null. */
export function resourceImage(resource: Pick<ResourceSummary, "coverImageUrl" | "video">): string | null {
  return ownedImageOrNull(resource.coverImageUrl) ?? ownedImageOrNull(resource.video?.thumbnailUrl);
}

/**
 * A resource's picture: its cover, a video's own thumbnail, or -- when there is
 * neither -- the format's mark on its surface. Never an invented image.
 */
export function ResourceArt({
  resource,
  sizes,
  priority,
  className,
  showPlay = true,
}: {
  resource: Pick<ResourceSummary, "kind" | "title" | "coverImageUrl" | "video" | "durationSeconds">;
  sizes?: string;
  priority?: boolean;
  className?: string;
  showPlay?: boolean;
  /** Ignored: the fallback mark now scales with the frame. Kept for callers. */
  iconClassName?: string;
}) {
  const src = resourceImage(resource);
  const Icon = KIND_ICON[resource.kind];
  const isVideo = resource.kind === "video";
  const clock = isVideo ? clockDuration(resource.durationSeconds) : null;

  return (
    <div className={cn("relative overflow-hidden", !src && KIND_SURFACE[resource.kind], className)}>
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          sizes={sizes ?? "(min-width: 1024px) 30vw, 80vw"}
          priority={priority}
          unoptimized={!src.includes("res.cloudinary.com")}
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      ) : (
        // No picture: the format's mark, drawn large and cropped by the
        // frame over a fine dot grid, so a row of text-only resources still
        // looks composed rather than like empty placeholders.
        <div className="absolute inset-0" aria-hidden>
          <div className="absolute inset-0 [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:14px_14px] opacity-[0.12]" />
          <Icon
            className="absolute -right-[6%] -bottom-[16%] h-[92%] w-auto -rotate-12 opacity-90"
            strokeWidth={1.25}
          />
        </div>
      )}
      {isVideo && showPlay && src && (
        <span
          aria-hidden
          className="absolute inset-0 grid place-items-center bg-black/10 transition-colors group-hover:bg-black/20"
        >
          <span className="grid size-12 place-items-center rounded-full bg-white/95 text-black shadow-sm">
            <Play className="size-5 translate-x-px fill-current" />
          </span>
        </span>
      )}
      {clock && (
        <span className="absolute right-2 bottom-2 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
          {clock}
        </span>
      )}
    </div>
  );
}
