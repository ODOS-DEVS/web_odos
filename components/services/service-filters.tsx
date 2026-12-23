"use client";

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

/**
 * Price bands rather than a slider.
 *
 * A two-handle range needs fine motor control to set and says nothing about
 * what the money buys. These are the brackets people actually think in when
 * hiring in Accra — a GH₵200 job and a GH₵2,000 job are different decisions,
 * not two points on a continuum.
 */
const PRICE_BANDS: { label: string; min: number | null; max: number | null }[] = [
  { label: "Under GH₵200", min: null, max: 200 },
  { label: "GH₵200 – 500", min: 200, max: 500 },
  { label: "GH₵500 – 1,500", min: 500, max: 1500 },
  { label: "GH₵1,500+", min: 1500, max: null },
];

const RATINGS = [4.5, 4, 3.5];

const WHERE = [
  { value: "customer", label: "Comes to you" },
  { value: "provider", label: "At their place" },
  { value: "remote", label: "Online" },
];

const INTENT = [
  { value: "instant", label: "Book instantly" },
  { value: "request", label: "Ask for a quote" },
  { value: "quote", label: "Quoted job" },
];

export function countActiveFilters(filters: ServiceFilters): number {
  let n = 0;
  if (filters.minPrice !== null || filters.maxPrice !== null) n += 1;
  if (filters.minRating !== null) n += 1;
  if (filters.locationMode) n += 1;
  if (filters.bookingType) n += 1;
  return n;
}

function Pill({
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
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "press rounded-full border px-3.5 py-1.5 text-sm transition-colors",
        selected
          ? "border-accent bg-accent text-accent-foreground"
          : "border-line bg-surface hover:border-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/**
 * The filters the catalogue can actually honour.
 *
 * Every control here maps to a parameter `GET /services/search` already
 * supports. Four of them — price, rating, where the work happens and how it
 * is booked — were implemented in the API and typed in the client, and no
 * screen had ever offered them.
 *
 * Each selection is a toggle rather than a multi-select: the API takes one
 * value per parameter, and a control that lets someone pick two things the
 * server will ignore one of is a control that lies.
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
  const set = (patch: Partial<ServiceFilters>) => onChange({ ...filters, ...patch });

  return (
    <div className={cn("space-y-6", className)}>
      <Group label="Price">
        {PRICE_BANDS.map((band) => {
          const selected = filters.minPrice === band.min && filters.maxPrice === band.max;
          return (
            <Pill
              key={band.label}
              selected={selected}
              onClick={() =>
                set(
                  selected
                    ? { minPrice: null, maxPrice: null }
                    : { minPrice: band.min, maxPrice: band.max },
                )
              }
            >
              {band.label}
            </Pill>
          );
        })}
      </Group>

      <Group label="Rating">
        {RATINGS.map((rating) => {
          const selected = filters.minRating === rating;
          return (
            <Pill
              key={rating}
              selected={selected}
              onClick={() => set({ minRating: selected ? null : rating })}
            >
              {rating}+ stars
            </Pill>
          );
        })}
      </Group>

      <Group label="Where the work happens">
        {WHERE.map((mode) => {
          const selected = filters.locationMode === mode.value;
          return (
            <Pill
              key={mode.value}
              selected={selected}
              onClick={() => set({ locationMode: selected ? null : mode.value })}
            >
              {mode.label}
            </Pill>
          );
        })}
      </Group>

      <Group label="How it is booked">
        {INTENT.map((kind) => {
          const selected = filters.bookingType === kind.value;
          return (
            <Pill
              key={kind.value}
              selected={selected}
              onClick={() => set({ bookingType: selected ? null : kind.value })}
            >
              {kind.label}
            </Pill>
          );
        })}
      </Group>
    </div>
  );
}

/** A plain-words summary of what is on, for the results header. */
export function describeFilters(filters: ServiceFilters): string[] {
  const parts: string[] = [];
  // The band's own label, so the summary and the pill cannot word the same
  // bracket differently — they read "Under GH₵200" and "under GH₵200.00".
  const band = PRICE_BANDS.find(
    (b) => b.min === filters.minPrice && b.max === filters.maxPrice,
  );
  // Not lowercased: it carries a currency symbol, and "gh₵200 – 500" reads as
  // a typo rather than as money.
  if (band) parts.push(band.label);
  if (filters.minRating !== null) parts.push(`${filters.minRating}+ stars`);
  const where = WHERE.find((w) => w.value === filters.locationMode);
  if (where) parts.push(where.label.toLowerCase());
  const intent = INTENT.find((i) => i.value === filters.bookingType);
  if (intent) parts.push(intent.label.toLowerCase());
  return parts;
}
