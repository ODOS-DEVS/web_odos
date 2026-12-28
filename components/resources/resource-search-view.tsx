"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Sheet } from "@/components/ui/sheet";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { QueryError } from "@/components/ui/query-error";
import { inputClass } from "@/components/ui/field";
import { useResourceBrowse, useResourceCategories, useResourceHome } from "@/hooks/use-resources";
import { cn } from "@/libs/cn";
import { INTERESTS, KIND_COPY, SORT_LABEL, defaultSort, searchHref, type InterestKey } from "@/libs/resource-format";
import {
  RESOURCE_KINDS,
  type ResourceAudience,
  type ResourceCategory,
  type ResourceKind,
  type ResourceListParams,
  type ResourceSort,
} from "@/types/resources";
import { ResourceListRow, ResourceListSkeleton } from "./resource-card";
import { ResourceSearchBox } from "./resource-search-box";
import { SuggestionForm } from "./suggestion-form";

/**
 * Search and filtered browsing. Filters live in the URL (so results can be
 * shared and survive a refresh) but changing one never reloads the page: the
 * address is replaced in place and the previous results stay on screen,
 * dimmed, until the new ones arrive. Filters sit in a sidebar on desktop and
 * in a panel on phones.
 */
export function ResourceSearchView({ initial }: { initial: ResourceListParams }) {
  const [params, setParamsState] = useState<ResourceListParams>(initial);
  const [filtersOpen, setFiltersOpen] = useState(false);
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
  const kinds: { kind: ResourceKind; count: number | null }[] = home.data?.kinds.length
    ? home.data.kinds
    : (params.kind ? [params.kind] : [...RESOURCE_KINDS]).map((kind) => ({ kind, count: null }));
  const cats = (categories.data ?? []).filter((c) => c.count > 0 || c.slug === params.category);
  const activeCategory = cats.find((c) => c.slug === params.category);
  const sorts: ResourceSort[] = params.q ? ["relevance", "newest", "popular"] : ["recommended", "newest", "popular"];
  const activeFilters = [params.kind, params.category, params.audience, params.tag].filter(Boolean).length;
  const clear = () => setParams({ q: params.q });

  const heading = params.q
    ? `Results for “${params.q}”`
    : activeCategory && !params.kind
      ? activeCategory.title
      : params.kind && !activeCategory
        ? KIND_COPY[params.kind].plural
        : params.tag && activeFilters === 1
          ? `Tagged “${params.tag}”`
          : "All resources";

  const filters = (
    <Filters params={params} patch={patch} kinds={kinds} categories={cats} onClear={activeFilters ? clear : undefined} />
  );

  return (
    <Container className="py-8 sm:py-10">
      <nav aria-label="Breadcrumb">
        <ol className="flex items-center gap-1.5 text-sm text-muted">
          <li>
            <Link href="/resources" className="inline-flex min-h-10 items-center hover:text-foreground sm:min-h-0">
              Resources
            </Link>
          </li>
          <li className="inline-flex items-center gap-1.5">
            <ChevronRight className="size-3.5" aria-hidden />
            <span aria-current="page">Search</span>
          </li>
        </ol>
      </nav>
      <div className="mt-3 flex flex-col gap-5 border-b border-line pb-6 lg:flex-row lg:items-end lg:justify-between">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.03em] break-words sm:text-4xl">{heading}</h1>
        <ResourceSearchBox
          key={params.q ?? ""}
          defaultValue={params.q ?? ""}
          onSearch={(q) => setParams({ ...params, q: q || undefined, sort: undefined })}
          size="md"
          className="w-full lg:max-w-md"
        />
      </div>

      <div className="mt-8 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-14">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-28">{filters}</div>
        </aside>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted tabular-nums" aria-live="polite">
              {list.isPending
                ? "Searching…"
                : list.isError && !list.items.length
                  ? ""
                  : `${list.total} ${list.total === 1 ? "result" : "results"}`}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg lg:hidden"
                onClick={() => setFiltersOpen(true)}
                aria-haspopup="dialog"
              >
                <SlidersHorizontal className="size-4" aria-hidden />
                Filters
                {activeFilters > 0 && <span className="tabular-nums text-muted">({activeFilters})</span>}
              </Button>
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted max-sm:sr-only">Sort by</span>
                <select
                  value={query.sort}
                  onChange={(e) => patch({ sort: e.target.value as ResourceSort })}
                  className={cn(inputClass, "h-11 w-auto min-w-32 rounded-lg py-0 pr-8 text-base sm:h-9 sm:text-sm")}
                >
                  {sorts.map((s) => (
                    <option key={s} value={s}>
                      {SORT_LABEL[s]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <ActiveFilters params={params} categories={cats} patch={patch} />

          <div className="mt-3">
            {list.isPending ? (
              <ResourceListSkeleton rows={8} className="border-t border-line" />
            ) : list.isError && !list.items.length ? (
              <QueryError error={list.error} onRetry={() => list.refetch()} />
            ) : list.items.length === 0 ? (
              <NoResults
                q={params.q}
                filtered={activeFilters > 0}
                onClear={clear}
                onTopic={(slug) => setParams({ category: slug })}
                categories={cats}
              />
            ) : (
              <>
                <ul
                  aria-busy={list.isPlaceholderData || undefined}
                  className={cn(
                    "divide-y divide-line border-t border-line",
                    list.isPlaceholderData && "opacity-60 transition-opacity",
                  )}
                >
                  {list.items.map((r) => (
                    <li key={r.id}>
                      <ResourceListRow resource={r} showCategory={!params.category} />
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
        </div>
      </div>

      <Sheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        labelId="resource-filters-title"
        footer={
          <Button size="lg" className="w-full" onClick={() => setFiltersOpen(false)}>
            {list.isPending ? "Show results" : `Show ${list.total} ${list.total === 1 ? "result" : "results"}`}
          </Button>
        }
      >
        {filters}
      </Sheet>
    </Container>
  );
}

/* ---------- Filters ---------- */

function Filters({
  params,
  patch,
  kinds,
  categories,
  onClear,
}: {
  params: ResourceListParams;
  patch: (p: Partial<ResourceListParams>) => void;
  kinds: { kind: ResourceKind; count: number | null }[];
  categories: ResourceCategory[];
  onClear?: () => void;
}) {
  const interest: InterestKey = (params.audience as InterestKey | undefined) ?? "all";
  return (
    <div className="space-y-8">
      <FilterGroup
        label="Who it's for"
        value={interest}
        onChange={(v) => patch({ audience: v === "all" ? undefined : (v as ResourceAudience) })}
        options={INTERESTS.map((i) => ({ value: i.key, label: i.label }))}
      />
      <FilterGroup
        label="Topic"
        value={params.category ?? ""}
        onChange={(v) => patch({ category: v || undefined })}
        options={[
          { value: "", label: "All topics" },
          ...categories.map((c) => ({ value: c.slug, label: c.title, count: c.count })),
        ]}
      />
      <FilterGroup
        label="Format"
        value={params.kind ?? ""}
        onChange={(v) => patch({ kind: (v || undefined) as ResourceKind | undefined })}
        options={[
          { value: "", label: "All formats" },
          ...kinds.map((k) => ({ value: k.kind, label: KIND_COPY[k.kind].plural, count: k.count ?? undefined })),
        ]}
      />
      {onClear && (
        <button type="button" onClick={onClear} className="text-sm font-medium text-accent hover:underline">
          Clear all filters
        </button>
      )}
    </div>
  );
}

function FilterGroup({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string; count?: number }[];
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{label}</legend>
      <div role="radiogroup" aria-label={label} className="mt-2 space-y-0.5">
        {options.map((o) => {
          const selected = value === o.value;
          return (
            <button
              key={o.value || "all"}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(o.value)}
              className={cn(
                "flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors pointer-coarse:min-h-11",
                "outline-none focus-visible:ring-2 focus-visible:ring-accent",
                selected ? "bg-surface-muted font-medium text-foreground" : "text-muted hover:bg-surface-muted/60 hover:text-foreground",
              )}
            >
              <span className="min-w-0 truncate">{o.label}</span>
              {o.count != null && <span className="shrink-0 text-xs tabular-nums text-muted">{o.count}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The filters in force, each removable, so the reader can see why the list looks the way it does. */
function ActiveFilters({
  params,
  categories,
  patch,
}: {
  params: ResourceListParams;
  categories: ResourceCategory[];
  patch: (p: Partial<ResourceListParams>) => void;
}) {
  const chips: { key: string; label: string; remove: Partial<ResourceListParams> }[] = [];
  if (params.audience) {
    const l = INTERESTS.find((i) => i.key === params.audience)?.label ?? params.audience;
    chips.push({ key: "audience", label: l, remove: { audience: undefined } });
  }
  if (params.category) {
    const l = categories.find((c) => c.slug === params.category)?.title ?? params.category;
    chips.push({ key: "category", label: l, remove: { category: undefined } });
  }
  if (params.kind) chips.push({ key: "kind", label: KIND_COPY[params.kind].plural, remove: { kind: undefined } });
  if (params.tag) chips.push({ key: "tag", label: `Tag: ${params.tag}`, remove: { tag: undefined } });
  if (!chips.length) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-2" aria-label="Active filters">
      {chips.map((c) => (
        <li key={c.key}>
          <button
            type="button"
            onClick={() => patch(c.remove)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line py-1 pr-2.5 pl-3 text-[13px] font-medium hover:border-foreground/40 sm:min-h-0"
          >
            {c.label}
            <X className="size-3.5 text-muted" aria-hidden />
            <span className="sr-only">Remove filter</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function NoResults({
  q,
  filtered,
  onClear,
  onTopic,
  categories,
}: {
  q?: string;
  filtered: boolean;
  onClear: () => void;
  onTopic: (slug: string) => void;
  categories: { slug: string; title: string }[];
}) {
  return (
    <div className="space-y-12 border-t border-line pt-8">
      <div className="max-w-lg">
        <h2 className="text-lg font-semibold">{filtered || !q ? "Nothing matches these filters" : `Nothing about “${q}” yet`}</h2>
        <p className="mt-1 text-[15px] leading-7 text-muted">
          {filtered
            ? "Try removing a filter, or browse a topic instead."
            : "Try a different word, or browse a topic. You can also ask us to cover it below."}
        </p>
        {filtered && (
          <button type="button" onClick={onClear} className="mt-3 text-sm font-medium text-accent hover:underline">
            Clear all filters
          </button>
        )}
        {categories.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2">
            {categories.slice(0, 8).map((c) => (
              <li key={c.slug}>
                <button
                  type="button"
                  onClick={() => onTopic(c.slug)}
                  className="inline-flex min-h-10 items-center rounded-full border border-line px-3 py-1.5 text-sm hover:border-foreground/40 sm:min-h-0"
                >
                  {c.title}
                </button>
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
