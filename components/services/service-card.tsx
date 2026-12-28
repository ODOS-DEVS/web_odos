import Link from "next/link";
import { BadgeCheck, MapPin, Zap } from "lucide-react";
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

/** How the listing is booked, said as what the customer will do next. */
function bookingIntent(type: string): string {
  switch (type) {
    case "instant":
      return "Instant booking";
    case "request":
      return "Request to book";
    case "consultation":
      return "Talk first";
    default:
      return "Get a quote";
  }
}

/**
 * One service, as it appears in any list.
 *
 * The card answers, in the order someone scanning actually asks:
 *
 *   1. is this the right kind of work   — photograph, then title
 *   2. who are they, can I trust them   — provider, verified mark, rating
 *   3. will they come, can I act now    — coverage and how it is booked
 *   4. what will it cost                — price, framed by its pricing model
 *
 * Deliberately unbordered and still on hover: photographs separated by
 * whitespace read as a catalogue, and the title underlining is affordance
 * enough without the image zooming under the pointer.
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
   * Whether to show how the listing is booked.
   *
   * Off inside a rail that already states it: a row headed "Book instantly"
   * where every card repeats it is the heading twice.
   */
  showIntent?: boolean;
  sizes?: string;
}) {
  const price = servicePriceParts(service);
  const instant = service.bookingType === "instant";
  const where = coverage(service.locationModes);
  const verified = service.providerVerification === "verified";
  const rated = service.rating !== null && service.reviewCount > 0;
  // "to start" reads better in front of the figure, where people expect it.
  const from = price.qualifier === "to start";

  return (
    <Link
      href={`/services/${service.id}`}
      className={cn(
        "group flex min-w-0 flex-col rounded-xl outline-none",
        "focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-4 focus-visible:ring-offset-background",
        className,
      )}
    >
      <Media
        src={service.imageUrl}
        name={service.title}
        sizes={sizes}
        className="aspect-[4/3] w-full rounded-xl"
      />

      <div className="mt-3 flex min-w-0 flex-1 flex-col">
        {service.providerName && (
          <p className="flex min-w-0 items-center gap-1 text-[13px] text-muted">
            <span className="truncate">{service.providerName}</span>
            {verified && (
              <BadgeCheck
                className="size-3.5 shrink-0 text-success"
                aria-label="Verified provider"
              />
            )}
          </p>
        )}

        <h3 className="mt-0.5 line-clamp-2 text-[15px] leading-snug font-semibold decoration-1 underline-offset-[3px] group-hover:underline">
          {service.title}
        </h3>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
          {rated ? (
            <Rating value={service.rating!} count={service.reviewCount} className="text-[13px] text-foreground" />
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
        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pt-3">
          <p className="text-[15px] font-semibold tabular-nums">
            {from && <span className="mr-1 text-[13px] font-normal text-muted">From</span>}
            {price.amount}
            {price.qualifier && !from && (
              <span className="ml-1 text-[13px] font-normal text-muted">{price.qualifier}</span>
            )}
          </p>
          {showIntent && (
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[13px]",
                instant ? "font-medium text-foreground" : "text-muted",
              )}
            >
              {instant && <Zap className="size-3.5 fill-current text-accent" aria-hidden />}
              {bookingIntent(service.bookingType)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

/** A card-shaped placeholder: the same box, the same lines, in the same places. */
export function ServiceCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col", className)} aria-hidden>
      <div className="aspect-[4/3] w-full animate-pulse rounded-xl bg-surface-muted" />
      <div className="mt-3 h-3 w-1/3 animate-pulse rounded bg-surface-muted" />
      <div className="mt-2 h-4 w-5/6 animate-pulse rounded bg-surface-muted" />
      <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-surface-muted" />
      <div className="mt-4 h-4 w-1/4 animate-pulse rounded bg-surface-muted" />
    </div>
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
