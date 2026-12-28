"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, ChevronRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { QueryError } from "@/components/ui/query-error";
import { useSession } from "@/hooks/use-auth";
import { useRecentResources, useResourceBrowse, useResourceHome, useResourceViewer } from "@/hooks/use-resources";
import { cn } from "@/libs/cn";
import { viewerAudiences } from "@/libs/resource-cta";
import { INTERESTS, KIND_COPY, publishedLabel, resourceHref, searchHref, type InterestKey } from "@/libs/resource-format";
import { HUB_PAGE_SIZE, buildTopicIndex, pickStartHere, pickWhatsNew, type TopicEntry } from "@/libs/resource-hub";
import type { ResourceAudience, ResourceKind, ResourceListParams, ResourceSummary } from "@/types/resources";
import { KIND_ICON, categoryIcon } from "./resource-art";
import { ResourceCard, ResourceCardSkeleton, ResourceListRow, ResourceListSkeleton, focusRing } from "./resource-card";
import { ResourceSearchBox } from "./resource-search-box";
import { SuggestionForm } from "./suggestion-form";

const INTEREST_KEYS = new Set<string>(INTERESTS.map((i) => i.key));

function audienceParam(interest: InterestKey): ResourceListParams {
  return interest === "all" ? {} : { audience: interest as ResourceAudience };
}

/**
 * The Resources hub, laid out like a library rather than a feed:
 *
 *   header      title, purpose, search ("/"), audience tabs
 *   topics      every topic with its first few titles -- the library at a glance
 *   start here  up to three hand-picked starting points
 *   library     everything, as a filterable list   |   what's new, dated
 *
 * The audience tabs re-arrange everything below them in place (and in the
 * URL as ?for=…) without a reload. Each resource appears in at most one of the
 * curated blocks.
 */
export function ResourcesHub() {
  const home = useResourceHome();
  const { viewer } = useResourceViewer();
  const [interest, setInterestState] = useState<InterestKey>("all");

  // Arriving with ?for=… opens that tab. Read after mount so the server render
  // and hydration agree.
  useEffect(() => {
    const linked = new URLSearchParams(window.location.search).get("for");
    if (!linked || !INTEREST_KEYS.has(linked)) return;
    const t = window.setTimeout(() => setInterestState(linked as InterestKey), 0);
    return () => window.clearTimeout(t);
  }, []);

  const setInterest = (next: InterestKey) => {
    setInterestState(next);
    const url = new URL(window.location.href);
    if (next === "all") url.searchParams.delete("for");
    else url.searchParams.set("for", next);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
  };

  // A seller is offered their own tab, marked, not forced.
  const suggested: InterestKey | null = useMemo(() => {
    const a = viewerAudiences(viewer);
    if (a.includes("service_providers") && !a.includes("product_vendors")) return "service_providers";
    if (a.includes("product_vendors")) return "product_vendors";
    return null;
  }, [viewer]);

  const data = home.data;
  const unavailable = home.isError && !data;
  const empty = Boolean(data) && data!.sections.length === 0 && data!.categories.every((c) => c.count === 0);

  return (
    <>
      <header className="border-b border-line">
        <Container className="pt-8 sm:pt-12">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
            <div className="max-w-xl">
              <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Resources</h1>
              <p className="mt-2 text-[15px] leading-7 text-muted sm:text-base">
                Guides, tips and answers for shopping, selling and offering services on ODOS.
              </p>
            </div>
            <ResourceSearchBox className="w-full lg:max-w-md" />
          </div>
          {!unavailable && !empty && <AudienceTabs value={interest} onChange={setInterest} suggested={suggested} />}
          {(unavailable || empty) && <div className="h-8 sm:h-10" />}
        </Container>
      </header>

      <Container className="pb-8">
        {unavailable || empty ? (
          <ComingSoon error={unavailable ? home.error : null} onRetry={() => home.refetch()} />
        ) : (
          <HubBody interest={interest} />
        )}
        <SuggestionForm className="mt-16 sm:mt-20" />
      </Container>
    </>
  );
}

/* ---------- Audience tabs ---------- */

function AudienceTabs({
  value,
  onChange,
  suggested,
}: {
  value: InterestKey;
  onChange: (v: InterestKey) => void;
  suggested: InterestKey | null;
}) {
  return (
    <div
      role="tablist"
      aria-label="Who it's for"
      className="-mx-4 mt-8 flex gap-6 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:mt-10 sm:gap-8 sm:px-0"
    >
      {INTERESTS.map((i) => {
        const selected = value === i.key;
        return (
          <button
            key={i.key}
            type="button"
            role="tab"
            id={`hub-tab-${i.key}`}
            aria-selected={selected}
            aria-controls="hub-panel"
            onClick={() => onChange(i.key)}
            className={cn(
              "relative -mb-px shrink-0 border-b-2 pt-1 pb-3 text-sm font-medium whitespace-nowrap transition-colors pointer-coarse:min-h-11",
              "outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-accent",
              selected ? "border-foreground text-foreground" : "border-transparent text-muted hover:text-foreground",
            )}
          >
            {i.label}
            {suggested === i.key && (
              <>
                <span aria-hidden className="ml-1.5 inline-block size-1.5 rounded-full bg-accent align-middle" />
                <span className="sr-only"> (matches your store)</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Body ---------- */

function HubBody({ interest }: { interest: InterestKey }) {
  const home = useResourceHome();
  const session = useSession();
  const base = useMemo(() => audienceParam(interest), [interest]);
  // One request brings the whole library (it is small); the topic index,
  // "What's new" and the list all read from it.
  const library = useResourceBrowse(base, true, HUB_PAGE_SIZE);
  const data = home.data;

  const topics = useMemo(
    () =>
      data
        ? buildTopicIndex(data.categories, library.items, interest, { complete: !library.hasNextPage })
        : [],
    [data, library.items, library.hasNextPage, interest],
  );
  const startHere = useMemo(() => (data ? pickStartHere(data.sections, interest) : []), [data, interest]);
  const whatsNew = useMemo(
    () =>
      data
        ? pickWhatsNew(
            library.items,
            data.sections,
            interest,
            startHere.map((r) => r.id),
          )
        : [],
    [data, library.items, interest, startHere],
  );

  const loading = (home.isPending && !data) || library.isPending;
  const label = INTERESTS.find((i) => i.key === interest)?.label.toLowerCase();

  return (
    <div
      id="hub-panel"
      role="tabpanel"
      aria-labelledby={`hub-tab-${interest}`}
      aria-busy={library.isPlaceholderData || undefined}
      className={cn("transition-opacity", library.isPlaceholderData && "opacity-60")}
    >
      <RecentStrip signedIn={Boolean(session)} />

      {(loading || startHere.length > 0) && (
        <section aria-labelledby="start-heading" className="mt-10 sm:mt-14">
          <h2 id="start-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
            Start here
          </h2>
          <p className="mt-1 text-[15px] text-muted">
            {interest === "all" ? "The guides most people read first." : `The guides most people read first, ${label}.`}
          </p>
          <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {loading
              ? Array.from({ length: 3 }, (_, i) => (
                  <li key={i}>
                    <ResourceCardSkeleton />
                  </li>
                ))
              : startHere.map((r, i) => (
                  <li key={r.id}>
                    <ResourceCard resource={r} priority={i === 0} />
                  </li>
                ))}
          </ul>
        </section>
      )}


      <section aria-labelledby="topics-heading" className="mt-16 sm:mt-20">
        <h2 id="topics-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
          Browse by topic
        </h2>
        {loading ? (
          <TopicSkeleton />
        ) : topics.length ? (
          <TopicIndex topics={topics} />
        ) : library.isError ? (
          <div className="mt-6">
            <QueryError error={library.error} onRetry={() => library.refetch()} />
          </div>
        ) : (
          <p className="mt-6 text-[15px] text-muted">Nothing is written {label} yet. Try Everything.</p>
        )}
      </section>

      <div className="mt-16 grid grid-cols-1 gap-12 sm:mt-20 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-16 xl:grid-cols-[minmax(0,1fr)_20rem]">
        {whatsNew.length > 0 && <WhatsNew items={whatsNew} className="lg:order-2" />}
        <Library interest={interest} kinds={data?.kinds ?? []} />
      </div>
    </div>
  );
}

/* ---------- Recently viewed ---------- */

function RecentStrip({ signedIn }: { signedIn: boolean }) {
  const { items } = useRecentResources();
  if (items.length === 0 && !signedIn) return null;
  return (
    <div className="mt-6 flex flex-col gap-3 border-b border-line pb-5 text-sm sm:flex-row sm:items-baseline sm:gap-5">
      {items.length > 0 && (
        <>
          <h2 className="shrink-0 font-medium text-muted">Recently viewed</h2>
          <ul className="-mx-4 flex min-w-0 flex-1 gap-x-5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:gap-y-1 sm:overflow-visible sm:px-0">
            {items.slice(0, 4).map((r) => (
              <li key={r.slug} className="shrink-0">
                <Link
                  href={resourceHref(r.slug)}
                  className="inline-flex min-h-10 items-center font-medium underline decoration-line underline-offset-4 hover:decoration-foreground sm:min-h-0"
                >
                  {r.title}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {signedIn && (
        <Link
          href="/resources/saved"
          className="inline-flex shrink-0 items-center gap-1.5 font-medium text-muted hover:text-foreground sm:ml-auto"
        >
          <Bookmark className="size-4" aria-hidden />
          Saved and history
        </Link>
      )}
    </div>
  );
}

/* ---------- Topic index ---------- */

function TopicIndex({ topics }: { topics: TopicEntry[] }) {
  return (
    <ul className="mt-6 grid grid-cols-1 gap-x-12 gap-y-10 border-t border-line pt-8 sm:grid-cols-2 lg:grid-cols-3">
      {topics.map(({ category, items, total }) => {
        const Icon = categoryIcon(category.icon);
        const href = searchHref({ category: category.slug });
        return (
          <li key={category.slug} className="min-w-0">
            <div className="flex items-start gap-3">
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-muted text-foreground/75"
              >
                <Icon className="size-[18px]" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <h3 className="text-[15px] leading-tight font-semibold">
                  <Link href={href} className={cn("hover:underline underline-offset-2", focusRing)}>
                    {category.title}
                  </Link>
                </h3>
                {category.description && <p className="mt-1 text-sm leading-6 text-muted">{category.description}</p>}
              </div>
            </div>
            <ul className="mt-2 sm:mt-4 sm:space-y-2.5 sm:pl-12">
              {items.map((r) => {
                const KindIcon = KIND_ICON[r.kind];
                return (
                  <li key={r.id}>
                    <Link
                      href={resourceHref(r.slug)}
                      className="group flex items-start gap-2.5 py-2.5 text-[15px] leading-snug sm:py-0"
                    >
                      <KindIcon className="mt-[3px] size-3.5 shrink-0 text-muted" aria-hidden />
                      <span className="text-foreground/90 underline-offset-2 group-hover:text-foreground group-hover:underline">
                        {r.title}
                      </span>
                      <span className="sr-only">, {KIND_COPY[r.kind].label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {total > items.length && (
              <Link
                href={href}
                className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline sm:ml-12"
              >
                All {total} in {category.title}
                <ChevronRight className="size-3.5" aria-hidden />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function TopicSkeleton() {
  return (
    <div className="mt-6 grid grid-cols-1 gap-x-12 gap-y-10 border-t border-line pt-8 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i}>
          <div className="flex gap-3">
            <div className="size-9 animate-pulse rounded-lg bg-surface-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/5 animate-pulse rounded bg-surface-muted" />
              <div className="h-3.5 w-4/5 animate-pulse rounded bg-surface-muted" />
            </div>
          </div>
          <div className="mt-4 space-y-3 sm:pl-12">
            <div className="h-3.5 w-3/4 animate-pulse rounded bg-surface-muted" />
            <div className="h-3.5 w-2/3 animate-pulse rounded bg-surface-muted" />
            <div className="h-3.5 w-3/5 animate-pulse rounded bg-surface-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- What's new ---------- */

function WhatsNew({ items, className }: { items: ResourceSummary[]; className?: string }) {
  return (
    <aside aria-labelledby="new-heading" className={className}>
      <div className="lg:sticky lg:top-28">
        <h2 id="new-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
          What&apos;s new
        </h2>
        <ol className="mt-5 divide-y divide-line border-y border-line">
          {items.map((r) => {
            const date = publishedLabel(r.publishedAt ?? r.updatedAt);
            return (
              <li key={r.id}>
                <Link href={resourceHref(r.slug)} className={cn("group block py-3.5", focusRing)}>
                  {date && (
                    <time dateTime={r.publishedAt ?? r.updatedAt ?? undefined} className="text-[13px] text-muted tabular-nums">
                      {date}
                    </time>
                  )}
                  <span className="mt-0.5 block text-[15px] leading-snug font-semibold underline-offset-2 group-hover:underline">
                    {r.title}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-muted">{KIND_COPY[r.kind].label}</span>
                </Link>
              </li>
            );
          })}
        </ol>
        <Link
          href={searchHref({ sort: "newest" })}
          className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
        >
          Everything, newest first
          <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </aside>
  );
}

/* ---------- Library ---------- */

function Library({ interest, kinds }: { interest: InterestKey; kinds: { kind: ResourceKind; count: number }[] }) {
  const [kind, setKind] = useState<ResourceKind | undefined>(undefined);
  const params = useMemo(() => ({ ...audienceParam(interest), ...(kind ? { kind } : {}) }), [interest, kind]);
  const list = useResourceBrowse(params, true, HUB_PAGE_SIZE);

  return (
    <section aria-labelledby="library-heading" className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="library-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
          All resources
        </h2>
        <Link href={searchHref({ ...params })} className="text-sm font-medium text-accent hover:underline">
          Search and filter
        </Link>
      </div>

      {kinds.length > 1 && (
        <div
          role="radiogroup"
          aria-label="Format"
          className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {[{ kind: undefined, count: 0 }, ...kinds].map((k) => {
            const selected = kind === k.kind;
            return (
              <button
                key={k.kind ?? "all"}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setKind(k.kind)}
                className={cn(
                  "press shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors pointer-coarse:min-h-10",
                  selected
                    ? "border-foreground bg-foreground text-background"
                    : "border-line text-foreground/80 hover:border-foreground/40 hover:text-foreground",
                )}
              >
                {k.kind ? KIND_COPY[k.kind].plural : "All formats"}
              </button>
            );
          })}
        </div>
      )}

      <p className="mt-5 text-[13px] text-muted tabular-nums" aria-live="polite">
        {list.isPending ? "Loading…" : list.isError && !list.items.length ? "" : `${list.total} ${list.total === 1 ? "resource" : "resources"}`}
      </p>

      {list.isPending ? (
        <ResourceListSkeleton className="mt-2 border-t border-line" />
      ) : list.isError && list.items.length === 0 ? (
        <div className="mt-4">
          <QueryError error={list.error} onRetry={() => list.refetch()} />
        </div>
      ) : list.items.length === 0 ? (
        <p className="mt-2 border-t border-line pt-6 text-[15px] text-muted">
          Nothing in this format yet.{" "}
          <button type="button" onClick={() => setKind(undefined)} className="font-medium text-accent hover:underline">
            Show all formats
          </button>
        </p>
      ) : (
        <ul
          className={cn(
            "mt-2 divide-y divide-line border-t border-line",
            list.isPlaceholderData && "opacity-60 transition-opacity",
          )}
        >
          {list.items.map((r) => (
            <li key={r.id}>
              <ResourceListRow resource={r} />
            </li>
          ))}
        </ul>
      )}
      <InfiniteSentinel
        hasMore={Boolean(list.hasNextPage)}
        loading={list.isFetchingNextPage}
        onLoadMore={() => list.fetchNextPage()}
      />
    </section>
  );
}

/* ---------- Nothing yet ---------- */

function ComingSoon({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const notDeployed =
    !error ||
    (typeof error === "object" && error !== null && "status" in error && [404, 0].includes((error as { status: number }).status));
  if (!notDeployed) {
    return (
      <div className="pt-10">
        <QueryError error={error} onRetry={onRetry} />
      </div>
    );
  }
  return (
    <section className="max-w-xl pt-12 sm:pt-16">
      <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">The first guides are on their way</h2>
      <p className="mt-2 text-[15px] leading-7 text-muted">
        Guides and answers about shopping, selling and offering services on ODOS will appear here. Until then, the Help
        Centre covers the most common questions.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink href="/help">Visit the Help Centre</ButtonLink>
        <ButtonLink href="/sell" variant="outline">
          How selling on ODOS works
        </ButtonLink>
      </div>
    </section>
  );
}
