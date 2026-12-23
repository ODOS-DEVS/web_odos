"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Compass, History } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { QueryError } from "@/components/ui/query-error";
import { useSession } from "@/hooks/use-auth";
import { useRecentResources, useResourceBrowse, useResourceHome, useResourceViewer } from "@/hooks/use-resources";
import { cn } from "@/libs/cn";
import { viewerAudiences } from "@/libs/resource-cta";
import { INTERESTS, KIND_COPY, matchesInterest, searchHref, type InterestKey } from "@/libs/resource-format";
import type { ResourceSection, ResourceSummary } from "@/types/resources";
import { KIND_ICON } from "./resource-art";
import { ResourceCard, ResourceCardSkeleton, ResourceFeature, ResourceRow } from "./resource-card";
import { ResourceSearchBox } from "./resource-search-box";
import { ResourceSectionView } from "./resource-sections";
import { SuggestionForm } from "./suggestion-form";

const INTEREST_KEYS = new Set<string>(INTERESTS.map((i) => i.key));

/** The resource the hero leads with: the featured section's first, else anything flagged featured. */
function pickLead(sections: ResourceSection[]): ResourceSummary | null {
  const featured = sections.find((s) => s.kind === "featured");
  if (featured?.resources[0]) return featured.resources[0];
  for (const s of sections) {
    const r = s.resources.find((x) => x.isFeatured);
    if (r) return r;
  }
  return null;
}

/**
 * The Resources hub.
 *
 * Built around one question -- "what do you want to get done on ODOS?" -- so
 * search sits in the hero, and choosing an interest re-arranges the page in
 * place rather than sending the visitor somewhere else. Everything shown comes
 * from the admin-arranged home endpoint; when there is nothing yet, the page
 * says so and asks what people would like explained.
 */
export function ResourcesHub() {
  const home = useResourceHome();
  const { viewer } = useResourceViewer();
  const session = useSession();
  const [interest, setInterestState] = useState<InterestKey>("all");

  // Arriving with ?for=… opens that interest. Read after mount so the server
  // render and hydration agree.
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

  const data = home.data;
  const lead = useMemo(() => (data ? pickLead(data.sections) : null), [data]);

  const sections = useMemo(() => {
    if (!data) return [];
    return data.sections
      .map((s) => ({
        ...s,
        resources: s.resources.filter(
          (r) => matchesInterest(r, interest) && !(s.kind === "featured" && r.id === lead?.id),
        ),
      }))
      .filter((s) => s.resources.length > 0);
  }, [data, interest, lead]);

  // A seller is offered their own side of the hub first, as a suggestion, not a filter.
  const suggestedInterest: InterestKey | null = useMemo(() => {
    const a = viewerAudiences(viewer);
    if (a.includes("service_providers") && !a.includes("product_vendors")) return "service_providers";
    if (a.includes("product_vendors")) return "product_vendors";
    return null;
  }, [viewer]);

  const unavailable = home.isError && !data;
  const empty = Boolean(data) && data!.sections.length === 0;

  return (
    <>
      <Hero lead={unavailable || empty ? null : lead} loading={home.isPending} categories={data?.categories ?? []} />

      <Container className="space-y-16 pb-8 sm:space-y-20">
        {unavailable || empty ? (
          <ComingSoon error={unavailable ? home.error : null} onRetry={() => home.refetch()} />
        ) : (
          <>
            <InterestSwitcher value={interest} onChange={setInterest} suggested={suggestedInterest} />

            <ContinueRow signedIn={Boolean(session)} />

            {home.isPending && !data ? (
              <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 4 }, (_, i) => (
                  <ResourceCardSkeleton key={i} />
                ))}
              </div>
            ) : sections.length ? (
              sections.map((s) => <ResourceSectionView key={s.id} section={s} />)
            ) : (
              <p className="rounded-2xl bg-surface-muted px-5 py-6 text-sm text-muted">
                Nothing in the arranged sections is aimed at this yet. Everything that is appears below.
              </p>
            )}

            {data && data.kinds.length > 0 && <FormatGrid kinds={data.kinds} />}

            <BrowseAll interest={interest} />
          </>
        )}

        <SuggestionForm />
      </Container>
    </>
  );
}

/* ---------- Hero ---------- */

function Hero({
  lead,
  loading,
  categories,
}: {
  lead: ResourceSummary | null;
  loading: boolean;
  categories: { slug: string; title: string; count: number }[];
}) {
  const topics = categories.filter((c) => c.count > 0).slice(0, 6);
  return (
    <section className="border-b border-line/70 bg-surface-muted/50">
      <Container
        className={cn(
          "grid gap-10 py-10 sm:py-14 lg:items-center lg:gap-14 lg:py-16",
          (lead || loading) && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]",
        )}
      >
        <div className="max-w-xl">
          <h1 className="text-[2rem] leading-[1.08] font-bold tracking-tight text-balance sm:text-5xl">
            Get more out of ODOS
          </h1>
          <p className="mt-4 text-base leading-7 text-muted sm:text-lg">
            Short videos, quick guides and the features worth knowing about, whether you&apos;re shopping, selling or
            offering a service.
          </p>
          <ResourceSearchBox className="mt-7" />
          {topics.length > 0 && (
            <div className="mt-5">
              <h2 className="sr-only">Popular topics</h2>
              <ul className="flex flex-wrap gap-2">
                {topics.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={searchHref({ category: c.slug })}
                      className="press inline-flex rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm hover:border-foreground"
                    >
                      {c.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {lead ? (
          <div>
            <p className="mb-3 text-sm font-medium text-muted">Editor&apos;s pick</p>
            <ResourceFeature resource={lead} priority headingLevel="h2" />
          </div>
        ) : loading ? (
          <div className="aspect-[16/9] w-full animate-pulse rounded-3xl bg-surface-muted" aria-hidden />
        ) : null}
      </Container>
    </section>
  );
}

/* ---------- Interest switcher ---------- */

function InterestSwitcher({
  value,
  onChange,
  suggested,
}: {
  value: InterestKey;
  onChange: (v: InterestKey) => void;
  suggested: InterestKey | null;
}) {
  return (
    <section aria-labelledby="explore-by-interest" className="pt-10 sm:pt-12">
      <h2 id="explore-by-interest" className="text-sm font-medium text-muted">
        Explore by interest
      </h2>
      <div
        role="radiogroup"
        aria-labelledby="explore-by-interest"
        className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {INTERESTS.map((i) => {
          const selected = value === i.key;
          return (
            <button
              key={i.key}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(i.key)}
              className={cn(
                "press shrink-0 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors pointer-coarse:min-h-11",
                selected
                  ? "border-foreground bg-foreground text-background"
                  : "border-line bg-surface hover:border-foreground",
              )}
            >
              {i.label}
              {suggested === i.key && !selected && (
                <>
                  <span aria-hidden className="ml-2 inline-block size-1.5 rounded-full bg-accent align-middle" />
                  <span className="sr-only"> (matches your store)</span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Continue ---------- */

function ContinueRow({ signedIn }: { signedIn: boolean }) {
  const { items } = useRecentResources();
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="continue-heading">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 id="continue-heading" className="flex items-center gap-2 text-lg font-semibold sm:text-xl">
          <History className="size-5 text-muted" aria-hidden />
          Pick up where you left off
        </h2>
        {signedIn && (
          <Link href="/resources/saved" className="inline-flex items-center gap-1.5 py-2 text-sm font-medium hover:text-accent">
            <Bookmark className="size-4" aria-hidden />
            Saved and history
          </Link>
        )}
      </div>
      <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-4">
        {items.slice(0, 4).map((r) => (
          <li key={r.slug}>
            <ResourceRow resource={r} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Formats ---------- */

function FormatGrid({ kinds }: { kinds: { kind: ResourceSummary["kind"]; count: number }[] }) {
  return (
    <section aria-labelledby="formats-heading">
      <h2 id="formats-heading" className="mb-5 text-xl font-semibold sm:text-2xl">
        Explore by format
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(10.5rem,1fr))]">
        {kinds.map(({ kind, count }) => {
          const Icon = KIND_ICON[kind];
          return (
            <li key={kind}>
              <Link
                href={searchHref({ kind })}
                className="press group flex h-full flex-col rounded-2xl border border-line bg-surface p-4 hover:border-foreground sm:p-5"
              >
                <Icon className="size-6 text-accent" aria-hidden />
                <span className="mt-4 font-semibold">{KIND_COPY[kind].plural}</span>
                <span className="mt-1 text-xs leading-5 text-muted sm:text-sm">{KIND_COPY[kind].blurb}</span>
                <span className="mt-auto pt-3 text-xs font-medium text-muted tabular-nums">
                  {count} {count === 1 ? "item" : "items"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- Everything ---------- */

function BrowseAll({ interest }: { interest: InterestKey }) {
  const params = useMemo(() => (interest === "all" ? {} : { audience: interest }), [interest]);
  const list = useResourceBrowse(params);
  const label = INTERESTS.find((i) => i.key === interest)?.label;

  if (list.isError && list.items.length === 0) {
    return <QueryError error={list.error} onRetry={() => list.refetch()} />;
  }
  if (!list.isPending && list.items.length === 0) return null;

  return (
    <section aria-labelledby="everything-heading" aria-busy={list.isPlaceholderData || undefined}>
      <div className="mb-5 flex items-end justify-between gap-4">
        <h2 id="everything-heading" className="text-xl font-semibold sm:text-2xl">
          {interest === "all" ? "Everything in Resources" : `Everything for ${label?.toLowerCase()}`}
        </h2>
        {list.total > 0 && <span className="text-sm text-muted tabular-nums">{list.total} in all</span>}
      </div>
      {list.isPending ? (
        <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <ResourceCardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <ul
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
    <section className="pt-12 text-center sm:pt-16">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent-soft text-accent">
        <Compass className="size-6" aria-hidden />
      </span>
      <h2 className="mt-5 text-2xl font-semibold">The first guides are on their way</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted sm:text-base">
        This is where you&apos;ll find videos, quick guides and updates about shopping, selling and offering services
        on ODOS. Until then, the Help Centre has answers to the most common questions.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/help">Visit the Help Centre</ButtonLink>
        <ButtonLink href="/sell" variant="outline">
          How selling on ODOS works
        </ButtonLink>
      </div>
    </section>
  );
}
