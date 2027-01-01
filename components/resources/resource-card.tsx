import Link from "next/link";
import { Lock } from "lucide-react";
import { cn } from "@/libs/cn";
import { KIND_COPY, publishedLabel, resourceHref, timeLabel } from "@/libs/resource-format";
import type { ResourceSummary } from "@/types/resources";
import { KindMark, ResourceArt, resourceImage } from "./resource-art";

export const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** Format and time: the two facts that decide whether to open it now. Separated by space, not dots. */
export function ResourceMeta({
  resource,
  showKind = true,
  showCategory = false,
  showDate = false,
  className,
}: {
  resource: ResourceSummary;
  showKind?: boolean;
  showCategory?: boolean;
  showDate?: boolean;
  className?: string;
}) {
  const time = timeLabel(resource);
  const date = showDate ? publishedLabel(resource.publishedAt ?? resource.updatedAt) : null;
  return (
    <p className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted", className)}>
      {showKind && <span className="font-medium text-foreground/80">{KIND_COPY[resource.kind].label}</span>}
      {showCategory && resource.category && <span>{resource.category.title}</span>}
      {date && <time dateTime={resource.publishedAt ?? resource.updatedAt ?? undefined}>{date}</time>}
      {time && <span className="tabular-nums">{time}</span>}
      {resource.isMembersOnly && (
        <span className="inline-flex items-center gap-1">
          <Lock className="size-3" aria-hidden />
          Members
        </span>
      )}
    </p>
  );
}

/**
 * A row in a library list: mark (or the real thumbnail), title, one line of
 * summary, and the facts on the right. Rows sit in a `divide-y` list; the row
 * itself has no box.
 */
export function ResourceListRow({
  resource,
  showCategory = true,
  className,
}: {
  resource: ResourceSummary;
  showCategory?: boolean;
  className?: string;
}) {
  const image = resourceImage(resource);
  return (
    <Link
      href={resourceHref(resource.slug)}
      className={cn(
        "group -mx-3 flex min-w-0 items-start gap-4 rounded-lg px-3 py-4 transition-colors hover:bg-surface-muted/60",
        focusRing,
        className,
      )}
    >
      {image ? (
        <ResourceArt
          resource={resource}
          sizes="128px"
          className="mt-0.5 aspect-video w-24 shrink-0 rounded-lg sm:w-32"
        />
      ) : (
        <KindMark kind={resource.kind} className="mt-0.5" />
      )}
      <div className="min-w-0 flex-1">
        <h3 className="text-[15px] leading-snug font-semibold underline-offset-2 group-hover:underline">
          {resource.title}
        </h3>
        {resource.summary && <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted sm:line-clamp-1">{resource.summary}</p>}
        <ResourceMeta resource={resource} showCategory={showCategory} className="mt-1.5" />
      </div>
    </Link>
  );
}

/** A small entry for side lists: mark, title, format. */
export function ResourceRow({ resource, className }: { resource: ResourceSummary; className?: string }) {
  return (
    <Link
      href={resourceHref(resource.slug)}
      className={cn("group flex min-w-0 items-start gap-3 rounded-lg py-2.5", focusRing, className)}
    >
      <KindMark kind={resource.kind} className="size-8" />
      <div className="min-w-0">
        <h3 className="line-clamp-2 text-sm leading-snug font-semibold underline-offset-2 group-hover:underline">
          {resource.title}
        </h3>
        <ResourceMeta resource={resource} className="mt-0.5 text-xs" />
      </div>
    </Link>
  );
}

/**
 * A card for a short, hand-picked set ("Start here"). Text-first: the real
 * picture goes on top only when there is one.
 */
export function ResourceCard({
  resource,
  className,
  sizes,
  priority,
  headingLevel: H = "h3",
}: {
  resource: ResourceSummary;
  className?: string;
  sizes?: string;
  priority?: boolean;
  headingLevel?: "h2" | "h3";
}) {
  const image = resourceImage(resource);
  return (
    <Link
      href={resourceHref(resource.slug)}
      className={cn(
        "group flex h-full min-w-0 flex-col rounded-xl border border-line bg-surface p-5 transition-colors hover:border-foreground/40",
        focusRing,
        className,
      )}
    >
      {image ? (
        <ResourceArt
          resource={resource}
          sizes={sizes ?? "(min-width:1024px) 30vw, 90vw"}
          priority={priority}
          className="-mx-1 -mt-1 mb-4 aspect-video rounded-lg"
        />
      ) : (
        <KindMark kind={resource.kind} className="mb-4" />
      )}
      <H className="text-base leading-snug font-semibold text-balance underline-offset-2 group-hover:underline">
        {resource.title}
      </H>
      {resource.summary && <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">{resource.summary}</p>}
      <ResourceMeta resource={resource} className="mt-auto pt-4" />
    </Link>
  );
}

export function ResourceListSkeleton({ rows = 6, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("divide-y divide-line", className)} aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-4 py-4">
          <div className="size-9 shrink-0 animate-pulse rounded-lg bg-surface-muted" />
          <div className="flex-1 space-y-2 pt-0.5">
            <div className="h-4 w-3/5 animate-pulse rounded bg-surface-muted" />
            <div className="h-3.5 w-4/5 animate-pulse rounded bg-surface-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ResourceCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("min-w-0 rounded-xl border border-line p-5", className)} aria-hidden>
      <div className="size-9 animate-pulse rounded-lg bg-surface-muted" />
      <div className="mt-4 h-4 w-4/5 animate-pulse rounded bg-surface-muted" />
      <div className="mt-3 h-3.5 w-full animate-pulse rounded bg-surface-muted" />
      <div className="mt-2 h-3.5 w-2/3 animate-pulse rounded bg-surface-muted" />
    </div>
  );
}
