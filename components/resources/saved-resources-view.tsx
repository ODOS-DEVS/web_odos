"use client";

import { useState } from "react";
import Link from "next/link";
import { Bookmark, History } from "lucide-react";
import { RequireLogin } from "@/components/auth/require-login";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { useRecentResources, useSavedResources } from "@/hooks/use-resources";
import { cn } from "@/libs/cn";
import type { ResourceSummary } from "@/types/resources";
import { ResourceCard, ResourceCardSkeleton } from "./resource-card";

type Tab = "saved" | "history";

/** Saved resources and what you opened recently, for the signed-in reader. */
export function SavedResourcesView() {
  return (
    <Container className="py-8 sm:py-10">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/resources" className="hover:text-foreground">
          Resources
        </Link>
      </nav>
      <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-4xl">Your resources</h1>
      <div className="mt-6">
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
      <div role="tablist" aria-label="Your resources" className="flex gap-2">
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
              "press inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold",
              tab === key ? "border-foreground bg-foreground text-background" : "border-line hover:border-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-8">
        {tab === "saved" ? (
          saved.isPending ? (
            <Skeletons />
          ) : saved.isError ? (
            <QueryError error={saved.error} onRetry={() => saved.refetch()} />
          ) : (
            <Grid
              items={saved.data}
              empty="Nothing saved yet"
              hint="Tap Save on any video or guide to keep it here for later."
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
        action={<ButtonLink href="/resources">Explore Resources</ButtonLink>}
      />
    );
  }
  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
      {items.map((r) => (
        <li key={r.slug}>
          <ResourceCard resource={r} />
        </li>
      ))}
    </ul>
  );
}

function Skeletons() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <ResourceCardSkeleton key={i} />
      ))}
    </div>
  );
}
