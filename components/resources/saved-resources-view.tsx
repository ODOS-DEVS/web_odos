"use client";

import { useState } from "react";
import Link from "next/link";
import { Bookmark, ChevronRight, History } from "lucide-react";
import { RequireLogin } from "@/components/auth/require-login";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { useRecentResources, useSavedResources } from "@/hooks/use-resources";
import { cn } from "@/libs/cn";
import type { ResourceSummary } from "@/types/resources";
import { ResourceListRow, ResourceListSkeleton } from "./resource-card";

type Tab = "saved" | "history";

/** Saved resources and what you opened recently, for the signed-in reader. */
export function SavedResourcesView() {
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
            <span aria-current="page">Saved</span>
          </li>
        </ol>
      </nav>
      <h1 className="mt-3 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Your resources</h1>
      <div className="mt-8 max-w-3xl">
        <RequireLogin next="/resources/saved" message="Sign in to see the videos and guides you've saved.">
          <Tabs />
        </RequireLogin>
      </div>
    </Container>
  );
}

function Tabs() {
  const [tab, setTab] = useState<Tab>("saved");
  const saved = useSavedResources();
  const recent = useRecentResources();

  return (
    <>
      <div role="tablist" aria-label="Your resources" className="flex gap-6 border-b border-line">
        {(
          [
            ["saved", "Saved", Bookmark],
            ["history", "Recently viewed", History],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`tab-${key}`}
            aria-selected={tab === key}
            aria-controls={`panel-${key}`}
            onClick={() => setTab(key)}
            className={cn(
              "-mb-px inline-flex items-center gap-2 border-b-2 pt-1 pb-3 text-sm font-medium transition-colors pointer-coarse:min-h-11",
              "outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-accent",
              tab === key ? "border-foreground text-foreground" : "border-transparent text-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-2">
        {tab === "saved" ? (
          saved.isPending ? (
            <Skeletons />
          ) : saved.isError ? (
            <QueryError error={saved.error} onRetry={() => saved.refetch()} />
          ) : (
            <Grid
              items={saved.data}
              empty="Nothing saved yet"
              hint="Press Save on any guide or video to keep it here."
            />
          )
        ) : recent.isLoading ? (
          <Skeletons />
        ) : (
          <Grid items={recent.items} empty="Nothing viewed yet" hint="Videos and guides you open will show up here." />
        )}
      </div>
    </>
  );
}

function Grid({ items, empty, hint }: { items: ResourceSummary[]; empty: string; hint: string }) {
  if (!items.length) {
    return (
      <EmptyState
        icon={<Bookmark className="size-6 text-muted" aria-hidden />}
        iconBadge
        title={empty}
        description={hint}
        action={<ButtonLink href="/resources">Browse Resources</ButtonLink>}
      />
    );
  }
  return (
    <ul className="divide-y divide-line">
      {items.map((r) => (
        <li key={r.slug}>
          <ResourceListRow resource={r} />
        </li>
      ))}
    </ul>
  );
}

function Skeletons() {
  return (
    <ResourceListSkeleton rows={5} />
  );
}
