import { Media } from "@/components/ui/media";
import { cn } from "@/libs/cn";
import type { ServiceCategory, ServiceSummary } from "@/types/services";

export type Trade = {
  trade: ServiceCategory;
  count: number;
  imageUrl: string | null;
};

/**
 * Trades, each shown with a photograph of work actually listed under it.
 *
 * `service_categories` has `image_url` and `icon` columns and not one row
 * fills either, so there is no category artwork to show and inventing some
 * would mean a stock picture that drifts from what providers really offer.
 * Borrowing the newest listing's photograph costs nothing — the page already
 * holds every listing to count them — and it keeps the tile honest: a trade
 * nobody offers shows no photograph, which is the truth about that trade.
 */
export function tradesWithImagery(
  categories: ServiceCategory[],
  services: ServiceSummary[],
  limit = 8,
): Trade[] {
  const counts = new Map<string, number>();
  const images = new Map<string, string>();

  for (const service of services) {
    if (!service.categoryId) continue;
    counts.set(service.categoryId, (counts.get(service.categoryId) ?? 0) + 1);
    if (service.imageUrl && !images.has(service.categoryId)) {
      images.set(service.categoryId, service.imageUrl);
    }
  }

  return categories
    .map((trade) => ({
      trade,
      count: counts.get(trade.id) ?? 0,
      imageUrl: images.get(trade.id) ?? null,
    }))
    // A trade with nothing behind it is a dead end. Someone looking for a
    // plumber should not meet eight empty trades before finding one.
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export function TradeTiles({
  trades,
  onSelect,
  className,
}: {
  trades: Trade[];
  onSelect: (categoryId: string) => void;
  className?: string;
}) {
  if (!trades.length) return null;

  return (
    <ul
      className={cn(
        "grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-4",
        className,
      )}
    >
      {trades.map(({ trade, count, imageUrl }) => (
        <li key={trade.id}>
          <button
            type="button"
            onClick={() => onSelect(trade.id)}
            className="group flex w-full flex-col text-left outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <Media
              src={imageUrl}
              name={trade.title}
              sizes="(min-width:1024px) 20vw, 45vw"
              className="aspect-[5/4] w-full overflow-hidden rounded-2xl"
              imgClassName="transition-transform duration-500 group-hover:scale-[1.04]"
            />
            <span className="mt-2.5 text-sm font-semibold group-hover:text-accent">
              {trade.title}
            </span>
            <span className="text-xs text-muted">
              {count} {count === 1 ? "provider" : "providers"}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
