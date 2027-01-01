"use client";

import { useEffect, useRef, useState } from "react";
import { Clock, FileText, MessageSquare, Star, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/libs/cn";
import { formatDuration } from "@/libs/service-duration";
import { formatMoney } from "@/libs/format";
import { BookingPanel } from "./booking-panel";
import { PackagePlans } from "./package-plans";
import { ProviderHero } from "./provider-hero";
import { WorkGallery, buildGalleryItems } from "./work-gallery";
import {
  AtAGlance,
  HowBookingWorks,
  MeetProvider,
  MoreFromProvider,
  SectionTabs,
  type PageSection,
} from "./service-sections";
import { ReportButton } from "@/components/safety/report-button";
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
  const bookingCard = useRef<HTMLElement>(null);
  const { data: service, isPending, isError } = useService(id);
  // True once the reader has scrolled past the booking card: the tabs and the
  // phone bar then offer a way back to it.
  const [pastBooking, setPastBooking] = useState(false);
  const loaded = Boolean(service);
  useEffect(() => {
    const node = bookingCard.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      setPastBooking(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [loaded]);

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
  const chosen = service.packages.find((p) => p.id === packageId) ?? null;

  const galleryItems = buildGalleryItems(
    service.projects,
    [
      ...service.portfolio,
      ...service.images.map((url) => ({ url, caption: null })),
    ],
    service.title,
  );
  const providerName = store?.name ?? service.providerName ?? "this provider";
  const choosePackage = (id: string) => {
    setPackageId(id);
    // Beside the plans on a wide screen; below them on a narrow one.
    if (!window.matchMedia("(min-width: 1024px)").matches) {
      bookingCard.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const sections: PageSection[] = [
    { id: "overview", label: "Overview" },
    ...(galleryItems.length > 0 ? [{ id: "work", label: "Work", count: galleryItems.length }] : []),
    ...(service.packages.some((p) => p.isActive)
      ? [{ id: "service-packages", label: "Packages", count: service.packages.filter((p) => p.isActive).length }]
      : []),
    ...(store ? [{ id: "provider", label: "About them" }] : []),
    ...(service.reviewCount > 0 ? [{ id: "reviews", label: "Reviews", count: service.reviewCount }] : []),
  ];
  const priceLabel = chosen ? `${chosen.name} · ${formatMoney(chosen.price)}` : formatServicePrice(service);
  const bookingAction = bookable ? "Book now" : "Request a quote";
  const goToBooking = () =>
    bookable
      ? bookingCard.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      : setRequestingQuote(true);

  return (
    <>
    <ProviderHero service={service} />
    {/* A direct child of the page, not wrapped: a sticky element only sticks
        within its parent, and a wrapper its own height pins it nowhere. */}
    <SectionTabs
      className="mt-8 sm:mt-10"
      sections={sections}
      showBooking={pastBooking}
      price={priceLabel}
      action={bookingAction}
      onAction={goToBooking}
    />
    <Container className="pt-6 pb-16 sm:pt-12">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:gap-14">
        <div id="overview" className="min-w-0 scroll-mt-20">
          <div className="flex flex-wrap items-center gap-2">
            {service.bookingType === "instant" ? (
              <Badge tone="success">Book instantly</Badge>
            ) : byQuotation ? (
              <Badge tone="neutral">Quote first</Badge>
            ) : (
              <Badge tone="neutral">By request</Badge>
            )}
            {service.durationMinutes && (
              <Badge tone="neutral">
                <Clock className="size-3.5" aria-hidden />
                {formatDuration(service.durationMinutes)}
              </Badge>
            )}
            {service.rating !== null && service.reviewCount > 0 && (
              <Badge tone="neutral">
                <Star className="size-3.5 fill-current text-warning" aria-hidden />
                {service.rating.toFixed(1)} for this service
              </Badge>
            )}
          </div>

          <h1 className="mt-4 text-[1.75rem] leading-tight font-bold tracking-tight text-balance break-words sm:text-4xl lg:text-5xl">{service.title}</h1>
          {service.summary && (
            <p className="mt-3 max-w-prose text-base leading-7 text-muted sm:text-lg sm:leading-8">{service.summary}</p>
          )}

          <div className="mt-8">
            <AtAGlance service={service} />
          </div>

          {service.description && (
            <div className="mt-8">
              <h2 className="text-lg font-semibold tracking-tight">About this service</h2>
              <p className="mt-3 max-w-prose text-[0.975rem] leading-7 break-words whitespace-pre-line text-muted sm:leading-8">{service.description}</p>
            </div>
          )}

          {service.packages.some((p) => p.isActive) && (
            <div className="mt-12">
              <PackagePlans packages={service.packages} selectedId={packageId} onChoose={choosePackage} />
            </div>
          )}

          <div className="mt-12">
            <HowBookingWorks service={service} providerName={providerName} />
          </div>

          {service.addons.length > 0 && (
            <section className="mt-12">
              <h2 className="text-sm font-semibold">Optional extras</h2>
              <ul className="mt-3 space-y-2">
                {service.addons.map((addon) => (
                  <li key={addon.id} className="flex items-start justify-between gap-4 rounded-xl border border-line bg-surface p-4">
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
        <aside id="book" ref={bookingCard} className="min-w-0 scroll-mt-20 lg:sticky lg:top-[4.5rem] lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="border-b border-line p-5">
              <p className="text-3xl font-bold tracking-tight break-words tabular-nums">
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

      {galleryItems.length > 0 && (
        <div className="mt-20 sm:mt-28">
          <WorkGallery items={galleryItems} providerName={providerName} />
        </div>
      )}

      <div className="mt-20 empty:hidden sm:mt-28">
        <MeetProvider service={service} />
      </div>

      <div id="reviews" className="mt-16 max-w-3xl scroll-mt-20 empty:hidden sm:mt-20">
        <ServiceReviews
          serviceId={service.id}
          rating={service.rating}
          reviewCount={service.reviewCount}
        />
      </div>

      <ReportButton target="service" targetId={service.id} className="mt-8" />

      <div className="mt-20 empty:hidden sm:mt-28">
        <MoreFromProvider service={service} />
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
    <StickyBookBar
      visible={pastBooking}
      label={priceLabel}
      title={service.title}
      action={bookingAction}
      onAction={goToBooking}
      hidden={requestingQuote}
    />
    </>
  );
}

/**
 * A slim bar that follows the reader once the booking card is out of sight,
 * so the gallery and the packages below are never a dead end.
 */
function StickyBookBar({
  visible,
  label,
  title,
  action,
  onAction,
  hidden,
}: {
  visible: boolean;
  label: string;
  title: string;
  action: string;
  onAction: () => void;
  hidden: boolean;
}) {
  const showing = visible && !hidden;
  // While the bar shows, the Help launcher rises above it (see .support-dock
  // in globals.css) and the end of the page gets room to scroll clear of it.
  useEffect(() => {
    if (!showing) return;
    const root = document.documentElement;
    root.style.setProperty("--sticky-cta-h", "4.5rem");
    root.style.setProperty("--sticky-cta-h-md", "4.5rem");
    return () => {
      root.style.removeProperty("--sticky-cta-h");
      root.style.removeProperty("--sticky-cta-h-md");
    };
  }, [showing]);

  return (
    <div
      aria-hidden={!showing}
      className={cn(
        "fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl lg:hidden transition-all duration-300 ease-[var(--ease-snap)] sm:bottom-5 motion-reduce:transition-none",
        visible && !hidden ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
      )}
    >
      <div className="flex items-center gap-3 rounded-full border border-line bg-surface/95 py-1.5 pr-1.5 pl-5 shadow-xl backdrop-blur-xl">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-muted">{title}</p>
          <p className="truncate text-sm font-semibold tabular-nums">{label}</p>
        </div>
        <Button type="button" size="sm" variant="primary" className="shrink-0 rounded-full px-5" onClick={onAction} tabIndex={visible ? 0 : -1}>
          {action}
        </Button>
      </div>
    </div>
  );
}
