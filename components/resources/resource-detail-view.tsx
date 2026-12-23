"use client";

import Link from "next/link";
import { ArrowRight, ChevronRight, Eye, Lock, MapPin } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { useRecordResourceView, useResourceDetail, useResourceViewer } from "@/hooks/use-resources";
import { ApiError } from "@/services/http";
import { cn } from "@/libs/cn";
import { ownedImageOrNull } from "@/libs/image-host";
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
import type { ResourceDetail, ResourceSummary } from "@/types/resources";
import { CtaPanel, FeedbackPanel, SaveButton, ShareButton } from "./resource-actions";
import { KIND_ICON, ResourceArt } from "./resource-art";
import { ResourceBody } from "./resource-body";
import { ResourceCard, ResourceRow } from "./resource-card";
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
            description="It may have been moved or taken down. There's plenty more to explore."
            action={<ButtonLink href="/resources">Explore Resources</ButtonLink>}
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

function ResourceArticle({ resource }: { resource: ResourceDetail }) {
  const { viewer } = useResourceViewer();
  const here = resourceHref(resource.slug);
  const cta = resolveCta(resource.cta, viewer, here);
  const isVideo = resource.kind === "video";
  const isSpotlight = resource.kind === "spotlight";
  const nextUp = resource.related[0] ?? null;
  const more = resource.related.slice(1);

  return (
    <article className="pb-6">
      <Container className={cn("pt-6 sm:pt-8", isVideo ? "max-w-6xl" : "max-w-5xl")}>
        <Breadcrumb resource={resource} />

        {isVideo && (
          <div className="mt-5">
            <ResourcePlayer resource={resource} />
          </div>
        )}

        {isSpotlight && (
          <ResourceArt
            resource={resource}
            priority
            sizes="(min-width: 1024px) 1000px, 100vw"
            iconClassName="size-16"
            className="mt-5 aspect-[21/9] w-full rounded-3xl max-sm:aspect-[4/3]"
          />
        )}

        <header className={cn(isVideo ? "mt-6 max-w-3xl" : "mx-auto mt-6 max-w-2xl sm:mt-8")}>
          <Meta resource={resource} />
          <h1
            className={cn(
              "mt-3 font-bold tracking-tight text-balance",
              isSpotlight ? "text-3xl leading-[1.1] sm:text-5xl" : "text-[1.75rem] leading-tight sm:text-4xl",
            )}
          >
            {resource.title}
          </h1>
          {resource.summary && (
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted sm:text-lg sm:leading-8">{resource.summary}</p>
          )}
          <Chips resource={resource} />
          <div className="mt-5 flex flex-wrap gap-2">
            <SaveButton resource={resource} />
            <ShareButton resource={resource} />
          </div>
        </header>

        {/* A spotlight is about a place in ODOS, so where to find it comes first. */}
        {isSpotlight && cta && (
          <div className="mx-auto mt-8 max-w-2xl">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted">
              <MapPin className="size-4" aria-hidden />
              Where to find it
            </h2>
            <CtaPanel cta={cta} heading="Open it in ODOS" />
          </div>
        )}

        {!isVideo && !isSpotlight && ownedImageOrNull(resource.coverImageUrl) && (
          <ResourceArt
            resource={resource}
            sizes="(min-width: 768px) 720px, 100vw"
            className="mx-auto mt-8 aspect-[16/9] max-w-2xl rounded-2xl"
          />
        )}

        <div className={cn("mt-10 space-y-10", isVideo ? "max-w-3xl" : "mx-auto max-w-2xl")}>
          {resource.body.length > 0 && <ResourceBody blocks={resource.body} />}

          {!isSpotlight && cta && <CtaPanel cta={cta} />}

          <FeedbackPanel resource={resource} />

          {nextUp && <NextUp resource={nextUp} />}
        </div>
      </Container>

      {more.length > 0 && (
        <Container className="mt-16">
          <section aria-labelledby="related-heading">
            <h2 id="related-heading" className="mb-5 text-xl font-semibold sm:text-2xl">
              More like this
            </h2>
            <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
              {more.map((r) => (
                <li key={r.id}>
                  <ResourceCard resource={r} />
                </li>
              ))}
            </ul>
          </section>
        </Container>
      )}

      <Container className="mt-16">
        <SuggestionForm
          heading="Still have a question?"
          description="If this didn't cover it, tell us what you'd like explained and we'll consider it for a future guide."
        />
      </Container>
    </article>
  );
}

function Breadcrumb({ resource }: { resource: ResourceDetail }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted">
        <li>
          <Link href="/resources" className="hover:text-foreground">
            Resources
          </Link>
        </li>
        {resource.category && (
          <li className="inline-flex items-center gap-1">
            <ChevronRight className="size-3.5" aria-hidden />
            <Link href={searchHref({ category: resource.category.slug })} className="hover:text-foreground">
                {resource.category.title}
              </Link>
          </li>
        )}
      </ol>
    </nav>
  );
}

function Meta({ resource }: { resource: ResourceDetail }) {
  const Icon = KIND_ICON[resource.kind];
  const time = timeLabel(resource);
  const views = viewsLabel(resource.stats.views);
  // Updates are news, so their date matters; elsewhere it is noise unless it changed recently.
  const date = resource.kind === "update" || resource.kind === "story" ? publishedLabel(resource.publishedAt) : null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
      <Link
        href={searchHref({ kind: resource.kind })}
        className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1 font-medium text-foreground hover:bg-line/60"
      >
        <Icon className="size-4" aria-hidden />
        {KIND_COPY[resource.kind].label}
      </Link>
      {date && <time dateTime={resource.publishedAt ?? undefined}>{date}</time>}
      {time && <span>{time}</span>}
      {views && (
        <span className="inline-flex items-center gap-1">
          <Eye className="size-4" aria-hidden />
          {views}
        </span>
      )}
    </div>
  );
}

function Chips({ resource }: { resource: ResourceDetail }) {
  const audiences = audienceChips(resource.audiences);
  if (!audiences.length && !resource.tags.length) return null;
  return (
    <ul className="mt-4 flex flex-wrap gap-2" aria-label="Topics">
      {audiences.map((a) => (
        <li key={a} className="rounded-full border border-line px-3 py-1 text-xs font-medium">
          For {a.toLowerCase()}
        </li>
      ))}
      {resource.tags.slice(0, 6).map((t) => (
        <li key={t}>
          <Link
            href={searchHref({ tag: t })}
            className="inline-flex rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-foreground hover:text-foreground"
          >
            #{t}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function NextUp({ resource }: { resource: ResourceSummary }) {
  return (
    <section aria-labelledby="next-up-heading">
      <h2 id="next-up-heading" className="mb-2 flex items-center gap-2 text-sm font-medium text-muted">
        Next up
        <ArrowRight className="size-4" aria-hidden />
      </h2>
      <ResourceRow resource={resource} className="rounded-2xl" />
    </section>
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
              Explore Resources
            </ButtonLink>
          </div>
        }
      />
    </Container>
  );
}

function DetailSkeleton() {
  return (
    <Container className="max-w-5xl py-8" aria-busy>
      <div className="h-4 w-32 animate-pulse rounded bg-surface-muted" />
      <div className="mx-auto mt-8 max-w-2xl space-y-4">
        <div className="h-6 w-24 animate-pulse rounded-full bg-surface-muted" />
        <div className="h-10 w-4/5 animate-pulse rounded bg-surface-muted" />
        <div className="h-5 w-full animate-pulse rounded bg-surface-muted" />
        <div className="h-5 w-2/3 animate-pulse rounded bg-surface-muted" />
      </div>
    </Container>
  );
}
