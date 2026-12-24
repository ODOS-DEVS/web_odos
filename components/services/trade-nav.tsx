"use client";

import {
  Briefcase,
  Car,
  GraduationCap,
  HeartPulse,
  LayoutGrid,
  Laptop,
  Scissors,
  Sparkles,
  UtensilsCrossed,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/libs/cn";
import type { ServiceCategory, ServiceSummary } from "@/types/services";

/** A recognisable mark per trade group; the categories carry no artwork of their own. */
const TRADE_ICONS: Record<string, LucideIcon> = {
  "home-repairs": Wrench,
  "events-food": UtensilsCrossed,
  "fashion-beauty-services": Scissors,
  learning: GraduationCap,
  "auto-services": Car,
  "tech-business": Laptop,
  "health-wellness": HeartPulse,
  "cleaning-home-help": Sparkles,
};

export function tradeIcon(slug: string): LucideIcon {
  return TRADE_ICONS[slug] ?? Briefcase;
}

/**
 * Listings behind each category, counted from the unfiltered list the page
 * already holds. A group's count includes everything filed under its trades.
 */
export function countByCategory(
  categories: ServiceCategory[],
  services: ServiceSummary[],
): Map<string, number> {
  const counts = new Map<string, number>();
  const parentOf = new Map(categories.map((c) => [c.id, c.parentId]));
  for (const service of services) {
    if (!service.categoryId) continue;
    counts.set(service.categoryId, (counts.get(service.categoryId) ?? 0) + 1);
    const parent = parentOf.get(service.categoryId);
    if (parent) counts.set(parent, (counts.get(parent) ?? 0) + 1);
  }
  return counts;
}

/**
 * Browse by trade: the eight groups as a tab row, then the trades inside the
 * chosen one.
 *
 * A horizontal scroller on a phone, a full row from a laptop up. The selected
 * group is marked the way a tab is — a solid rule under it — so it reads as
 * "where I am" rather than as one more button.
 */
export function TradeNav({
  groups,
  trades,
  selected,
  onSelect,
  className,
}: {
  groups: ServiceCategory[];
  trades: ServiceCategory[];
  /** The chosen category id: a group, a trade, or null for everything. */
  selected: string | null;
  onSelect: (categoryId: string | null) => void;
  className?: string;
}) {
  const selectedTrade = trades.find((t) => t.id === selected) ?? null;
  const activeGroupId = selectedTrade?.parentId ?? (groups.some((g) => g.id === selected) ? selected : null);
  const activeGroup = groups.find((g) => g.id === activeGroupId) ?? null;
  const children = activeGroup ? trades.filter((t) => t.parentId === activeGroup.id) : [];

  const tabs: { id: string | null; label: string; Icon: LucideIcon }[] = [
    { id: null, label: "All services", Icon: LayoutGrid },
    ...groups.map((group) => ({
      id: group.id,
      label: group.title,
      Icon: tradeIcon(group.slug),
    })),
  ];

  return (
    <nav aria-label="Browse by trade" className={className}>
      <div className="border-b border-line">
        <ul className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0 lg:gap-2">
          {tabs.map(({ id, label, Icon }) => {
            const current = id === activeGroupId;
            return (
              <li key={id ?? "all"} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onSelect(id)}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "group relative flex min-h-11 flex-col items-center gap-1.5 px-3 pt-2 pb-3 text-[13px] whitespace-nowrap transition-colors",
                    "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foreground",
                    current ? "font-semibold text-foreground" : "text-muted hover:text-foreground",
                  )}
                >
                  <Icon className="size-5" strokeWidth={current ? 2 : 1.6} aria-hidden />
                  {label}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-x-3 -bottom-px h-0.5 rounded-full transition-colors",
                      current ? "bg-foreground" : "bg-transparent group-hover:bg-line",
                    )}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {activeGroup && children.length > 0 && (
        <ul
          aria-label={`Trades in ${activeGroup.title}`}
          className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        >
          {[{ id: activeGroup.id, title: "All" }, ...children].map(
            (trade) => {
              const current = trade.id === selected;
              return (
                <li key={trade.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelect(trade.id)}
                    aria-pressed={current}
                    className={cn(
                      "press h-9 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
                      current
                        ? "border-foreground bg-foreground text-background"
                        : "border-line bg-surface hover:border-foreground/50",
                    )}
                  >
                    {trade.title}
                  </button>
                </li>
              );
            },
          )}
        </ul>
      )}
    </nav>
  );
}

/**
 * Every trade, grouped — the full taxonomy as a directory.
 *
 * Kept below the listings: it belongs on the page, but should not stand
 * between someone and a person who can do the work. Trades with listings
 * behind them carry a count; the rest stay reachable, quieter.
 */
export function TradeDirectory({
  groups,
  trades,
  counts,
  onSelect,
  className,
}: {
  groups: ServiceCategory[];
  trades: ServiceCategory[];
  counts: Map<string, number>;
  onSelect: (categoryId: string) => void;
  className?: string;
}) {
  if (!groups.length) return null;

  return (
    <section aria-labelledby="trade-directory-title" className={className}>
      <h2 id="trade-directory-title" className="text-xl font-semibold tracking-tight sm:text-2xl">
        Every trade on ODOS
      </h2>
      <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {groups.map((group) => {
          const Icon = tradeIcon(group.slug);
          const groupCount = counts.get(group.id) ?? 0;
          return (
            <div key={group.id}>
              <button
                type="button"
                onClick={() => onSelect(group.id)}
                className="press flex items-center gap-2.5 text-left text-[15px] font-semibold hover:underline hover:underline-offset-4"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-muted">
                  <Icon className="size-4" aria-hidden />
                </span>
                {group.title}
              </button>
              {group.subtitle && <p className="mt-1.5 text-[13px] text-muted">{group.subtitle}</p>}
              <ul className="mt-3 space-y-0.5">
                {trades
                  .filter((trade) => trade.parentId === group.id)
                  .map((trade) => {
                    const count = counts.get(trade.id) ?? 0;
                    return (
                      <li key={trade.id}>
                        <button
                          type="button"
                          onClick={() => onSelect(trade.id)}
                          className={cn(
                            "flex min-h-11 w-full items-center justify-between gap-3 py-1 text-left text-sm hover:underline hover:underline-offset-4 sm:min-h-0 sm:items-baseline",
                            count > 0 ? "text-foreground" : "text-muted",
                          )}
                        >
                          <span>{trade.title}</span>
                          {count > 0 && (
                            <span className="text-[13px] text-muted tabular-nums">{count}</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
              </ul>
              {groupCount === 0 && (
                <p className="mt-2 text-[13px] text-muted">No listings yet</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
