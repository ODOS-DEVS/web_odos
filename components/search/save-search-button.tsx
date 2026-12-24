"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { BookmarkCheck, BookmarkPlus } from "lucide-react";
import { useSession } from "@/hooks/use-auth";
import { useCreateSavedSearch, useSavedSearches } from "@/hooks/use-shopper-alerts";
import { filtersFromParams, findSavedSearch, isSavable, normaliseQuery } from "@/libs/saved-search";
import { cn } from "@/libs/cn";
import type { SavedSearchScope } from "@/types/shopper-alerts";

type Props = {
  /** Defaults to `?q=` on the current URL. */
  query?: string;
  /** Defaults to the saved-search filters on the current URL (see `SAVED_SEARCH_FILTER_KEYS`). */
  filters?: Record<string, string>;
  scope?: SavedSearchScope;
  className?: string;
};

/**
 * "Save this search" for a results or listing page.
 *
 * Reads the query and filters off the URL unless given them, so mounting it
 * needs no props. Saving turns on the daily "new results" notification; the
 * account's Saved searches page switches it off. Already saved shows as a link
 * to that page rather than a second save — the API would return the same row
 * anyway.
 */
export function SaveSearchButton({ query, filters, scope = "products", className }: Props) {
  const session = useSession();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const saved = useSavedSearches();
  const create = useCreateSavedSearch();

  const q = normaliseQuery(query ?? params.get("q"));
  const activeFilters = filters ?? filtersFromParams(params, scope);
  if (!isSavable(q, activeFilters)) return null;

  const existing = findSavedSearch(saved.data, scope, q, activeFilters);
  const base = cn(
    "press inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-60",
    className,
  );

  if (!session) {
    const here = `${pathname}${params.toString() ? `?${params.toString()}` : ""}`;
    return (
      <Link href={`/login?next=${encodeURIComponent(here)}`} className={cn(base, "border-line bg-surface hover:border-foreground/40")}>
        <BookmarkPlus className="size-4 shrink-0" aria-hidden />
        Save this search
      </Link>
    );
  }

  if (existing) {
    return (
      <Link
        href="/account/saved-searches"
        className={cn(base, "border-foreground bg-surface-muted")}
        aria-label="Search saved. Manage saved searches"
      >
        <BookmarkCheck className="size-4 shrink-0" aria-hidden />
        Saved
      </Link>
    );
  }

  return (
    <button
      type="button"
      disabled={create.isPending || saved.isPending}
      className={cn(base, "border-line bg-surface hover:border-foreground/40")}
      onClick={() =>
        create.mutate(
          { query: q, scope, filters: activeFilters, alertsEnabled: true },
          {
            onSuccess: () =>
              toast.success("Search saved", {
                description: "We'll tell you once a day when something new matches.",
                action: { label: "Manage", onClick: () => router.push("/account/saved-searches") },
              }),
            onError: (error) =>
              toast.error(error instanceof Error ? error.message : "We couldn't save that search. Try again."),
          },
        )
      }
    >
      <BookmarkPlus className="size-4 shrink-0" aria-hidden />
      Save this search
    </button>
  );
}
