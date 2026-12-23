"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, Clock, FileText, MessageSquare, Star, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { cn } from "@/libs/cn";
import { formatDuration } from "@/libs/service-duration";
import { formatMoney } from "@/libs/format";
import { BookingPanel } from "./booking-panel";
import { RequestQuoteDialog } from "./request-quote-dialog";
import { ServiceReviews } from "./service-reviews";
import { useService } from "@/hooks/use-services";
import { formatServicePrice } from "./services-view";
import { cancellationTermsText } from "@/libs/booking-terms";

/** One service, its provider, and how to get in touch. */
export function ServiceDetailView({ id }: { id: string }) {
  // Which package the customer has chosen. Held here rather than in the
  // booking panel because the choice is made in the main column, where
  // there is room to show what each one includes.
  const [packageId, setPackageId] = useState<string | null>(null);
  const [frame, setFrame] = useState(0);
  const { data: service, isPending, isError } = useService(id);

  const [requestingQuote, setRequestingQuote] = useState(false);

  if (isPending) {
    return (
      <Container className="py-10">
        <div className="h-96 animate-pulse rounded-2xl bg-surface-muted" aria-busy="true" />
      </Container>
    );
  }

  if (isError || !service) {
    return (
      <Container className="py-10">
        <EmptyState
          icon={<Wrench className="size-10 text-muted" aria-hidden />}
          title="We couldn't load this service"
          description="Something went wrong on our side. Try again in a moment, or browse the other services."
          action={<ButtonLink href="/services">All services</ButtonLink>}
        />
      </Container>
    );
  }

  // From the listing itself. This used to scan `/catalog/stores` for a
  // matching id — a list that drops stores with nothing to sell, so every
  // services-only provider was absent and the block below simply never
  // rendered. The page answered how much and when, and never who.
  const store = service.provider;
  const cancelTerms = cancellationTermsText({
    freeHours: service.cancellationFreeHours,
    feePercent: service.cancellationFeePercent,
  });
  // `bookingType` alone decides how a service is engaged, and it splits the
  // four types cleanly in two. The API's rules, which these mirror exactly:
  //
  //   instant, request       -> booked directly  (service_booking_service)
  //   quote, consultation    -> via a quotation  (service_quotation_service)
  //
  // `pricingModel` was in this decision and should not have been: it only
  // describes what the price looks like, so a quote-priced service that is
  // booked by slot was offered neither path. A consultation was worse — it
  // was offered direct booking, which the API refuses with "This service is
  // not booked directly."
  const byQuotation = service.bookingType === "quote" || service.bookingType === "consultation";
  const bookable = service.bookingType === "instant" || service.bookingType === "request";
  const gallery = service.images.length ? service.images : service.imageUrl ? [service.imageUrl] : [];

  return (
    <Container className="py-8 sm:py-10">
      <Link href="/services" className="press inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        All services
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0">
          {/* A gallery you can actually browse.
              The main frame was pinned to `gallery[0]` and the thumbnails were
              plain images, so the extra photographs could be seen only as
              96px squares and nothing happened when you pressed one. */}
          <Media
            src={gallery[frame] ?? gallery[0] ?? null}
            name={service.title}
            sizes="(min-width:1024px) 60vw, 100vw"
            className="aspect-[16/10] w-full rounded-2xl"
          />

          {gallery.length > 1 && (
            <div
              className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1"
              role="group"
              aria-label={`Photographs of ${service.title}`}
            >
              {gallery.map((url, index) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setFrame(index)}
                  aria-label={`Show photograph ${index + 1} of ${gallery.length}`}
                  aria-current={index === frame}
                  className={cn(
                    "shrink-0 overflow-hidden rounded-xl outline-none transition-opacity",
                    "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                    index === frame
                      ? "ring-2 ring-accent"
                      : "opacity-70 hover:opacity-100",
                  )}
                >
                  <Media src={url} name={service.title} sizes="120px" className="size-24" />
                </button>
              ))}
            </div>
          )}

          <h1 className="mt-6 text-2xl font-bold tracking-tight sm:text-3xl">{service.title}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {service.bookingType === "instant" ? (
              <Badge tone="success">Book instantly</Badge>
            ) : (
              <Badge tone="neutral">By request</Badge>
            )}
            {service.rating !== null && service.reviewCount > 0 && (
              <Badge tone="neutral">
                <Star className="size-3.5 fill-current text-warning" aria-hidden />
                {service.rating.toFixed(1)} · {service.reviewCount} review{service.reviewCount === 1 ? "" : "s"}
              </Badge>
            )}
            {service.bookingCount > 0 && <Badge tone="neutral">{service.bookingCount} booked</Badge>}
            {service.durationMinutes && (
              <Badge tone="neutral">
                <Clock className="size-3.5" aria-hidden />
                {formatDuration(service.durationMinutes)}
              </Badge>
            )}
          </div>

          {/* Who is doing the work, before what it costs.
              This sat at the bottom of the right rail, under two other
              cards -- so the page answered "how much" and "when" before it
              answered "who are you", which is the first thing anyone asks
              about letting a stranger into their home. */}
          {store && (
            <Link
              href={`/stores/${store.slug}/services`}
              className="press mt-6 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 hover:border-foreground/40"
            >
              <Media
                src={store.logoUrl}
                name={store.name}
                sizes="48px"
                className="size-12 shrink-0 rounded-xl"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="truncate text-sm font-semibold">{store.name}</span>
                  {store.verification === "verified" && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                      <BadgeCheck className="size-3.5" aria-hidden />
                      Checked
                    </span>
                  )}
                </span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted">
                  {store.yearsExperience && store.yearsExperience > 0 && (
                    <span>{store.yearsExperience} years doing this work</span>
                  )}
                  {store.rating !== null && store.rating > 0 && <span>★ {store.rating.toFixed(1)}</span>}
                  {store.city && <span>{store.city}</span>}
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
            </Link>
          )}

          {service.description && (
            <div className="mt-8">
              <h2 className="text-lg font-semibold tracking-tight">About this service</h2>
              <p className="mt-3 max-w-prose text-[0.975rem] leading-8 whitespace-pre-line text-muted">{service.description}</p>
            </div>
          )}

          {service.packages.length > 0 && (
            <section id="service-packages" className="mt-12 scroll-mt-24">
              <h2 className="text-lg font-semibold tracking-tight">Choose what you want</h2>
              <ul className="mt-3 space-y-2">
                {service.packages.map((pkg) => (
                  <li key={pkg.id}>
                    <button
                      type="button"
                      onClick={() => setPackageId(pkg.id)}
                      aria-pressed={packageId === pkg.id}
                      className={cn(
                        "press w-full rounded-2xl border p-4 text-left",
                        packageId === pkg.id
                          ? "border-accent bg-accent-soft"
                          : "border-line bg-surface hover:border-foreground/40",
                      )}
                    >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-base font-semibold">{pkg.name}</p>
                        {pkg.description && <p className="mt-0.5 text-xs text-muted">{pkg.description}</p>}
                        <p className="mt-1 text-xs text-muted">{formatDuration(pkg.durationMinutes)}</p>
                      </div>
                      <span className="shrink-0 text-right">
                        <span className="block text-sm font-semibold tabular-nums">
                          {formatMoney(pkg.price)}
                        </span>
                        {pkg.minQuantity > 1 && (
                          /* A caterer's floor: GH₵45 a plate is only an offer
                             alongside "minimum 50". */
                          <span className="block text-xs text-muted">
                            each, min {pkg.minQuantity}
                          </span>
                        )}
                      </span>
                    </div>
                    {pkg.inclusions.length > 0 && (
                      /* What the customer actually reads. The price says how
                         much; this says what for. */
                      <ul className="mt-2.5 space-y-1 border-t border-line pt-2.5">
                        {pkg.inclusions.map((item) => (
                          <li key={item} className="flex items-start gap-2 text-xs text-muted">
                            <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
                            {item}
                          </li>
                        ))}
                      </ul>
                    )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {service.addons.length > 0 && (
            <section className="mt-12">
              <h2 className="text-sm font-semibold">Optional extras</h2>
              <ul className="mt-3 space-y-2">
                {service.addons.map((addon) => (
                  <li key={addon.id} className="flex items-start justify-between gap-4 rounded-2xl border border-line bg-surface p-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{addon.name}</p>
                      {addon.description && <p className="mt-0.5 text-xs text-muted">{addon.description}</p>}
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">+{formatMoney(addon.price)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(service.requirementsNote || service.cancellationPolicy || cancelTerms) && (
            <section className="mt-12 space-y-5">
              {service.requirementsNote && (
                <div>
                  <h2 className="text-sm font-semibold">What the provider needs from you</h2>
                  <p className="mt-1.5 text-sm leading-6 text-muted">{service.requirementsNote}</p>
                </div>
              )}
              {(service.cancellationPolicy || cancelTerms) && (
                <div>
                  <h2 className="text-sm font-semibold">Cancellation</h2>
                  {/* D23: the terms the refund actually follows, in plain words. */}
                  {cancelTerms && <p className="mt-1.5 text-sm font-medium leading-6">{cancelTerms}</p>}
                  {service.cancellationPolicy && (
                    <p className="mt-1.5 text-sm leading-6 text-muted">{service.cancellationPolicy}</p>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Last in the column on purpose: the rating badge at the top makes
              a claim, and this is where someone who wants to check it lands
              after reading what the work actually involves. */}
          <ServiceReviews
            serviceId={service.id}
            rating={service.rating}
            reviewCount={service.reviewCount}
          />
        </div>

        {/* min-w-0: a grid item defaults to min-width:auto, so it refuses to
            shrink below its widest content. The booking panel's date strip is
            an overflow-x-auto row, and without this the aside grew to the
            strip's full intrinsic width and took the whole page with it --
            96px of horizontal scroll on a phone. */}
        {/* One card, not three.
            The rail used to stack a booking panel, a separate price card and
            a provider card -- so the price arrived *below* "Request and pay",
            after the decision it was meant to inform, and three bordered
            boxes competed for the same glance. Price leads, the booking
            follows it, and the provider moved into the main column where
            "who is this person" belongs. */}
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="border-b border-line p-5">
              <p className="text-3xl font-bold tracking-tight tabular-nums">
                {formatServicePrice(service)}
              </p>
              <p className="mt-1 text-xs text-muted">
                {service.pricingModel === "quote"
                  ? "The provider will send you a quote."
                  : service.paymentTiming === "on_completion"
                    ? "Paid once the work is done."
                    : "Held by ODOS until you confirm the work is done."}
              </p>

              {(service.leadTimeHours > 0 || service.serviceAreas.length > 0) && (
                <dl className="mt-4 space-y-1.5 text-sm">
                  {service.leadTimeHours > 0 && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">Earliest start</dt>
                      <dd>{service.leadTimeHours}h notice</dd>
                    </div>
                  )}
                  {service.serviceAreas.length > 0 && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">Covers</dt>
                      <dd className="text-right">{service.serviceAreas.join(", ")}</dd>
                    </div>
                  )}
                </dl>
              )}
            </div>

            {bookable && (
              <div className="p-5">
                <BookingPanel
                  service={service}
                  packageId={packageId}
                  onPackageChange={setPackageId}
                />
              </div>
            )}

            <div className="border-t border-line p-5">
              {byQuotation ? (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  onClick={() => setRequestingQuote(true)}
                >
                  <FileText className="size-4" aria-hidden />
                  Request a quote
                </Button>
              ) : null}

              {/* An enquiry, not the bare chat.
                  This linked straight into the store's chat thread, which
                  tracked nothing, reached no enquiry queue, and gave the
                  provider no way to answer with a price. The same form the
                  quote-first services use works here: a brief, photographs,
                  a place, a date, and optionally a budget and the tier they
                  were looking at. */}
              <Button
                type="button"
                variant={bookable || byQuotation ? "outline" : "primary"}
                size="lg"
                className={cn("w-full", byQuotation && "mt-2")}
                onClick={() => setRequestingQuote(true)}
              >
                <MessageSquare className="size-4" aria-hidden />
                {bookable ? "Ask before you book" : "Message the provider"}
              </Button>
              {store && (
                <ButtonLink
                  href={`/stores/${store.slug}/chat?service=${encodeURIComponent(service.id)}`}
                  variant="ghost"
                  size="sm"
                  className="mt-1 w-full"
                >
                  Or just send a message
                </ButtonLink>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Mounted for every listing now. Asking a question is not the same act
          as booking, so `bookingType` should not decide whether a customer
          may enquire -- it decides how the work is bought. */}
      {(
        <RequestQuoteDialog
          service={service}
          open={requestingQuote}
          onClose={() => setRequestingQuote(false)}
        />
      )}
    </Container>
  );
}
