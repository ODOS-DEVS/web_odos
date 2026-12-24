"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronRight, Clock, Eye, FolderOpen, Lock, MapPin } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { useRecordResourceView, useResourceDetail, useResourceViewer } from "@/hooks/use-resources";
import { ApiError } from "@/services/http";
import { cn } from "@/libs/cn";
import { tableOfContents, type TocEntry } from "@/libs/resource-body";
import { resolveCta } from "@/libs/resource-cta";
import {
  KIND_COPY,
  audienceChips,
  publishedLabel,
  resourceHref,
  searchHref,
  timeLabel,
  viewsLabel,
} from "@/libs/resource-format";
import type { ResourceDetail } from "@/types/resources";
import { CtaPanel, FeedbackPanel, SaveButton, ShareButton } from "./resource-actions";
import { KIND_ICON, ResourceArt, resourceImage } from "./resource-art";
import { ResourceBody } from "./resource-body";
import { ResourceListRow } from "./resource-card";
import { ResourcePlayer } from "./resource-player";
import { SuggestionForm } from "./suggestion-form";

export function ResourceDetailView({ slug }: { slug: string }) {
  const query = useResourceDetail(slug);
  const resource = query.data;
  useRecordResourceView(resource);

  if (!resource) {
    if (query.isPending) return <DetailSkeleton />;
    const status = query.error instanceof ApiError ? query.error.status : undefined;
    if (status === 401 || status === 403) return <MembersOnly slug={slug} />;
    if (status === 404) {
      return (
        <Container className="py-16">
          <EmptyState
            icon={<KIND_ICON.guide className="size-10 text-muted" aria-hidden />}
            iconBadge
            as="h1"
            title="This resource isn't available"
            description="It may have been moved or taken down."
            action={<ButtonLink href="/resources">Back to Resources</ButtonLink>}
          />
        </Container>
      );
    }
    return (
      <Container className="py-16">
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      </Container>
    );
  }

  return <ResourceArticle resource={resource} />;
}

/**
 * The article: breadcrumb; for videos the player across the full width; then a
 * reading column (~68ch) with a sticky "On this page" beside it on desktop.
 */
function ResourceArticle({ resource }: { resource: ResourceDetail }) {
  const { viewer } = useResourceViewer();
  const here = resourceHref(resource.slug);
  const cta = resolveCta(resource.cta, viewer, here);
  const isVideo = resource.kind === "video";
  const isSpotlight = resource.kind === "spotlight";
  const toc = useMemo(() => tableOfContents(resource.body), [resource.body]);
  const showToc = toc.length >= 2;
  const cover = !isVideo && resourceImage({ coverImageUrl: resource.coverImageUrl, video: null });

  return (
    <article className="pb-6">
      <Container className="max-w-6xl pt-6 sm:pt-8">
        <Breadcrumb resource={resource} />

        {isVideo && (
          <div className="mt-5">
            <ResourcePlayer resource={resource} />
          </div>
        )}

        <div
          className={cn(
            "mt-8 sm:mt-10",
            showToc && "lg:grid lg:grid-cols-[minmax(0,68ch)_14rem] lg:justify-between lg:gap-16",
          )}
        >
          <div className="max-w-[68ch] min-w-0">
            <header>
              <p className="flex items-center gap-2 text-sm font-medium text-muted">
                <KindLabel resource={resource} />
              </p>
              <h1 className="mt-3 text-[1.75rem] leading-[1.15] font-bold tracking-[-0.03em] text-balance break-words sm:text-4xl">
                {resource.title}
              </h1>
              {resource.summary && (
                <p className="mt-4 text-base leading-7 text-muted sm:text-lg sm:leading-8">{resource.summary}</p>
              )}
              <Meta resource={resource} />
              <Chips resource={resource} />
              <div className="mt-6 flex flex-wrap gap-2">
                <SaveButton resource={resource} />
                <ShareButton resource={resource} />
              </div>
            </header>

            {cover && (
              <ResourceArt
                resource={{ ...resource, video: null }}
                priority
                sizes="(min-width: 768px) 720px, 100vw"
                className="mt-8 aspect-video rounded-2xl border border-line"
              />
            )}

            {showToc && <MobileToc entries={toc} />}

            {/* A spotlight is about a place in ODOS, so where to find it comes first. */}
            {isSpotlight && cta && (
              <div className="mt-8">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted">
                  <MapPin className="size-4" aria-hidden />
                  Where to find it
                </h2>
                <CtaPanel cta={cta} heading="Open it in ODOS" />
              </div>
            )}

            <div className="mt-8 space-y-10 border-t border-line pt-8">
              {resource.body.length > 0 && <ResourceBody blocks={resource.body} />}
              {!isSpotlight && cta && <CtaPanel cta={cta} />}
              <FeedbackPanel resource={resource} />
            </div>

            {resource.related.length > 0 && (
              <section aria-labelledby="related-heading" className="mt-14">
                <h2 id="related-heading" className="text-lg font-semibold tracking-tight sm:text-xl">
                  Related
                </h2>
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {resource.related.map((r) => (
                    <li key={r.id}>
                      <ResourceListRow resource={r} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {showToc && (
            <aside className="hidden lg:block">
              <div className="sticky top-28">
                <OnThisPage entries={toc} />
              </div>
            </aside>
          )}
        </div>
      </Container>

      <Container className="mt-16 max-w-6xl sm:mt-20">
        <SuggestionForm
          heading="Still have a question?"
          description="If this didn't cover it, tell us what you'd like explained and we'll consider it for a future guide."
        />
      </Container>
    </article>
  );
}

function KindLabel({ resource }: { resource: ResourceDetail }) {
  const Icon = KIND_ICON[resource.kind];
  return (
    <Link href={searchHref({ kind: resource.kind })} className="inline-flex items-center gap-1.5 hover:text-foreground">
      <Icon className="size-4" aria-hidden />
      {KIND_COPY[resource.kind].label}
    </Link>
  );
}

function Breadcrumb({ resource }: { resource: ResourceDetail }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
        <li>
          <Link href="/resources" className="inline-flex min-h-10 items-center hover:text-foreground sm:min-h-0">
            Resources
          </Link>
        </li>
        {resource.category && (
          <li className="inline-flex items-center gap-1.5">
            <ChevronRight className="size-3.5" aria-hidden />
            <Link href={searchHref({ category: resource.category.slug })} className="inline-flex min-h-10 items-center hover:text-foreground sm:min-h-0">
              {resource.category.title}
            </Link>
          </li>
        )}
      </ol>
    </nav>
  );
}

/** Category, time, date and views as separate inline facts, each with its own icon. */
function Meta({ resource }: { resource: ResourceDetail }) {
  const time = timeLabel(resource);
  const views = viewsLabel(resource.stats.views);
  const news = resource.kind === "update" || resource.kind === "story";
  const iso = news ? resource.publishedAt : (resource.updatedAt ?? resource.publishedAt);
  const date = publishedLabel(iso);
  const item = "inline-flex items-center gap-1.5";
  return (
    <ul className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted sm:text-sm">
      {resource.category && (
        <li className={item}>
          <FolderOpen className="size-4" aria-hidden />
          <Link href={searchHref({ category: resource.category.slug })} className="hover:text-foreground hover:underline">
            {resource.category.title}
          </Link>
        </li>
      )}
      {time && (
        <li className={item}>
          <Clock className="size-4" aria-hidden />
          {time}
        </li>
      )}
      {date && (
        <li className={item}>
          <CalendarDays className="size-4" aria-hidden />
          <span>
            {news ? "Published " : "Updated "}
            <time dateTime={iso ?? undefined}>{date}</time>
          </span>
        </li>
      )}
      {views && (
        <li className={item}>
          <Eye className="size-4" aria-hidden />
          {views}
        </li>
      )}
    </ul>
  );
}

function Chips({ resource }: { resource: ResourceDetail }) {
  const audiences = audienceChips(resource.audiences);
  if (!audiences.length && !resource.tags.length) return null;
  return (
    <ul className="mt-4 flex flex-wrap gap-2" aria-label="Topics">
      {audiences.map((a) => (
        <li key={a} className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-foreground/80">
          For {a.toLowerCase()}
        </li>
      ))}
      {resource.tags.slice(0, 6).map((t) => (
        <li key={t}>
          <Link
            href={searchHref({ tag: t })}
            className="inline-flex min-h-9 items-center rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-foreground/40 hover:text-foreground sm:min-h-0 sm:px-2.5"
          >
            {t}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Which anchor is currently being read: the last one scrolled past the top band. */
function useActiveAnchor(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const nodes = ids.map((id) => document.getElementById(id)).filter((n): n is HTMLElement => Boolean(n));
    if (!nodes.length) return;
    const update = () => {
      let current: string | null = null;
      for (const n of nodes) if (n.getBoundingClientRect().top <= 140) current = n.id;
      setActive(current ?? nodes[0].id);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [ids]);
  return active;
}

function OnThisPage({ entries }: { entries: TocEntry[] }) {
  const ids = useMemo(() => entries.map((e) => e.id), [entries]);
  const active = useActiveAnchor(ids);
  return (
    <nav aria-labelledby="toc-heading">
      <h2 id="toc-heading" className="text-sm font-semibold">
        On this page
      </h2>
      <ol className="mt-3 border-l border-line text-sm">
        {entries.map((e) => (
          <li key={e.id}>
            <a
              href={`#${e.id}`}
              aria-current={active === e.id ? "location" : undefined}
              className={cn(
                "-ml-px block border-l-2 py-1.5 pl-3 leading-snug transition-colors",
                active === e.id
                  ? "border-foreground font-medium text-foreground"
                  : "border-transparent text-muted hover:text-foreground",
              )}
            >
              {e.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function MobileToc({ entries }: { entries: TocEntry[] }) {
  return (
    <details className="group mt-8 rounded-lg border border-line lg:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        On this page
        <ChevronRight className="size-4 text-muted transition-transform group-open:rotate-90" aria-hidden />
      </summary>
      <ol className="border-t border-line px-4 py-2 text-sm">
        {entries.map((e) => (
          <li key={e.id}>
            <a href={`#${e.id}`} className="block py-2 text-muted hover:text-foreground">
              {e.text}
            </a>
          </li>
        ))}
      </ol>
    </details>
  );
}

function MembersOnly({ slug }: { slug: string }) {
  return (
    <Container className="py-16">
      <EmptyState
        icon={<Lock className="size-8 text-muted" aria-hidden />}
        iconBadge
        as="h1"
        title="This one is for ODOS members"
        description="Sign in to read it. If you're signed in already, it's written for a different kind of account."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href={`/login?next=${encodeURIComponent(resourceHref(slug))}`}>Sign in</ButtonLink>
            <ButtonLink href="/resources" variant="outline">
              Back to Resources
            </ButtonLink>
          </div>
        }
      />
    </Container>
  );
}

function DetailSkeleton() {
  return (
    <Container className="max-w-6xl py-8" aria-busy>
      <div className="h-4 w-40 animate-pulse rounded bg-surface-muted" />
      <div className="mt-10 max-w-[68ch] space-y-4">
        <div className="h-4 w-24 animate-pulse rounded bg-surface-muted" />
        <div className="h-9 w-4/5 animate-pulse rounded bg-surface-muted" />
        <div className="h-5 w-full animate-pulse rounded bg-surface-muted" />
        <div className="h-5 w-2/3 animate-pulse rounded bg-surface-muted" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-surface-muted" />
      </div>
    </Container>
  );
}
