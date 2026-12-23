import Image from "next/image";
import {
  BookOpen,
  Briefcase,
  Compass,
  Flashlight,
  FolderOpen,
  Layers,
  Lightbulb,
  ListChecks,
  Megaphone,
  MessagesSquare,
  Play,
  ShoppingBag,
  Store,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/libs/cn";
import { clockDuration } from "@/libs/resource-format";
import { ownedImageOrNull } from "@/libs/image-host";
import type { ResourceKind, ResourceSummary } from "@/types/resources";

/** One small, consistent mark per format. */
export const KIND_ICON: Record<ResourceKind, LucideIcon> = {
  video: Play,
  guide: ListChecks,
  spotlight: Flashlight,
  tip: Lightbulb,
  update: Megaphone,
  story: BookOpen,
  faq: MessagesSquare,
};

/** Topic icons, by the lucide name an admin picks. Unknown names get a folder. */
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  compass: Compass,
  "shopping-bag": ShoppingBag,
  store: Store,
  briefcase: Briefcase,
  sparkles: Layers,
  layers: Layers,
  megaphone: Megaphone,
  lightbulb: Lightbulb,
  "book-open": BookOpen,
};

export function categoryIcon(name: string | null | undefined): LucideIcon {
  return (name && CATEGORY_ICONS[name]) || FolderOpen;
}

/** The picture a resource can honestly show, or null. */
export function resourceImage(resource: Pick<ResourceSummary, "coverImageUrl" | "video">): string | null {
  return ownedImageOrNull(resource.coverImageUrl) ?? ownedImageOrNull(resource.video?.thumbnailUrl);
}

/**
 * The format's mark in a small neutral tile. This is what a resource without a
 * picture shows: a label, not an imitation of artwork.
 */
export function KindMark({ kind, className }: { kind: ResourceKind; className?: string }) {
  const Icon = KIND_ICON[kind];
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface text-foreground/70",
        className,
      )}
    >
      <Icon className="size-4" strokeWidth={1.75} />
    </span>
  );
}

/**
 * A resource's real picture -- its cover or a video's thumbnail -- with the
 * play badge and running time on videos. Renders a quiet neutral frame with the
 * format mark only where a frame is unavoidable (the video player's poster).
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
}) {
  const src = resourceImage(resource);
  const Icon = KIND_ICON[resource.kind];
  const isVideo = resource.kind === "video";
  const clock = isVideo ? clockDuration(resource.durationSeconds) : null;

  return (
    <div className={cn("relative overflow-hidden bg-surface-muted", className)}>
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          sizes={sizes ?? "(min-width: 1024px) 30vw, 80vw"}
          priority={priority}
          unoptimized={!src.includes("res.cloudinary.com")}
          className="object-cover"
        />
      ) : (
        <span aria-hidden className="absolute inset-0 grid place-items-center text-muted">
          <Icon className="size-8" strokeWidth={1.5} />
        </span>
      )}
      {isVideo && showPlay && src && (
        <span aria-hidden className="absolute inset-0 grid place-items-center">
          <span className="grid size-11 place-items-center rounded-full bg-black/70 text-white">
            <Play className="size-4 translate-x-px fill-current" />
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
