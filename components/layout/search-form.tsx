"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Clock, LayoutGrid, PlayCircle, Search, SpellCheck, Store as StoreIcon, Wrench, X } from "lucide-react";
import { Media } from "@/components/ui/media";
import { Price } from "@/components/ui/price";
import { useCategories, useProductSearch, useStores } from "@/hooks/use-catalog";
import { useServiceSearch } from "@/hooks/use-services";
import { useRecentSearches } from "@/hooks/use-recent-searches";
import { useSiteSuggestions } from "@/hooks/use-shopper-alerts";
import { resourceHref, timeLabel } from "@/libs/resource-format";
import type { ResourceKind } from "@/types/resources";
import type { ResourceSuggestion } from "@/types/shopper-alerts";
import { cn } from "@/libs/cn";
import { productHref } from "@/libs/product-url";
import type { Category, Product, Store } from "@/types/catalog";
import type { ServiceSummary } from "@/types/services";
import { formatServicePrice } from "@/components/services/services-view";

/** Below this, a query matches most of the catalogue and the panel is noise. */
const MIN_QUERY = 2;
const PRODUCT_LIMIT = 6;
const ENTITY_LIMIT = 3;

type Suggestion =
  | { kind: "term"; id: string; term: string; recent?: boolean }
  | { kind: "category"; id: string; category: Category }
  | { kind: "store"; id: string; store: Store }
  | { kind: "product"; id: string; product: Product; storeName?: string }
  | { kind: "service"; id: string; service: ServiceSummary }
  | { kind: "resource"; id: string; resource: ResourceSuggestion }
  | { kind: "correction"; id: string; term: string };

/** Heading shown above the first row of each kind, while a query is running. */
const GROUP_LABEL: Record<Suggestion["kind"], string> = {
  term: "Suggestions",
  category: "Categories",
  store: "Stores",
  service: "Services",
  product: "Products",
  resource: "Guides and videos",
  correction: "Did you mean",
};

function hrefFor(suggestion: Suggestion): string {
  switch (suggestion.kind) {
    case "term":
    case "correction":
      return `/products?q=${encodeURIComponent(suggestion.term)}`;
    case "resource":
      return resourceHref(suggestion.resource.slug);
    case "category":
      return `/categories/${suggestion.category.slug}`;
    case "store":
      return `/stores/${suggestion.store.slug}`;
    case "service":
      return `/services/${suggestion.service.id}`;
    case "product":
      return productHref(suggestion.product);
  }
}

/**
 * Marketplace search.
 *
 * Still a plain GET form pointed at `/products`, so it works with JavaScript
 * off and a crawler can follow it -- the panel below is an enhancement on top
 * of that, never a replacement for it.
 *
 * What it searches, and why those three:
 *
 *  - **Products** come from `/catalog/search`, the same endpoint the results
 *    page uses. It is full-text and uncapped, unlike the 100-row product
 *    listing, which is why this cannot just filter a loaded list.
 *  - **Categories and stores** are matched in memory. Both lists are small
 *    (single figures) and already cached by every page that renders a header,
 *    so matching them costs nothing and no request. There is no endpoint that
 *    searches them anyway.
 *  - **Services** come from the services list filtered by the same term. They
 *    were left out when the services catalogue was empty in every environment,
 *    because a filter that always returns nothing is worse than no filter --
 *    but providers can list now, and a shopper typing "plumber" was getting
 *    shirts. The group heading only renders when there are rows, so an empty
 *    catalogue still shows nothing rather than an empty promise.
 *  - **Brands** are not searched: ODOS has no brand field.
 *
 * There is no "popular searches" row. Nothing in the API reports search volume,
 * and the alternative -- picking a few terms by hand and calling them popular --
 * is the kind of invented signal this revamp is meant to remove. An empty box
 * offers the shopper's own recent searches, and the real categories otherwise.
 */
export function SearchForm({ className, defaultValue }: { className?: string; defaultValue?: string }) {
  const router = useRouter();
  const listId = useId();
  const [term, setTerm] = useState(defaultValue ?? "");
  const [debounced, setDebounced] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  /**
   * The highlighted row, held as its id rather than its index.
   *
   * An index points at a position in a list that is still being refetched
   * underneath it, so the row under the highlight changes as results arrive --
   * and resetting it needed an effect that fired on every keystroke. An id
   * either still exists in the new list or does not, and `indexOf` answers
   * that during render.
   */
  const [activeId, setActiveId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const { recent, remember, forget, clear } = useRecentSearches();

  // One request per pause in typing rather than one per keystroke. 220ms is
  // below the point a pause reads as lag and above a touch-typist's gaps.
  useEffect(() => {
    const id = setTimeout(() => setDebounced(term.trim()), 220);
    return () => clearTimeout(id);
  }, [term]);

  const query = debounced.length >= MIN_QUERY ? debounced : "";
  const search = useProductSearch(query || undefined);
  const serviceSearch = useServiceSearch(query || undefined);
  // Resources guides and a "did you mean", from the one-search endpoint. The
  // other groups keep their own queries: the product one is shared with the
  // results page's cache, so the page opens already filled.
  const site = useSiteSuggestions(query || undefined);
  const siteData = site.data?.query === query ? site.data : undefined;
  const { data: categoryData } = useCategories();
  const { data: storeData } = useStores();

  const suggestions = useMemo<Suggestion[]>(() => {
    const needle = query.toLowerCase();

    if (!needle) {
      // An empty box: this shopper's own history first, the real taxonomy after.
      if (recent.length > 0) {
        return recent.map((value) => ({ kind: "term", id: `recent:${value}`, term: value, recent: true }));
      }
      return (categoryData ?? [])
        .slice(0, ENTITY_LIMIT * 2)
        .map((category) => ({ kind: "category", id: `category:${category.id}`, category }));
    }

    const categories = (categoryData ?? [])
      .filter((category) => category.name.toLowerCase().includes(needle))
      .slice(0, ENTITY_LIMIT)
      .map((category): Suggestion => ({ kind: "category", id: `category:${category.id}`, category }));

    const stores = (storeData ?? [])
      .filter((store) => store.name.toLowerCase().includes(needle) || store.category?.toLowerCase().includes(needle))
      .slice(0, ENTITY_LIMIT)
      .map((store): Suggestion => ({ kind: "store", id: `store:${store.id}`, store }));

    // Above products: someone typing a trade wants the person who does it,
    // not merchandise that happens to share the word.
    const services = (serviceSearch.data ?? [])
      .slice(0, ENTITY_LIMIT)
      .map((service): Suggestion => ({ kind: "service", id: `service:${service.id}`, service }));

    const storeById = new Map((storeData ?? []).map((store) => [store.id, store]));
    const products = (search.data ?? [])
      .slice(0, PRODUCT_LIMIT)
      .map((product): Suggestion => ({
        kind: "product",
        id: `product:${product.id}`,
        product,
        // Which shop sells it is the question a multi-vendor result list has to
        // answer; six rows of similar shirts are otherwise indistinguishable.
        storeName: product.storeId ? storeById.get(product.storeId)?.name : undefined,
      }));

    // Guides last: they answer "how do I", which is rarer than "where do I buy".
    const resources = (siteData?.resources ?? [])
      .slice(0, ENTITY_LIMIT)
      .map((resource): Suggestion => ({ kind: "resource", id: `resource:${resource.id}`, resource }));

    // A correction leads only when the query found little, which the server
    // decides across every kind -- so a typo with no matches offers the fix
    // first, and a real word with plenty of matches never sees one.
    const correction: Suggestion[] = siteData?.didYouMean
      ? [{ kind: "correction", id: `correction:${siteData.didYouMean}`, term: siteData.didYouMean }]
      : [];

    return [...correction, ...categories, ...stores, ...services, ...products, ...resources];
  }, [query, recent, categoryData, storeData, serviceSearch.data, search.data, siteData]);

  const active = suggestions.findIndex((suggestion) => suggestion.id === activeId);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const go = (suggestion: Suggestion) => {
    // Only a typed term is worth remembering. Clicking a product is a
    // destination, not a search, and storing its name would put words in the
    // shopper's history they never typed.
    if (suggestion.kind === "term" || suggestion.kind === "correction") remember(suggestion.term);
    setOpen(false);
    router.push(hrefFor(suggestion));
  };

  const submit = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    remember(trimmed);
    setOpen(false);
    router.push(`/products?q=${encodeURIComponent(trimmed)}`);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      setActiveId(null);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!open) setOpen(true);
      if (suggestions.length === 0) return;
      event.preventDefault();
      // `active` is -1 when nothing is highlighted, which is a real position in
      // the cycle rather than an absence: it means "Enter searches for what I
      // typed". Stepping passes back through it instead of trapping the
      // highlight inside the list.
      const next = active + (event.key === "ArrowDown" ? 1 : -1);
      const wrapped = next < -1 ? suggestions.length - 1 : next >= suggestions.length ? -1 : next;
      setActiveId(wrapped === -1 ? null : suggestions[wrapped].id);
      return;
    }
    if (event.key === "Enter" && active >= 0 && suggestions[active]) {
      event.preventDefault();
      go(suggestions[active]);
    }
  };

  const showPanel = open && (suggestions.length > 0 || query.length >= MIN_QUERY);
  const loading = Boolean(query) && search.isPending;
  const noResults = Boolean(query) && !search.isPending && suggestions.length === 0;

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <form
        action="/products"
        role="search"
        onSubmit={(event) => {
          // Taking over the submit is what lets the term be remembered and the
          // navigation stay client-side. With JavaScript off this handler never
          // runs and the browser performs the plain GET to /products?q=, which
          // is the whole reason the form element is still here.
          event.preventDefault();
          submit(term);
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          name="q"
          value={term}
          onChange={(event) => {
            setTerm(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search products, services and stores"
          aria-label="Search products, services, stores and guides"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          className="h-11 w-full rounded-full border border-line bg-surface pr-4 pl-11 text-base transition-colors duration-150 placeholder:text-muted hover:border-foreground/40 focus:border-foreground focus:outline-none sm:text-sm"
        />
      </form>

      {showPanel && (
        <div className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-50 overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
          {!query && recent.length > 0 && (
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2">
              <span className="text-[13px] font-medium text-muted">Recent searches</span>
              <button type="button" onClick={clear} className="press text-xs text-muted hover:text-foreground">
                Clear
              </button>
            </div>
          )}
          {!query && recent.length === 0 && suggestions.length > 0 && (
            <p className="border-b border-line px-4 py-2 text-[13px] font-medium text-muted">
              Browse
            </p>
          )}

          <ul
            id={listId}
            role="listbox"
            aria-label="Search suggestions"
            // On a phone the keyboard takes half the screen: the list must
            // scroll inside what is left rather than run under it.
            className="max-h-[min(24rem,55dvh)] overflow-y-auto overscroll-contain p-1.5"
          >
            {loading &&
              Array.from({ length: 4 }, (_, i) => (
                <li key={`loading-${i}`} className="flex items-center gap-3 px-2.5 py-2" aria-hidden>
                  <span className="size-10 shrink-0 animate-pulse rounded-lg bg-surface-muted" />
                  <span className="h-3.5 w-2/3 animate-pulse rounded bg-surface-muted" />
                </li>
              ))}

            {!loading &&
              suggestions.map((suggestion, index) => (
                <li key={suggestion.id}>
                  {/* A heading wherever the kind changes. Products, stores and
                      categories look alike in a narrow row, and a mixed list
                      without labels makes the shopper work out which is which. */}
                  {query && suggestion.kind !== suggestions[index - 1]?.kind && (
                    <p className="px-2.5 pt-2 pb-1 text-[13px] font-medium text-muted">
                      {GROUP_LABEL[suggestion.kind]}
                    </p>
                  )}
                  <SuggestionRow
                    id={`${listId}-${index}`}
                    suggestion={suggestion}
                    active={index === active}
                    onSelect={() => go(suggestion)}
                    onForget={suggestion.kind === "term" && suggestion.recent ? () => forget(suggestion.term) : undefined}
                    onHover={() => setActiveId(suggestion.id)}
                  />
                </li>
              ))}

            {noResults && (
              <li className="px-4 py-6 text-center">
                <p className="text-sm font-medium">No matches for “{query}”</p>
                <p className="mt-1 text-xs text-muted">Check the spelling, or search for something broader.</p>
              </li>
            )}
          </ul>

          {query.length >= MIN_QUERY && (
            <button
              type="button"
              onClick={() => submit(term)}
              className="press flex w-full items-center gap-2.5 border-t border-line px-4 py-3 text-left text-sm font-semibold hover:bg-surface-muted"
            >
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
              <span className="truncate">
                See all results for <span className="font-semibold">“{query}”</span>
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function SuggestionRow({
  id,
  suggestion,
  active,
  onSelect,
  onForget,
  onHover,
}: {
  id: string;
  suggestion: Suggestion;
  active: boolean;
  onSelect: () => void;
  onForget?: () => void;
  onHover: () => void;
}) {
  const row = cn(
    "press flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left",
    active ? "bg-surface-muted" : "hover:bg-surface-muted",
  );

  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      onMouseEnter={onHover}
      className="group/row relative flex items-center"
    >
      <button type="button" onClick={onSelect} className={row}>
        {suggestion.kind === "term" && (
          <>
            {suggestion.recent ? (
              <Clock className="size-4 shrink-0 text-muted" aria-hidden />
            ) : (
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
            )}
            <span className="min-w-0 flex-1 truncate text-sm">{suggestion.term}</span>
          </>
        )}

        {suggestion.kind === "correction" && (
          <>
            <SpellCheck className="size-4 shrink-0 text-muted" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-sm">
              Search for <span className="font-semibold">{suggestion.term}</span> instead
            </span>
          </>
        )}

        {suggestion.kind === "resource" && <ResourceSuggestionBody resource={suggestion.resource} />}

        {suggestion.kind === "category" && (
          <>
            <Media
              src={suggestion.category.imageUrl}
              name={suggestion.category.name}
              sizes="40px"
              className="size-10 shrink-0 rounded-lg"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{suggestion.category.name}</span>
              <span className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                <LayoutGrid className="size-3" aria-hidden />
                Category
              </span>
            </span>
          </>
        )}

        {suggestion.kind === "store" && (
          <>
            <Media
              src={suggestion.store.logoUrl ?? suggestion.store.bannerUrl}
              name={suggestion.store.name}
              sizes="40px"
              className="size-10 shrink-0 rounded-lg"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{suggestion.store.name}</span>
              <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
                <StoreIcon className="size-3 shrink-0" aria-hidden />
                {suggestion.store.category || "Store"}
              </span>
            </span>
          </>
        )}

        {suggestion.kind === "service" && (
          <>
            <Media
              src={suggestion.service.imageUrl}
              name={suggestion.service.title}
              sizes="40px"
              className="size-10 shrink-0 rounded-lg"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{suggestion.service.title}</span>
              <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted">
                <Wrench className="size-3 shrink-0" aria-hidden />
                {formatServicePrice(suggestion.service)}
              </span>
            </span>
          </>
        )}

        {suggestion.kind === "product" && (
          <>
            <Media
              src={suggestion.product.images[0]}
              name={suggestion.product.name}
              sizes="40px"
              className="size-10 shrink-0 rounded-lg"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{suggestion.product.name}</span>
              <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                <Price
                  value={suggestion.product.price}
                  compareAt={suggestion.product.compareAtPrice ?? undefined}
                  className="text-xs"
                />
                {suggestion.storeName && (
                  <span className="truncate text-xs text-muted">{suggestion.storeName}</span>
                )}
              </span>
            </span>
          </>
        )}
      </button>

      {onForget && (
        <button
          type="button"
          onClick={onForget}
          aria-label={`Remove ${suggestion.kind === "term" ? suggestion.term : ""} from recent searches`}
          className="press absolute right-1 grid size-8 place-items-center rounded-full text-muted opacity-0 hover:bg-background hover:text-foreground focus-visible:opacity-100 group-hover/row:opacity-100 pointer-coarse:size-11 pointer-coarse:opacity-100"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}
    </div>
  );
}

function ResourceSuggestionBody({ resource }: { resource: ResourceSuggestion }) {
  const Icon = resource.kind === "video" ? PlayCircle : BookOpen;
  const meta = timeLabel({
    kind: resource.kind as ResourceKind,
    durationSeconds: resource.durationSeconds,
    readingMinutes: resource.readingMinutes,
  });
  return (
    <>
      {resource.coverImageUrl ? (
        <Media src={resource.coverImageUrl} name={resource.title} sizes="40px" className="size-10 shrink-0 rounded-lg" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-muted text-muted" aria-hidden>
          <Icon className="size-4" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{resource.title}</span>
        <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
          <Icon className="size-3 shrink-0" aria-hidden />
          {meta ?? (resource.kind === "video" ? "Video" : "Guide")}
        </span>
      </span>
    </>
  );
}
