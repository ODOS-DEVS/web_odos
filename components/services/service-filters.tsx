"use client";

import { useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/libs/cn";

/** What the grid is currently narrowed to. Mirrors `ServiceSearchParams`. */
export type ServiceFilters = {
  minPrice: number | null;
  maxPrice: number | null;
  minRating: number | null;
  locationMode: string | null;
  bookingType: string | null;
};

export const EMPTY_FILTERS: ServiceFilters = {
  minPrice: null,
  maxPrice: null,
  minRating: null,
  locationMode: null,
  bookingType: null,
};

export const SORT_OPTIONS = [
  { value: "relevance", label: "Most relevant" },
  { value: "rating", label: "Best rated" },
  { value: "price_low", label: "Price: low to high" },
  { value: "price_high", label: "Price: high to low" },
  { value: "popular", label: "Most booked" },
  { value: "newest", label: "Newest" },
] as const;

export type SortValue = (typeof SORT_OPTIONS)[number]["value"];

type FacetOption = { label: string; patch: Partial<ServiceFilters> };

type Facet = {
  id: "price" | "rating" | "where" | "booking";
  label: string;
  options: FacetOption[];
  /** What clears this facet and nothing else. */
  reset: Partial<ServiceFilters>;
};

/**
 * Every filter the catalogue can honour, described once.
 *
 * Each maps to a parameter `GET /services/search` already supports. The inline
 * popovers, the phone sheet and the active chips are all drawn from this list,
 * so the three can never word or apply the same filter differently.
 *
 * One value per facet: the API takes one value per parameter, and a control
 * that lets someone pick two things the server ignores one of is a control
 * that lies.
 *
 * Price is in bands rather than a slider — a GH₵200 job and a GH₵2,000 job are
 * different decisions, not two points on a continuum.
 */
export const FACETS: Facet[] = [
  {
    id: "price",
    label: "Price",
    reset: { minPrice: null, maxPrice: null },
    options: [
      { label: "Under GH₵200", patch: { minPrice: null, maxPrice: 200 } },
      { label: "GH₵200 to 500", patch: { minPrice: 200, maxPrice: 500 } },
      { label: "GH₵500 to 1,500", patch: { minPrice: 500, maxPrice: 1500 } },
      { label: "GH₵1,500 and up", patch: { minPrice: 1500, maxPrice: null } },
    ],
  },
  {
    id: "rating",
    label: "Rating",
    reset: { minRating: null },
    options: [4.5, 4, 3.5].map((rating) => ({
      label: `${rating} stars and up`,
      patch: { minRating: rating },
    })),
  },
  {
    id: "where",
    label: "Location",
    reset: { locationMode: null },
    options: [
      { label: "Comes to you", patch: { locationMode: "customer" } },
      { label: "At their place", patch: { locationMode: "provider" } },
      { label: "Online", patch: { locationMode: "remote" } },
    ],
  },
  {
    id: "booking",
    label: "Booking",
    reset: { bookingType: null },
    options: [
      { label: "Instant booking", patch: { bookingType: "instant" } },
      { label: "Request to book", patch: { bookingType: "request" } },
      { label: "Get a quote", patch: { bookingType: "quote" } },
      { label: "Talk first", patch: { bookingType: "consultation" } },
    ],
  },
];

function isSelected(filters: ServiceFilters, facet: Facet, option: FacetOption): boolean {
  return (Object.keys(facet.reset) as (keyof ServiceFilters)[]).every(
    (key) => filters[key] === (option.patch[key] ?? null),
  );
}

function selectedOption(filters: ServiceFilters, facet: Facet): FacetOption | null {
  return facet.options.find((option) => isSelected(filters, facet, option)) ?? null;
}

function toggle(filters: ServiceFilters, facet: Facet, option: FacetOption): ServiceFilters {
  return isSelected(filters, facet, option)
    ? { ...filters, ...facet.reset }
    : { ...filters, ...facet.reset, ...option.patch };
}

export function countActiveFilters(filters: ServiceFilters): number {
  return FACETS.filter((facet) => selectedOption(filters, facet) !== null).length;
}

/** A plain-words summary of what is on. */
export function describeFilters(filters: ServiceFilters): string[] {
  return FACETS.map((facet) => selectedOption(filters, facet)?.label).filter(
    (label): label is string => Boolean(label),
  );
}

/** One radio-like row, shared by the popovers and the sheet. */
function OptionRow({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foreground",
        selected ? "bg-surface-muted font-medium" : "hover:bg-surface-muted",
      )}
    >
      {children}
      {selected && <Check className="size-4 shrink-0" aria-hidden />}
    </button>
  );
}

/**
 * The full set, stacked — the body of the phone filter sheet.
 */
export function ServiceFilterPanel({
  filters,
  onChange,
  className,
}: {
  filters: ServiceFilters;
  onChange: (next: ServiceFilters) => void;
  className?: string;
}) {
  return (
    <div className={cn("divide-y divide-line", className)}>
      {FACETS.map((facet) => (
        <fieldset key={facet.id} className="py-5 first:pt-0 last:pb-0">
          <legend className="mb-2 text-sm font-semibold">{facet.label}</legend>
          <div role="menu" aria-label={facet.label} className="-mx-3">
            {facet.options.map((option) => (
              <OptionRow
                key={option.label}
                selected={isSelected(filters, facet, option)}
                onClick={() => onChange(toggle(filters, facet, option))}
              >
                {option.label}
              </OptionRow>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

function FacetPopover({
  facet,
  filters,
  onChange,
}: {
  facet: Facet;
  filters: ServiceFilters;
  onChange: (next: ServiceFilters) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = selectedOption(filters, facet);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "press inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
            current
              ? "border-foreground bg-foreground text-background"
              : "border-line bg-surface hover:border-foreground/50",
          )}
        >
          {current ? current.label : facet.label}
          <ChevronDown
            className={cn("size-3.5 transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-1.5">
        <div role="menu" aria-label={facet.label}>
          {facet.options.map((option) => (
            <OptionRow
              key={option.label}
              selected={isSelected(filters, facet, option)}
              onClick={() => {
                onChange(toggle(filters, facet, option));
                setOpen(false);
              }}
            >
              {option.label}
            </OptionRow>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** The facets as a row of dropdown chips, for screens wide enough to hold them. */
export function ServiceFilterBar({
  filters,
  onChange,
  className,
}: {
  filters: ServiceFilters;
  onChange: (next: ServiceFilters) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      {FACETS.map((facet) => (
        <FacetPopover key={facet.id} facet={facet} filters={filters} onChange={onChange} />
      ))}
    </div>
  );
}

/**
 * What is narrowing the results, each removable on its own.
 *
 * `extra` carries the things that are not facets — the search words, the
 * place — so everything that shrank the grid can be undone from one row.
 */
export function ActiveFilterChips({
  filters,
  onChange,
  extra = [],
  onClearAll,
  className,
}: {
  filters: ServiceFilters;
  onChange: (next: ServiceFilters) => void;
  extra?: { key: string; label: string; onRemove: () => void }[];
  onClearAll: () => void;
  className?: string;
}) {
  const chips = [
    ...extra,
    ...FACETS.flatMap((facet) => {
      const option = selectedOption(filters, facet);
      return option
        ? [
            {
              key: facet.id,
              label: option.label,
              onRemove: () => onChange({ ...filters, ...facet.reset }),
            },
          ]
        : [];
    }),
  ];

  if (chips.length === 0) return null;

  return (
    <ul className={cn("flex flex-wrap items-center gap-2", className)} aria-label="Active filters">
      {chips.map((chip) => (
        <li key={chip.key}>
          <button
            type="button"
            onClick={chip.onRemove}
            className="press inline-flex h-10 items-center gap-1.5 rounded-full bg-surface-muted pr-2.5 pl-3 text-[13px] sm:h-8 hover:bg-line/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            {chip.label}
            <X className="size-3.5 text-muted" aria-hidden />
            <span className="sr-only">Remove</span>
          </button>
        </li>
      ))}
      {chips.length > 1 && (
        <li>
          <button
            type="button"
            onClick={onClearAll}
            className="press ml-1 inline-flex min-h-10 items-center text-[13px] font-medium underline underline-offset-4 hover:text-muted sm:min-h-0"
          >
            Clear all
          </button>
        </li>
      )}
    </ul>
  );
}
