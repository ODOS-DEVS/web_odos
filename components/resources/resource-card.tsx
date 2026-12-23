import Link from "next/link";
import { Lock } from "lucide-react";
import { cn } from "@/libs/cn";
import { KIND_COPY, resourceHref, timeLabel } from "@/libs/resource-format";
import type { ResourceSummary } from "@/types/resources";
import { KIND_ICON, KIND_SURFACE, ResourceArt, resourceImage } from "./resource-art";

/** "Video, 4 min watch" -- the two facts that decide whether to open it now. */
export function ResourceMeta({ resource, className }: { resource: ResourceSummary; className?: string }) {
  const Icon = KIND_ICON[resource.kind];
  const time = timeLabel(resource);
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted", className)}>
      <span className="inline-flex items-center gap-1 font-medium text-foreground">
        <Icon className="size-3.5" aria-hidden />
        {KIND_COPY[resource.kind].label}
      </span>
      {time && <span>{time}</span>}
      {resource.isMembersOnly && (
        <span className="inline-flex items-center gap-1">
          <Lock className="size-3" aria-hidden />
          Members
        </span>
      )}
    </p>
  );
}

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** The standard card: picture, format and time, title, one line of summary. */
export function ResourceCard({
  resource,
  className,
  sizes,
  priority,
}: {
  resource: ResourceSummary;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  return (
    <Link href={resourceHref(resource.slug)} className={cn("group flex min-w-0 flex-col rounded-2xl", focusRing, className)}>
      <ResourceArt
        resource={resource}
        sizes={sizes ?? "(min-width:1280px) 23vw, (min-width:768px) 31vw, 80vw"}
        priority={priority}
        className="aspect-[16/10] w-full rounded-2xl"
      />
      <div className="mt-3 min-w-0 px-0.5">
        <ResourceMeta resource={resource} />
        <h3 className="mt-1.5 line-clamp-2 text-[15px] leading-snug font-semibold group-hover:text-accent">
          {resource.title}
        </h3>
        {resource.summary && <p className="mt-1 line-clamp-2 text-sm leading-5 text-muted">{resource.summary}</p>}
      </div>
    </Link>
  );
}

/** A compact row for lists beside something larger: thumbnail, format, title. */
export function ResourceRow({ resource, className }: { resource: ResourceSummary; className?: string }) {
  return (
    <Link
      href={resourceHref(resource.slug)}
      className={cn("group -mx-2 flex min-w-0 items-start gap-3 rounded-xl p-2 hover:bg-surface-muted", focusRing, className)}
    >
      <ResourceArt
        resource={resource}
        sizes="112px"
        showPlay={false}
        iconClassName="size-5"
        className="aspect-[4/3] w-24 shrink-0 rounded-lg sm:w-28"
      />
      <div className="min-w-0 py-0.5">
        <ResourceMeta resource={resource} />
        <h3 className="mt-1 line-clamp-2 text-sm leading-snug font-semibold group-hover:text-accent">{resource.title}</h3>
      </div>
    </Link>
  );
}

/** The large editorial card that leads a featured section. */
export function ResourceFeature({
  resource,
  priority,
  headingLevel: H = "h3",
}: {
  resource: ResourceSummary;
  priority?: boolean;
  headingLevel?: "h2" | "h3";
}) {
  // Without a picture, a big empty frame is just a coloured box. The words
  // become the card instead, set on the format's own surface.
  if (!resourceImage(resource)) {
    const Icon = KIND_ICON[resource.kind];
    return (
      <Link
        href={resourceHref(resource.slug)}
        className={cn(
          "group relative flex min-w-0 flex-col overflow-hidden rounded-3xl p-6 sm:min-h-72 sm:p-9",
          KIND_SURFACE[resource.kind],
          focusRing,
        )}
      >
        {/* One large, cropped mark carries the card where a cover would. */}
        <Icon
          aria-hidden
          strokeWidth={1}
          className="pointer-events-none absolute -right-10 -bottom-12 size-56 -rotate-12 opacity-15 sm:size-72"
        />
        <span className="relative inline-flex items-center gap-2 text-sm font-semibold">
          <Icon className="size-5" aria-hidden />
          {KIND_COPY[resource.kind].label}
          {timeLabel(resource) && <span className="font-normal opacity-75">{timeLabel(resource)}</span>}
        </span>
        <span className="relative mt-6 block max-w-2xl sm:mt-auto sm:pt-10">
          <H className="text-2xl leading-tight font-semibold text-balance group-hover:underline sm:text-[2rem]">
            {resource.title}
          </H>
          {resource.summary && (
            <span className="mt-3 line-clamp-3 block text-sm leading-6 opacity-75 sm:text-base">{resource.summary}</span>
          )}
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold">
            {resource.kind === "video" ? "Watch now" : "Read it"}
            <span aria-hidden className="transition-transform group-hover:translate-x-0.5">›</span>
          </span>
        </span>
      </Link>
    );
  }
  return (
    <Link href={resourceHref(resource.slug)} className={cn("group block min-w-0 rounded-3xl", focusRing)}>
      <ResourceArt
        resource={resource}
        priority={priority}
        sizes="(min-width:1024px) 55vw, 100vw"
        iconClassName="size-14"
        className="aspect-[16/9] w-full rounded-3xl"
      />
      <div className="mt-4 max-w-2xl">
        <ResourceMeta resource={resource} />
        <H className="mt-2 text-xl leading-tight font-semibold text-balance group-hover:text-accent sm:text-2xl">
          {resource.title}
        </H>
        {resource.summary && <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted sm:text-base">{resource.summary}</p>}
      </div>
    </Link>
  );
}

export function ResourceCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("min-w-0", className)} aria-hidden>
      <div className="aspect-[16/10] w-full animate-pulse rounded-2xl bg-surface-muted" />
      <div className="mt-3 h-3 w-24 animate-pulse rounded bg-surface-muted" />
      <div className="mt-2 h-4 w-4/5 animate-pulse rounded bg-surface-muted" />
    </div>
  );
}
