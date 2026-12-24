"use client";

import Link from "next/link";
import { toast } from "sonner";
import { BellRing, Bookmark, Search, Trash2 } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { useSession } from "@/hooks/use-auth";
import {
  useDeleteSavedSearch,
  usePriceAlerts,
  useSavedSearches,
  useTogglePriceAlert,
  useUpdateSavedSearch,
} from "@/hooks/use-shopper-alerts";
import { formatDate, formatMoney } from "@/libs/format";
import { describeFilters, savedSearchHref, savedSearchTitle } from "@/libs/saved-search";
import { cn } from "@/libs/cn";
import type { PriceAlert, SavedSearch } from "@/types/shopper-alerts";

/**
 * Saved searches and price alerts, on one account page.
 *
 * Both are things the shopper asked ODOS to watch, and both end in the same
 * notification bell, so they are managed together. Each row's controls are
 * full-width-tappable on phones and never hidden behind hover.
 */
export function SavedSearchesView() {
  const session = useSession();

  if (!session) {
    return (
      <Container className="py-10">
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Saved searches and alerts</h1>
        <EmptyState
          className="mt-8"
          icon={<Bookmark className="size-10 text-muted" aria-hidden />}
          title="Sign in to see your saved searches"
          description="Saved searches and price alerts belong to your account, so they reach you on any device."
          action={
            <ButtonLink href="/login?next=%2Faccount%2Fsaved-searches" variant="accent">
              Sign in
            </ButtonLink>
          }
        />
      </Container>
    );
  }

  return (
    <Container className="py-8 sm:py-10">
      <header>
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Saved searches and alerts</h1>
        <p className="mt-2 max-w-[70ch] text-[15px] leading-7 text-muted">
          We check once a day for new items matching a saved search, and tell you when a product you watch gets
          cheaper. Notices arrive in your notifications.
        </p>
      </header>
      <SavedSearchList />
      <PriceAlertList />
    </Container>
  );
}

function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="press group inline-flex min-h-11 items-center gap-2.5 rounded-lg px-1 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-60"
    >
      <span
        aria-hidden
        className={cn(
          "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors",
          checked ? "border-foreground bg-foreground" : "border-line bg-surface-muted",
        )}
      >
        <span
          className={cn(
            "absolute size-4.5 rounded-full bg-background shadow-sm transition-transform motion-reduce:transition-none",
            checked ? "translate-x-[1.125rem]" : "translate-x-0.5",
          )}
        />
      </span>
      <span>{checked ? "Alerts on" : "Alerts off"}</span>
    </button>
  );
}

function RowSkeleton() {
  return (
    <ul className="mt-5 divide-y divide-line rounded-xl border border-line" aria-busy="true">
      {[0, 1].map((i) => (
        <li key={i} className="flex items-center gap-3 p-4">
          <span className="size-12 shrink-0 animate-pulse rounded-lg bg-surface-muted" />
          <span className="h-4 w-1/2 animate-pulse rounded bg-surface-muted" />
        </li>
      ))}
    </ul>
  );
}

function SavedSearchList() {
  const saved = useSavedSearches();
  const update = useUpdateSavedSearch();
  const remove = useDeleteSavedSearch();
  const rows = saved.data ?? [];

  return (
    <section aria-labelledby="saved-searches-heading" className="mt-12">
      <h2 id="saved-searches-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
        Saved searches
      </h2>
      {saved.isError ? (
        <QueryError
          title="We couldn't load your saved searches"
          error={saved.error}
          onRetry={() => saved.refetch()}
        />
      ) : saved.isPending ? (
        <RowSkeleton />
      ) : rows.length === 0 ? (
        <div className="mt-5 rounded-xl border border-line p-5">
          <p className="text-[15px] font-medium">No saved searches yet</p>
          <p className="mt-1 text-sm text-muted">
            Search for something, then press Save this search on the results. We&apos;ll tell you when new items match.
          </p>
          <ButtonLink href="/products" variant="outline" className="mt-4">
            <Search className="size-4" aria-hidden />
            Search products
          </ButtonLink>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
          {rows.map((row) => (
            <SavedSearchRow
              key={row.id}
              search={row}
              busy={remove.isPending && remove.variables === row.id}
              onToggle={(next) =>
                update.mutate(
                  { id: row.id, alertsEnabled: next },
                  {
                    onError: (error) =>
                      toast.error(error instanceof Error ? error.message : "We couldn't change that alert."),
                  },
                )
              }
              onDelete={() =>
                remove.mutate(row.id, {
                  onSuccess: () => toast.success("Saved search deleted"),
                  onError: (error) =>
                    toast.error(error instanceof Error ? error.message : "We couldn't delete that search."),
                })
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function SavedSearchRow({
  search,
  busy,
  onToggle,
  onDelete,
}: {
  search: SavedSearch;
  busy: boolean;
  onToggle: (next: boolean) => void;
  onDelete: () => void;
}) {
  const title = savedSearchTitle(search);
  const filters = describeFilters(search.filters, formatMoney);
  return (
    <li id={`saved-search-${search.id}`} className="scroll-mt-24 p-4 target:bg-surface-muted sm:flex sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <Link
          href={savedSearchHref(search)}
          className="text-[15px] font-semibold break-words hover:underline hover:underline-offset-4"
        >
          {title}
        </Link>
        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted">
          <span>{search.scope === "services" ? "Services" : "Products"}</span>
          {filters.map((f) => (
            <span key={f}>{f}</span>
          ))}
          <span>Saved {formatDate(search.createdAt)}</span>
        </p>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 sm:mt-0 sm:justify-end">
        <Switch
          checked={search.alertsEnabled}
          onChange={onToggle}
          label={`Daily alerts for ${title}`}
        />
        <div className="flex items-center gap-2">
          <ButtonLink href={savedSearchHref(search)} variant="outline" size="sm" className="min-h-11 sm:min-h-9">
            Results
          </ButtonLink>
          <button
            type="button"
            onClick={onDelete}
            disabled={busy}
            aria-label={`Delete saved search ${title}`}
            className="press grid size-11 place-items-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50"
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </li>
  );
}

function PriceAlertList() {
  const alerts = usePriceAlerts();
  const toggle = useTogglePriceAlert();
  const rows = alerts.data ?? [];

  return (
    <section aria-labelledby="price-alerts-heading" className="mt-16">
      <h2 id="price-alerts-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
        Price alerts
      </h2>
      {alerts.isError ? (
        <QueryError
          title="We couldn't load your price alerts"
          error={alerts.error}
          onRetry={() => alerts.refetch()}
        />
      ) : alerts.isPending ? (
        <RowSkeleton />
      ) : rows.length === 0 ? (
        <div className="mt-5 rounded-xl border border-line p-5">
          <p className="text-[15px] font-medium">No price alerts yet</p>
          <p className="mt-1 text-sm text-muted">
            On a product page or in your saved items, press Tell me if the price drops.
          </p>
          <ButtonLink href="/wishlist" variant="outline" className="mt-4">
            <BellRing className="size-4" aria-hidden />
            Go to saved items
          </ButtonLink>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
          {rows.map((row) => (
            <PriceAlertRow
              key={row.productId}
              alert={row}
              busy={toggle.isPending && toggle.variables?.productId === row.productId}
              onRemove={() =>
                toggle.mutate(
                  { productId: row.productId, watch: false },
                  {
                    onSuccess: () => toast.success("Price alert turned off"),
                    onError: (error) =>
                      toast.error(error instanceof Error ? error.message : "We couldn't turn that alert off."),
                  },
                )
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function PriceAlertRow({ alert, busy, onRemove }: { alert: PriceAlert; busy: boolean; onRemove: () => void }) {
  const title = alert.product?.title ?? "Product";
  const now = alert.currentPrice;
  const dropped = now != null && now < alert.priceAtSubscription - 0.004;
  return (
    <li className="flex items-center gap-3 p-4">
      <Link href={`/products/${encodeURIComponent(alert.productId)}`} className="shrink-0" tabIndex={-1} aria-hidden>
        <Media src={alert.product?.imageUrl} name={title} sizes="56px" className="size-14 rounded-lg" />
      </Link>
      <div className="min-w-0 flex-1">
        <Link
          href={`/products/${encodeURIComponent(alert.productId)}`}
          className="line-clamp-2 text-[15px] font-semibold break-words hover:underline hover:underline-offset-4"
        >
          {title}
        </Link>
        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-muted tabular-nums">
          <span>Watching from {formatMoney(alert.priceAtSubscription)}</span>
          {now != null && (
            <span className={cn(dropped && "font-medium text-success")}>
              Now {formatMoney(now)}
            </span>
          )}
          {alert.product && !alert.product.available && <span>Not available right now</span>}
        </p>
      </div>
      <button
        type="button"
        onClick={onRemove}
        disabled={busy}
        aria-label={`Turn off price alert for ${title}`}
        className="press grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50"
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </li>
  );
}
