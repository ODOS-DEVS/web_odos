"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Boxes, History, Search } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { QueryError } from "@/components/ui/query-error";
import { TogglePill } from "@/components/ui/toggle-pill";
import { useVendorProducts, useSetVendorProductStock } from "@/hooks/use-vendor";
import { useVendorMovements, useVendorPerformance } from "@/hooks/use-vendor-ops";
import { LOW_STOCK_THRESHOLD } from "@/hooks/use-vendor-portal";
import { useVendorReveal } from "@/hooks/use-vendor-reveal";
import { formatDate, formatMoney } from "@/libs/format";
import { VENDOR_PRODUCT_STATUS_LABELS } from "@/libs/vendor-orders";
import type { VendorProduct } from "@/types/vendor";
import { MetaList, CountCell, CountStrip, SearchInput } from "@/components/vendor/vendor-ui";

const STEP = 15;
const PERFORMANCE_WINDOW_DAYS = 30;

type StockFilter = "all" | "low" | "out";

function StatTile({ label, value, tone }: { label: string; value: string; tone?: "warning" | "danger" }) {
  return <CountCell label={label} value={value} tone={tone} />;
}

function StockRow({
  product,
  soldInWindow,
  onSet,
  saving,
}: {
  product: VendorProduct;
  soldInWindow: number;
  onSet: (stock: number) => void;
  saving: boolean;
}) {
  // Typing is local until committed — blur or Enter — so one row's edit never
  // fights the server refresh of the whole list.
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(product.stock);

  const commit = () => {
    if (draft === null) return;
    const next = Number.parseInt(draft, 10);
    setDraft(null);
    if (!Number.isFinite(next) || next < 0 || next === product.stock) return;
    onSet(next);
  };

  const out = product.stock <= 0;
  const low = !out && product.stock <= LOW_STOCK_THRESHOLD;

  return (
    <li className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3 sm:p-4">
      <Media src={product.imageUrl} name={product.name} sizes="48px" className="size-12 shrink-0 self-start rounded-lg sm:self-center" />

      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-medium break-words sm:line-clamp-1">{product.name}</p>
        <MetaList
          className="mt-0.5 text-xs text-muted tabular-nums"
          items={[
            formatMoney(product.price),
            soldInWindow > 0 && `${soldInWindow} sold in ${PERFORMANCE_WINDOW_DAYS} days`,
            product.status !== "active" && VENDOR_PRODUCT_STATUS_LABELS[product.status],
          ]}
        />
        {(out || low) && (
          <p className={`mt-1 flex items-start gap-1 text-xs font-medium ${out ? "text-danger" : "text-warning"}`}>
            <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
            {out ? "Out of stock — hidden from shoppers until restocked" : `Low stock — ${product.stock} left`}
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-center gap-1">
        <label className="sr-only" htmlFor={`stock-${product.id}`}>
          Stock for {product.name}
        </label>
        <span className="text-[11px] text-muted sm:hidden" aria-hidden>
          Stock
        </span>
        <input
          id={`stock-${product.id}`}
          type="number"
          min={0}
          inputMode="numeric"
          pattern="[0-9]*"
          value={shown}
          disabled={saving}
          aria-busy={saving || undefined}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            if (e.key === "Escape") setDraft(null);
          }}
          className="h-11 w-20 rounded-lg border border-line bg-surface px-2 text-center text-base tabular-nums focus:border-foreground focus:outline-none disabled:opacity-50 sm:h-10 sm:text-sm"
        />
        <span className="sr-only" aria-live="polite">
          {saving ? `Saving stock for ${product.name}` : ""}
        </span>
      </div>
    </li>
  );
}

function MovementsFeed() {
  const movements = useVendorMovements();
  if (movements.isPending) return <div className="h-40 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />;
  if (movements.isError) return <QueryError error={movements.error} onRetry={() => movements.refetch()} />;
  if (!movements.data?.length) {
    return <p className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">No stock movements yet. Sales and your own edits will show up here.</p>;
  }
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
      {movements.data.map((m) => (
        <li key={m.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm sm:items-center">
          <div className="min-w-0">
            <p className="line-clamp-2 font-medium break-words sm:line-clamp-1">{m.productTitle}</p>
            <MetaList
              className="mt-0.5 text-xs text-muted"
              items={[
                <span key="reason" className="capitalize">{m.reason.replace(/_/g, " ")}</span>,
                <time key="at" dateTime={m.createdAt}>{formatDate(m.createdAt)}</time>,
                m.note,
              ]}
            />
          </div>
          <p className={`flex shrink-0 flex-col items-end font-semibold tabular-nums sm:flex-row sm:items-baseline sm:gap-2 ${m.delta < 0 ? "text-danger" : "text-success"}`}>
            {m.delta > 0 ? `+${m.delta}` : m.delta}
            <span className="text-xs font-normal text-muted sm:text-sm">now {m.stockAfter}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

export function VendorStockTab() {
  const products = useVendorProducts();
  const performance = useVendorPerformance(PERFORMANCE_WINDOW_DAYS);
  const setStock = useSetVendorProductStock();

  const [filter, setFilter] = useState<StockFilter>("all");
  const [query, setQuery] = useState("");
  const [showFeed, setShowFeed] = useState(false);
  // Only the row being saved shows as busy, not every row at once.
  const [savingId, setSavingId] = useState<string | null>(null);

  const rows = useMemo(() => {
    const all = products.data ?? [];
    const q = query.trim().toLowerCase();
    return all.filter((p) => {
      if (filter === "low" && (p.stock <= 0 || p.stock > LOW_STOCK_THRESHOLD)) return false;
      if (filter === "out" && p.stock > 0) return false;
      return !q || p.name.toLowerCase().includes(q);
    });
  }, [products.data, filter, query]);
  // A screenful at a time as the seller scrolls; back to the top on a new filter.
  const reveal = useVendorReveal(rows.length, STEP, `${filter}|${query}`);

  if (products.isPending) return <div className="h-96 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />;
  if (products.isError) return <QueryError error={products.error} onRetry={() => products.refetch()} />;

  const all = products.data ?? [];
  const lowCount = all.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD).length;
  const outCount = all.filter((p) => p.stock <= 0).length;
  const unitCount = all.reduce((sum, p) => sum + Math.max(0, p.stock), 0);
  const stockValue = all.reduce((sum, p) => sum + Math.max(0, p.stock) * p.price, 0);

  const pageRows = rows.slice(0, reveal.count);

  const handleSet = (product: VendorProduct, stock: number) => {
    setSavingId(product.id);
    setStock.mutate(
      { productId: product.id, stock },
      {
        onSuccess: () => toast.success(`${product.name}: stock set to ${stock}`),
        onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn’t update that stock level."),
        onSettled: () => setSavingId(null),
      },
    );
  };

  return (
    <div className="space-y-5">
      <CountStrip className="sm:grid-cols-4 xl:grid-cols-4">
        <StatTile label="Products" value={String(all.length)} />
        <StatTile label="Units on hand" value={unitCount.toLocaleString()} />
        <StatTile label="Stock value" value={formatMoney(stockValue)} />
        <StatTile
          label="Needs attention"
          value={`${lowCount} low, ${outCount} out`}
          tone={outCount > 0 ? "danger" : lowCount > 0 ? "warning" : undefined}
        />
      </CountStrip>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        {/* Phones: the filters scroll sideways in their own row. */}
        <div role="group" aria-label="Filter by stock level" className="no-scrollbar -mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 sm:mx-0 sm:w-auto sm:overflow-visible sm:px-0">
          <TogglePill className="shrink-0 whitespace-nowrap" selected={filter === "all"} onClick={() => setFilter("all")}>
            All
          </TogglePill>
          <TogglePill className="shrink-0 whitespace-nowrap" selected={filter === "low"} onClick={() => setFilter("low")}>
            Low stock{lowCount > 0 && ` (${lowCount})`}
          </TogglePill>
          <TogglePill className="shrink-0 whitespace-nowrap" selected={filter === "out"} onClick={() => setFilter("out")}>
            Out of stock{outCount > 0 && ` (${outCount})`}
          </TogglePill>
        </div>

        <button
          type="button"
          aria-expanded={showFeed}
          onClick={() => setShowFeed((v) => !v)}
          className="press flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:ml-auto sm:min-h-0"
        >
          <History className="size-4" aria-hidden />
          {showFeed ? "Hide movements" : "Stock movements"}
        </button>
      </div>

      {showFeed && <MovementsFeed />}

      <div className="flex">
        <SearchInput
          value={query}
          onChange={setQuery}
          label="Search products"
          placeholder="Search products"
          icon={<Search className="size-4" aria-hidden />}
        />
      </div>

      {pageRows.length > 0 ? (
        <>
          <ul className="space-y-3">
            {pageRows.map((product) => (
              <StockRow
                key={product.id}
                product={product}
                soldInWindow={performance.data?.get(product.id)?.unitsSold ?? 0}
                saving={savingId === product.id}
                onSet={(stock) => handleSet(product, stock)}
              />
            ))}
          </ul>
          <InfiniteSentinel {...reveal.sentinel} endLabel={rows.length > STEP ? `All ${rows.length} products shown.` : undefined} />
        </>
      ) : (
        <EmptyState
          icon={<Boxes className="size-10 text-muted" aria-hidden />}
          title={all.length === 0 ? "No products yet" : "Nothing matches"}
          description={all.length === 0 ? "Add your first product and its stock will be tracked here." : "Try a different search or filter."}
        />
      )}
    </div>
  );
}
