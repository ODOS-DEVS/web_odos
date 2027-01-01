"use client";

import Link from "next/link";
import { BookOpen, PlayCircle } from "lucide-react";
import { Media } from "@/components/ui/media";
import { SaveSearchButton } from "@/components/search/save-search-button";
import { useSiteSuggestions } from "@/hooks/use-shopper-alerts";
import { resourceHref, timeLabel } from "@/libs/resource-format";
import { cn } from "@/libs/cn";
import type { ResourceKind } from "@/types/resources";
import type { ResourceSuggestion, SavedSearchScope } from "@/types/shopper-alerts";

type Props = {
  query: string;
  /** Filters to save with the search; defaults to those on the URL. */
  filters?: Record<string, string>;
  scope?: SavedSearchScope;
  /** The results page's own count. Below 3 the "did you mean" line shows; unknown, the server decides. */
  resultCount?: number;
  /** Where a corrected query should go. Defaults to `/products?q=`. */
  hrefForQuery?: (query: string) => string;
  className?: string;
};

/**
 * Everything a results page adds around its own grid, in one mountable piece:
 *
 *  - "Did you mean …?" when the search found little, linking the corrected query.
 *  - "Save this search", which also turns on the daily new-results notice.
 *  - Up to three Resources guides that match, so a shopper typing "returns"
 *    finds the article as well as the products.
 *
 * Renders nothing extra while loading, and nothing at all for an empty query.
 */
export function SearchResultsExtras({ query, filters, scope = "products", resultCount, hrefForQuery, className }: Props) {
  const q = query.trim();
  const suggestions = useSiteSuggestions(q || undefined);
  if (!q) return null;

  const correction = suggestions.data?.query === q ? suggestions.data.didYouMean : null;
  const showCorrection = Boolean(correction) && (resultCount === undefined || resultCount < 3);
  const resources = suggestions.data?.query === q ? suggestions.data.resources.slice(0, 3) : [];
  const href = hrefForQuery ?? ((value: string) => `/products?q=${encodeURIComponent(value)}`);

  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 text-[15px] text-foreground/90 empty:hidden" aria-live="polite">
          {showCorrection && correction ? (
            <>
              Did you mean{" "}
              <Link
                href={href(correction)}
                className="font-semibold break-words text-foreground underline underline-offset-4 hover:text-accent"
              >
                {correction}
              </Link>
              ?
            </>
          ) : null}
        </p>
        <SaveSearchButton query={q} filters={filters} scope={scope} className="self-start sm:ml-auto sm:self-auto" />
      </div>

      {resources.length > 0 && (
        <section aria-labelledby="search-resources-heading" className="mt-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="search-resources-heading" className="text-[15px] font-semibold">
              From Resources
            </h2>
            <Link
              href={`/resources/search?q=${encodeURIComponent(q)}`}
              className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-foreground"
            >
              All guides
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
            {resources.map((resource) => (
              <li key={resource.id}>
                <ResourceRow resource={resource} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function ResourceRow({ resource, compact = false }: { resource: ResourceSuggestion; compact?: boolean }) {
  const meta = timeLabel({
    kind: resource.kind as ResourceKind,
    durationSeconds: resource.durationSeconds,
    readingMinutes: resource.readingMinutes,
  });
  const Icon = resource.kind === "video" ? PlayCircle : BookOpen;
  return (
    <Link
      href={resourceHref(resource.slug)}
      className="group flex min-h-11 items-center gap-3 px-3 py-3 hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
    >
      {resource.coverImageUrl ? (
        <Media src={resource.coverImageUrl} name={resource.title} sizes="56px" className="size-12 shrink-0 rounded-lg" />
      ) : (
        <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-surface-muted text-muted" aria-hidden>
          <Icon className="size-5" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium group-hover:underline group-hover:underline-offset-4">
          {resource.title}
        </span>
        {!compact && resource.summary && (
          <span className="mt-0.5 line-clamp-1 text-[13px] text-muted">{resource.summary}</span>
        )}
        {meta && <span className="mt-0.5 block text-[13px] text-muted">{meta}</span>}
      </span>
    </Link>
  );
}
