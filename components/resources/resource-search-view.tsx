"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { SearchX, X } from "lucide-react";
import { Container } from "@/components/ui/container";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { QueryError } from "@/components/ui/query-error";
import { inputClass } from "@/components/ui/field";
import { useResourceBrowse, useResourceCategories, useResourceHome } from "@/hooks/use-resources";
import { cn } from "@/libs/cn";
import {
  INTERESTS,
  KIND_COPY,
  SORT_LABEL,
  defaultSort,
  searchHref,
  type InterestKey,
} from "@/libs/resource-format";
import {
  RESOURCE_KINDS,
  type ResourceAudience,
  type ResourceKind,
  type ResourceListParams,
  type ResourceSort,
} from "@/types/resources";
import { ResourceCard, ResourceCardSkeleton } from "./resource-card";
import { ResourceSearchBox } from "./resource-search-box";
import { SuggestionForm } from "./suggestion-form";

const chip = "press shrink-0 rounded-full border px-3.5 py-2 text-sm font-medium pointer-coarse:min-h-10";
const on = "border-foreground bg-foreground text-background";
const off = "border-line bg-surface hover:border-foreground";

/**
 * Search and filtered browsing. Filters live in the URL (so results can be
 * shared and survive a refresh) but changing one never reloads the page: the
 * address is replaced in place and the previous results stay on screen,
 * dimmed, until the new ones arrive.
 */
export function ResourceSearchView({ initial }: { initial: ResourceListParams }) {
  const [params, setParamsState] = useState<ResourceListParams>(initial);
  const setParams = (next: ResourceListParams) => {
    setParamsState(next);
    window.history.replaceState(window.history.state, "", searchHref(next));
  };
  const patch = (p: Partial<ResourceListParams>) => setParams({ ...params, ...p });

  const query = useMemo<ResourceListParams>(() => ({ ...params, sort: params.sort ?? defaultSort(params) }), [params]);
  const list = useResourceBrowse(query);
  const categories = useResourceCategories();
  const home = useResourceHome();

  // Only formats that exist, once we know; every format until then.
  const kinds: ResourceKind[] = home.data?.kinds.length
    ? home.data.kinds.map((k) => k.kind)
    : params.kind
      ? [params.kind]
      : [...RESOURCE_KINDS];
  const cats = (categories.data ?? []).filter((c) => c.count > 0 || c.slug === params.category);
  const activeCategory = cats.find((c) => c.slug === params.category);
  const interest: InterestKey = (params.audience as InterestKey | undefined) ?? "all";
  const sorts: ResourceSort[] = params.q ? ["relevance", "newest", "popular"] : ["recommended", "newest", "popular"];
  const filtered = Boolean(params.kind || params.category || params.audience || params.tag);

  const heading = params.q
    ? `Results for “${params.q}”`
    : params.kind
      ? KIND_COPY[params.kind].plural
      : activeCategory
        ? activeCategory.title
        : params.tag
          ? `#${params.tag}`
          : "Browse Resources";

  return (
    <Container className="py-8 sm:py-10">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/resources" className="hover:text-foreground">
          Resources
        </Link>
      </nav>
      <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-4xl">{heading}</h1>
      <ResourceSearchBox
        key={params.q ?? ""}
        defaultValue={params.q ?? ""}
        onSearch={(q) => setParams({ ...params, q: q || undefined, sort: undefined })}
        size="md"
        className="mt-5 max-w-2xl"
      />

      <div className="mt-6 space-y-3">
        <div role="radiogroup" aria-label="Who it's for" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {INTERESTS.map((i) => (
            <button
              key={i.key}
              type="button"
              role="radio"
              aria-checked={interest === i.key}
              onClick={() => patch({ audience: i.key === "all" ? undefined : (i.key as ResourceAudience) })}
              className={cn(chip, interest === i.key ? on : off)}
            >
              {i.label}
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Format" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          <button type="button" role="radio" aria-checked={!params.kind} onClick={() => patch({ kind: undefined })} className={cn(chip, !params.kind ? on : off)}>
            All formats
          </button>
          {kinds.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={params.kind === k}
              onClick={() => patch({ kind: params.kind === k ? undefined : k })}
              className={cn(chip, params.kind === k ? on : off)}
            >
              {KIND_COPY[k].plural}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {cats.length > 0 && (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted">Topic</span>
              <select
                value={params.category ?? ""}
                onChange={(e) => patch({ category: e.target.value || undefined })}
                className={cn(inputClass, "h-10 w-auto min-w-40 rounded-full py-0 pr-8")}
              >
                <option value="">All topics</option>
                {cats.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted">Sort</span>
            <select
              value={query.sort}
              onChange={(e) => patch({ sort: e.target.value as ResourceSort })}
              className={cn(inputClass, "h-10 w-auto min-w-36 rounded-full py-0 pr-8")}
            >
              {sorts.map((s) => (
                <option key={s} value={s}>
                  {SORT_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          {params.tag && (
            <button type="button" onClick={() => patch({ tag: undefined })} className={cn(chip, off, "inline-flex items-center gap-1.5")}>
              #{params.tag}
              <X className="size-3.5" aria-hidden />
              <span className="sr-only">Remove tag filter</span>
            </button>
          )}
          {filtered && (
            <button
              type="button"
              onClick={() => setParams({ q: params.q })}
              className="py-2 text-sm font-medium text-accent hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      <p className="mt-6 text-sm text-muted tabular-nums" aria-live="polite">
        {list.isPending ? "Searching…" : list.isError && !list.items.length ? "" : `${list.total} ${list.total === 1 ? "result" : "results"}`}
      </p>

      <div className="mt-4">
        {list.isPending ? (
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <ResourceCardSkeleton key={i} />
            ))}
          </div>
        ) : list.isError && !list.items.length ? (
          <QueryError error={list.error} onRetry={() => list.refetch()} />
        ) : list.items.length === 0 ? (
          <NoResults q={params.q} filtered={filtered} onClear={() => setParams({ q: params.q })} categories={cats} />
        ) : (
          <>
            <ul
              aria-busy={list.isPlaceholderData || undefined}
              className={cn(
                "grid gap-x-6 gap-y-10 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4",
                list.isPlaceholderData && "opacity-60 transition-opacity",
              )}
            >
              {list.items.map((r) => (
                <li key={r.id}>
                  <ResourceCard resource={r} />
                </li>
              ))}
            </ul>
            <InfiniteSentinel
              hasMore={Boolean(list.hasNextPage)}
              loading={list.isFetchingNextPage}
              onLoadMore={() => list.fetchNextPage()}
              endLabel={list.items.length > 12 ? "That's everything" : undefined}
            />
          </>
        )}
      </div>
    </Container>
  );
}

function NoResults({
  q,
  filtered,
  onClear,
  categories,
}: {
  q?: string;
  filtered: boolean;
  onClear: () => void;
  categories: { slug: string; title: string }[];
}) {
  return (
    <div className="space-y-10">
      <div className="rounded-3xl border border-dashed border-line px-6 py-12 text-center">
        <SearchX className="mx-auto size-9 text-muted" aria-hidden />
        <h2 className="mt-4 text-xl font-semibold">{filtered || !q ? "Nothing matches these filters" : `Nothing about “${q}” yet`}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          {filtered
            ? "Try fewer filters, or one of the topics below."
            : "Try a different word, or one of the topics below. You can also ask us to cover it."}
        </p>
        {filtered && (
          <button type="button" onClick={onClear} className="mt-4 text-sm font-semibold text-accent hover:underline">
            Clear filters
          </button>
        )}
        {categories.length > 0 && (
          <ul className="mt-6 flex flex-wrap justify-center gap-2">
            {categories.slice(0, 8).map((c) => (
              <li key={c.slug}>
                <Link href={searchHref({ category: c.slug })} className={cn(chip, off, "inline-flex")}>
                  {c.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <SuggestionForm
        key={q ?? ""}
        initialTopic={q ?? ""}
        heading="Can't find it? Ask us to explain it"
        description="Searches that find nothing help us decide what to write next. Add a line about what you were trying to do."
      />
    </div>
  );
}
