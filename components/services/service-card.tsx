import Link from "next/link";
import { BadgeCheck, MapPin } from "lucide-react";
import { Media } from "@/components/ui/media";
import { Rating } from "@/components/ui/rating";
import { formatMoney } from "@/libs/format";
import type { ServiceSummary } from "@/types/services";
import { cn } from "@/libs/cn";

/**
 * What a listing costs, said the way the provider sells it.
 *
 * Four pricing models mean four different sentences, and flattening them into
 * one number is how a card advertises a price the listing will not honour.
 * `fromPrice` is the cheapest active package where a provider has built a
 * menu; `basePrice` alone was advertising figures nobody could buy at.
 */
export function servicePriceParts(
  service: Pick<ServiceSummary, "pricingModel" | "basePrice" | "fromPrice">,
): { amount: string; qualifier: string | null } {
  // The server's figure, which is the cheapest active package wherever a menu
  // exists. `fromPrice` was an optional field nothing ever set, so this fell
  // back to `basePrice` and advertised prices the listing would not honour.
  const from = service.fromPrice ?? null;

  switch (service.pricingModel) {
    case "quote":
      return { amount: "Price on request", qualifier: null };
    case "consultation":
      return { amount: "Free first visit", qualifier: null };
    case "hourly":
      // Split rather than "/hr": the figure is what people compare, and the
      // unit belongs beside it in a quieter weight.
      return { amount: formatMoney(service.basePrice), qualifier: "an hour" };
    case "starting_at":
    case "package":
      return from !== null
        ? { amount: formatMoney(from), qualifier: "to start" }
        : { amount: "See packages", qualifier: null };
    default:
      return { amount: formatMoney(from ?? service.basePrice), qualifier: null };
  }
}

/** Where the work happens, in words rather than a glyph nobody can decode. */
function coverage(modes: string[] | null | undefined): string | null {
  if (!modes?.length) return null;
  if (modes.includes("customer")) return "Comes to you";
  if (modes.includes("remote")) return "Online";
  if (modes.includes("provider")) return "At their place";
  return "Arranged with you";
}

/**
 * One service, as it appears in any list.
 *
 * The card answers, in the order someone scanning actually asks:
 *
 *   1. is this the right kind of work   — photograph, then title
 *   2. can I act now, or is this a conversation — the intent tab
 *   3. what will it cost                — price, framed by its pricing model
 *   4. can I trust them                 — rating, reviews, verified mark
 *   5. who are they, will they come     — provider and coverage
 *
 * Point 2 is the one ODOS has that a product catalogue does not, and it was
 * previously a small grey pill competing with the price for the same corner.
 * It is now the only saturated thing on a resting card: a tab anchored to the
 * photograph, so the first colour the eye lands on is the one fact that
 * decides whether this listing is worth opening.
 *
 * Deliberately unbordered. A grid of bordered boxes on a bordered page is the
 * "card inside a card" the brief rules out, and photographs separated by
 * whitespace read as a catalogue rather than as a dashboard.
 */
export function ServiceCard({
  service,
  className,
  showIntent = true,
  sizes = "(min-width:1280px) 23vw, (min-width:768px) 31vw, 85vw",
}: {
  service: ServiceSummary;
  className?: string;
  /**
   * Whether to show the booking-intent tab.
   *
   * Off inside a rail that already states it: a row headed "Book instantly"
   * where every card repeats "Book instantly" is the heading twice, and the
   * tab stops meaning anything when it never varies.
   */
  showIntent?: boolean;
  sizes?: string;
}) {
  const price = servicePriceParts(service);
  const instant = service.bookingType === "instant";
  const where = coverage(service.locationModes);
  const verified = service.providerVerification === "verified";

  return (
    <Link
      href={`/services/${service.id}`}
      className={cn(
        "group flex min-w-0 flex-col outline-none",
        "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      <div className="relative overflow-hidden rounded-2xl bg-surface-muted">
        <Media
          src={service.imageUrl}
          name={service.title}
          sizes={sizes}
          className="aspect-[4/3] w-full"
          imgClassName="transition-transform duration-500 group-hover:scale-[1.03]"
        />

        {/* Top-left, not bottom-left: carousel arrows are centred on the card,
            which on a card this tall lands exactly on the image's lower edge —
            the arrow sat on top of this tab and both became unreadable. */}
        {showIntent && (
          <span
            className={cn(
              "absolute top-0 left-0 rounded-br-xl px-2.5 py-1.5 text-xs font-semibold",
              instant ? "bg-accent text-accent-foreground" : "bg-surface text-foreground",
            )}
          >
            {instant ? "Book instantly" : "Ask for a quote"}
          </span>
        )}
      </div>

      <div className="mt-3 flex min-w-0 flex-1 flex-col">
        <h3 className="line-clamp-2 text-[0.95rem] leading-snug font-semibold group-hover:text-accent">
          {service.title}
        </h3>

        {service.providerName && (
          <p className="mt-1 flex min-w-0 items-center gap-1 text-[0.8rem] text-muted">
            <span className="truncate">{service.providerName}</span>
            {verified && (
              <BadgeCheck
                className="size-3.5 shrink-0 text-success"
                aria-label="Verified provider"
              />
            )}
          </p>
        )}

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8rem] text-muted">
          {service.rating !== null && service.reviewCount > 0 ? (
            <Rating value={service.rating} count={service.reviewCount} />
          ) : (
            <span>New on ODOS</span>
          )}
          {where && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              {where}
            </span>
          )}
        </div>

        {/* Pushed to the bottom so prices line up across a row whatever the
            title wrapped to — the figure people compare should not move. */}
        <p className="mt-auto pt-2.5 text-[0.95rem] font-semibold">
          {price.amount}
          {price.qualifier && (
            <span className="ml-1 text-xs font-normal text-muted">{price.qualifier}</span>
          )}
        </p>
      </div>
    </Link>
  );
}


/**
 * The same price as one string, for places with no room to split it.
 *
 * Delegates rather than repeating the rules: two pricing functions is how a
 * search suggestion comes to quote a different figure from the card beside it.
 */
export function formatServicePrice(
  service: Pick<ServiceSummary, "pricingModel" | "basePrice" | "fromPrice">,
): string {
  const { amount, qualifier } = servicePriceParts(service);
  return qualifier ? `${amount} ${qualifier}` : amount;
}
