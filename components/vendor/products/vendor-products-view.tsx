"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Eye, EyeOff, Hourglass, Package, PackageX, Pencil, Plus, Search, TriangleAlert, TrendingUp } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { InfiniteSentinel } from "@/components/ui/infinite-sentinel";
import { Price } from "@/components/ui/price";
import { QueryError } from "@/components/ui/query-error";
import { PageHeader, SearchInput, Select, SkeletonRows, TableScroll, CountCell, CountStrip } from "@/components/vendor/vendor-ui";
import { cn } from "@/libs/cn";
import { formatDate, formatMoney, formatMoneyCompact } from "@/libs/format";
import { useVendorPerformance } from "@/hooks/use-vendor-ops";
import { useVendorReveal } from "@/hooks/use-vendor-reveal";
import { isLowStock, isOutOfStock } from "@/hooks/use-vendor-portal";
import { VENDOR_PRODUCT_STATUS_LABELS } from "@/libs/vendor-orders";
import { useBulkUpdateVendorProducts, useVendorProducts } from "@/hooks/use-vendor";
import type { VendorProduct, VendorProductSelfServiceStatus, VendorProductStatus } from "@/types/vendor";

const STEP = 20;
/** The window the per-product sales figures cover. */
const SALES_DAYS = 30;

type StatusFilter = "all" | "active" | "hidden" | "pending" | "low_stock" | "out_of_stock";
type SortKey = "recent" | "name" | "price_desc" | "stock_asc" | "best_selling" | "not_selling";

/** Only `active` reaches shoppers, so everything else reads as "not on sale". */
const STATUS_TONE: Record<VendorProductStatus, BadgeTone> = {
  active: "success",
  hidden: "neutral",
  pending: "warning",
  out_of_stock: "danger",
  suspended: "danger",
  draft: "neutral",
};

const SORTS: { value: string; label: string }[] = [
  { value: "recent", label: "Recently updated" },
  { value: "name", label: "Name A–Z" },
  { value: "price_desc", label: "Highest price" },
  { value: "stock_asc", label: "Lowest stock" },
  { value: "best_selling", label: `Best selling (${SALES_DAYS} days)` },
  { value: "not_selling", label: `No sales in ${SALES_DAYS} days` },
];

/** One clickable figure above the list; it doubles as the status filter. */
function FilterTile(props: Omit<React.ComponentProps<typeof CountCell>, "pressed"> & { active: boolean }) {
  return <CountCell {...props} pressed={props.onClick ? props.active : undefined} />;
}

function stockBadge(product: VendorProduct): { tone: BadgeTone; label: string } {
  if (isOutOfStock(product.stock)) return { tone: "danger", label: "Out of stock" };
  if (isLowStock(product.stock)) return { tone: "warning", label: `${product.stock} left` };
  return { tone: "neutral", label: `${product.stock} in stock` };
}

export function VendorProductsView() {
  const productsQuery = useVendorProducts();
  const bulk = useBulkUpdateVendorProducts();
  const performance = useVendorPerformance(SALES_DAYS);

  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortKey>("recent");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const all = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);
  const sales = performance.data;

  const counts = useMemo(
    () => ({
      all: all.length,
      active: all.filter((p) => p.status === "active").length,
      hidden: all.filter((p) => p.status === "hidden").length,
      pending: all.filter((p) => p.status === "pending").length,
      low: all.filter((p) => isLowStock(p.stock)).length,
      out: all.filter((p) => isOutOfStock(p.stock)).length,
      // What the shelf is worth at today's prices — stock on hand times price.
      stockValue: all.reduce((sum, p) => sum + Math.max(0, p.stock) * p.price, 0),
    }),
    [all],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = all.filter((p) => {
      if (status === "active" && p.status !== "active") return false;
      if (status === "hidden" && p.status !== "hidden") return false;
      if (status === "pending" && p.status !== "pending") return false;
      if (status === "low_stock" && !isLowStock(p.stock)) return false;
      if (status === "out_of_stock" && !isOutOfStock(p.stock)) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) return false;
      return true;
    });

    const sorted = [...filtered];
    if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "price_desc") sorted.sort((a, b) => b.price - a.price);
    else if (sort === "stock_asc") sorted.sort((a, b) => a.stock - b.stock);
    else if (sort === "best_selling")
      sorted.sort((a, b) => (sales?.get(b.id)?.grossSales ?? 0) - (sales?.get(a.id)?.grossSales ?? 0));
    // Until the sales figures arrive there is no telling what has not sold.
    if (sort === "not_selling") return sales ? sorted.filter((p) => !sales.get(p.id)) : sorted;
    return sorted;
  }, [all, status, sort, query, sales]);

  // A screenful at a time as the seller scrolls; back to the top on any new filter.
  const reveal = useVendorReveal(rows.length, STEP, `${status}|${sort}|${query}`);
  const pageRows = rows.slice(0, reveal.count);

  const allOnPageSelected = pageRows.length > 0 && pageRows.every((p) => selected.has(p.id));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const runBulk = (changes: { status?: VendorProductSelfServiceStatus; stock?: number }, message: string) => {
    let ids = [...selected];
    if (!ids.length) return;
    // A product under review can't be published or hidden by its vendor — the
    // API refuses the whole batch with 400 (BIZ-014). Leave those out and say
    // so, rather than failing everything over one of them.
    if (changes.status) {
      const underReview = new Set(all.filter((p) => p.status === "pending").map((p) => p.id));
      const skipped = ids.filter((id) => underReview.has(id)).length;
      ids = ids.filter((id) => !underReview.has(id));
      if (skipped) {
        toast.info(
          `${skipped} product${skipped === 1 ? " is" : "s are"} still under review and ${skipped === 1 ? "was" : "were"} left out. ${skipped === 1 ? "It goes" : "They go"} live once ODOS approves ${skipped === 1 ? "it" : "them"}.`,
        );
      }
      if (!ids.length) return;
    }
    bulk.mutate(
      { productIds: ids, ...changes },
      {
        onSuccess: () => {
          toast.success(message.replace("{n}", String(ids.length)));
          setSelected(new Set());
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't update those products."),
      },
    );
  };

  if (productsQuery.isError) {
    return <QueryError title="We couldn't load your products" error={productsQuery.error} onRetry={() => productsQuery.refetch()} />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        description={
          productsQuery.isPending
            ? "Loading your catalogue…"
            : `${all.length} product${all.length === 1 ? "" : "s"} in your catalogue${counts.stockValue > 0 ? `, with ${formatMoneyCompact(counts.stockValue)} of stock on hand` : ""}.`
        }
        actions={
          <ButtonLink href="/seller/products/new">
            <Plus className="size-4" aria-hidden />
            Add product
          </ButtonLink>
        }
      />

      {!productsQuery.isPending && all.length > 0 && (
        <CountStrip>
          <FilterTile icon={<Package className="size-4" aria-hidden />} label="All products" value={counts.all} active={status === "all"} onClick={() => setStatus("all")} />
          <FilterTile icon={<Eye className="size-4" aria-hidden />} label="Live" value={counts.active} tone="success" active={status === "active"} onClick={() => setStatus("active")} />
          <FilterTile
            icon={<Hourglass className="size-4" aria-hidden />}
            label="Under review"
            value={counts.pending}
            tone={counts.pending > 0 ? "warning" : undefined}
            active={status === "pending"}
            onClick={() => setStatus("pending")}
          />
          <FilterTile icon={<EyeOff className="size-4" aria-hidden />} label="Hidden" value={counts.hidden} active={status === "hidden"} onClick={() => setStatus("hidden")} />
          <FilterTile
            icon={<TriangleAlert className="size-4" aria-hidden />}
            label="Running low"
            value={counts.low}
            tone={counts.low > 0 ? "warning" : undefined}
            active={status === "low_stock"}
            onClick={() => setStatus("low_stock")}
          />
          <FilterTile
            icon={<PackageX className="size-4" aria-hidden />}
            label="Out of stock"
            value={counts.out}
            tone={counts.out > 0 ? "danger" : undefined}
            active={status === "out_of_stock"}
            onClick={() => setStatus("out_of_stock")}
          />
        </CountStrip>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {/* Its own full-width row on a phone, so it never collapses beside the filters (UX-035). */}
        <div className="w-full sm:w-auto sm:min-w-[16rem] sm:flex-1">
        <SearchInput
          value={query}
          onChange={setQuery}
          label="Search products"
          placeholder="Search by name or category"
          icon={<Search className="size-4" aria-hidden />}
        />
        </div>
        <Select label="Sort products" value={sort} onChange={(v) => setSort(v as SortKey)} options={SORTS} />
      </div>

      {/* On a phone the bulk bar is pinned to the bottom of the screen so the
          actions stay in reach while the seller keeps ticking products; a
          spacer after the list keeps it from covering the last rows. */}
      {selected.size > 0 && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line bg-background/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgb(0_0_0/0.06)] backdrop-blur sm:static sm:mx-0 sm:rounded-lg sm:border sm:bg-surface-muted sm:py-3 sm:shadow-none sm:backdrop-blur-none"
        >
          <p className="text-sm font-medium" aria-live="polite">{selected.size} selected</p>
          <div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
            <Button type="button" size="sm" variant="outline" className="h-11 flex-1 sm:h-9 sm:flex-none" disabled={bulk.isPending} onClick={() => runBulk({ status: "active" }, "{n} products published")}>
              Republish
            </Button>
            <Button type="button" size="sm" variant="outline" className="h-11 flex-1 sm:h-9 sm:flex-none" disabled={bulk.isPending} onClick={() => runBulk({ status: "hidden" }, "{n} products hidden")}>
              Unpublish
            </Button>
            <Button type="button" size="sm" variant="ghost" className="h-11 sm:h-9" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {productsQuery.isPending ? (
        <SkeletonRows count={6} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Package className="size-10 text-muted" aria-hidden />}
          title={all.length === 0 ? "No products yet" : sort === "not_selling" ? "Everything here has sold recently" : "No products match"}
          description={
            all.length === 0
              ? "Add your first product. ODOS checks it before it appears on the storefront."
              : "Try a different search or filter."
          }
          action={all.length === 0 ? <ButtonLink href="/seller/products/new">Add your first product</ButtonLink> : undefined}
        />
      ) : (
        <div className="rounded-xl border border-line bg-surface p-4 md:p-5">
          {/* UX-014: "Under review" on its own didn't say the product is hidden. */}
          {all.some((p) => p.status === "pending") && (
            <p className="mb-4 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-sm">
              Products marked <span className="font-medium">Under review</span> are being checked by ODOS.
              Shoppers can&apos;t see them or open their links until they&apos;re approved. The badge changes to
              Live once they are.
            </p>
          )}
          {/* On a phone each product is a card with everything a seller checks
              (price, stock, visibility) and Edit in view — the table needed
              sideways scrolling to reach any of them (UX-035). */}
          <label className="-mx-1 flex min-h-11 items-center gap-2 border-b border-line pb-2 text-sm text-muted md:hidden">
            <span className="grid size-11 shrink-0 place-items-center">
              <input
                type="checkbox"
                checked={allOnPageSelected}
                onChange={() =>
                  setSelected((prev) => {
                    const next = new Set(prev);
                    if (allOnPageSelected) pageRows.forEach((p) => next.delete(p.id));
                    else pageRows.forEach((p) => next.add(p.id));
                    return next;
                  })
                }
                className="size-5 accent-[var(--accent)]"
              />
            </span>
            Select all shown
          </label>
          <ul className="divide-y divide-line md:hidden">
            {pageRows.map((product) => {
              const stock = stockBadge(product);
              return (
                <li key={product.id} className="flex gap-2 py-3">
                  <label className="-ml-1 grid size-11 shrink-0 cursor-pointer place-items-center self-start">
                    <input
                      type="checkbox"
                      aria-label={`Select ${product.name}`}
                      checked={selected.has(product.id)}
                      onChange={() => toggle(product.id)}
                      className="size-5 accent-[var(--accent)]"
                    />
                  </label>
                  <Media src={product.imageUrl} name={product.name} sizes="56px" className="size-14 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/seller/products/${product.id}`} className="line-clamp-2 text-[15px] font-medium break-words hover:text-accent">
                      {product.name}
                    </Link>
                    <Price value={product.price} compareAt={product.compareAtPrice ?? undefined} className="mt-0.5 text-sm" />
                    {sales && <SalesNote sold={sales.get(product.id)} className="mt-0.5" />}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone={STATUS_TONE[product.status]}>{VENDOR_PRODUCT_STATUS_LABELS[product.status]}</Badge>
                      <Badge tone={stock.tone}>{stock.label}</Badge>
                    </div>
                  </div>
                  <ButtonLink href={`/seller/products/${product.id}`} variant="ghost" size="icon" className="size-11 shrink-0 self-start" aria-label={`Edit ${product.name}`}>
                    <Pencil className="size-4" aria-hidden />
                  </ButtonLink>
                </li>
              );
            })}
          </ul>
          <div className="hidden md:block">
          <TableScroll>
            <table className="w-full text-sm">
              <caption className="sr-only">Your products, with price, stock and visibility</caption>
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th scope="col" className="w-10 pb-3">
                    <input
                      type="checkbox"
                      aria-label="Select all shown"
                      checked={allOnPageSelected}
                      onChange={() =>
                        setSelected((prev) => {
                          const next = new Set(prev);
                          if (allOnPageSelected) pageRows.forEach((p) => next.delete(p.id));
                          else pageRows.forEach((p) => next.add(p.id));
                          return next;
                        })
                      }
                      className="size-4 accent-[var(--accent)]"
                    />
                  </th>
                  <th scope="col" className="pb-3 font-medium">Product</th>
                  <th scope="col" className="pb-3 font-medium">Price</th>
                  <th scope="col" className="pb-3 font-medium">Stock</th>
                  <th scope="col" className="pb-3 font-medium">Sales ({SALES_DAYS} days)</th>
                  <th scope="col" className="pb-3 font-medium">Visibility</th>
                  <th scope="col" className="pb-3 font-medium">Updated</th>
                  <th scope="col" className="pb-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pageRows.map((product) => {
                  const stock = stockBadge(product);
                  return (
                    <tr key={product.id} className="align-middle">
                      <td className="py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${product.name}`}
                          checked={selected.has(product.id)}
                          onChange={() => toggle(product.id)}
                          className="size-4 accent-[var(--accent)]"
                        />
                      </td>
                      <td className="py-3 pr-4">
                        <Link href={`/seller/products/${product.id}`} className="press flex items-center gap-3 group">
                          <Media src={product.imageUrl} name={product.name} sizes="40px" className="size-10 shrink-0 rounded-lg" />
                          <span className="min-w-0">
                            <span className="block max-w-[18rem] truncate font-medium group-hover:text-accent">{product.name}</span>
                            <span className="block text-xs text-muted">{product.category}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="py-3 pr-4">
                        <Price value={product.price} compareAt={product.compareAtPrice ?? undefined} />
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone={stock.tone}>{stock.label}</Badge>
                      </td>
                      <td className="py-3 pr-4">
                        {sales ? <SalesNote sold={sales.get(product.id)} /> : <span className="text-xs text-muted">…</span>}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          title={
                            product.status === "pending"
                              ? "ODOS is checking this product. Shoppers can't see it or open its link until it's approved."
                              : undefined
                          }
                        >
                          <Badge tone={STATUS_TONE[product.status]}>{VENDOR_PRODUCT_STATUS_LABELS[product.status]}</Badge>
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs whitespace-nowrap text-muted">{formatDate(product.updatedAt)}</td>
                      <td className="py-3 text-right">
                        <ButtonLink href={`/seller/products/${product.id}`} variant="ghost" size="sm" aria-label={`Edit ${product.name}`}>
                          <Pencil className="size-3.5" aria-hidden />
                          Edit
                        </ButtonLink>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableScroll>
          </div>
          <InfiniteSentinel
            {...reveal.sentinel}
            endLabel={rows.length > STEP ? `All ${rows.length} products shown.` : undefined}
          />
        </div>
      )}
      {selected.size > 0 && <div aria-hidden className="h-32 sm:hidden" />}
    </div>
  );
}

/** "12 sold, GH₵ 840" for the window, or a quiet dash when nothing sold. */
function SalesNote({
  sold,
  className,
}: {
  sold: { unitsSold: number; grossSales: number } | undefined;
  className?: string;
}) {
  if (!sold || sold.unitsSold === 0) return <span className={cn("block text-xs text-muted", className)}>No sales yet</span>;
  return (
    <span className={cn("flex items-center gap-2 text-xs", className)}>
      <span className="inline-flex items-center gap-1 font-medium tabular-nums">
        <TrendingUp className="size-3.5 text-success" aria-hidden />
        {sold.unitsSold} sold
      </span>
      <span className="text-muted tabular-nums">{formatMoney(sold.grossSales)}</span>
    </span>
  );
}
