"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Clock, FileText, MessageSquare, Star, Wrench } from "lucide-react";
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
import { ProviderCard } from "./provider-card";
import { useService } from "@/hooks/use-services";
import { useStores } from "@/hooks/use-catalog";
import { formatServicePrice } from "./services-view";

/** One service, its provider, and how to get in touch. */
export function ServiceDetailView({ id }: { id: string }) {
  // Which package the customer has chosen. Held here rather than in the
  // booking panel because the choice is made in the main column, where
  // there is room to show what each one includes.
  const [packageId, setPackageId] = useState<string | null>(null);
  const { data: service, isPending, isError } = useService(id);
  const stores = useStores();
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
          title="Service not available"
          description="This service isn't listed right now. It may have been unpublished, or the services marketplace isn't open yet."
          action={<ButtonLink href="/services">All services</ButtonLink>}
        />
      </Container>
    );
  }

  const store = stores.data?.find((s) => s.id === service.storeId);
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
          <Media
            src={gallery[0] ?? null}
            name={service.title}
            sizes="(min-width:1024px) 60vw, 100vw"
            className="aspect-[16/10] w-full rounded-2xl"
          />

          {gallery.length > 1 && (
            <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1">
              {gallery.slice(1).map((url) => (
                <Media key={url} src={url} name={service.title} sizes="120px" className="size-24 shrink-0 rounded-xl" />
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

          {service.description && (
            <div className="mt-6">
              <h2 className="text-sm font-semibold">About this service</h2>
              <p className="mt-2 text-sm leading-7 whitespace-pre-line text-muted">{service.description}</p>
            </div>
          )}

          {service.packages.length > 0 && (
            <section className="mt-8">
              <h2 className="text-sm font-semibold">Choose what you want</h2>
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
                        <p className="text-sm font-medium">{pkg.name}</p>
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
            <section className="mt-8">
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

          {(service.requirementsNote || service.cancellationPolicy) && (
            <section className="mt-8 space-y-4">
              {service.requirementsNote && (
                <div>
                  <h2 className="text-sm font-semibold">What the provider needs from you</h2>
                  <p className="mt-1.5 text-sm leading-6 text-muted">{service.requirementsNote}</p>
                </div>
              )}
              {service.cancellationPolicy && (
                <div>
                  <h2 className="text-sm font-semibold">Cancellation</h2>
                  <p className="mt-1.5 text-sm leading-6 text-muted">{service.cancellationPolicy}</p>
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
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
          {bookable && (
            <BookingPanel
              service={service}
              packageId={packageId}
              onPackageChange={setPackageId}
            />
          )}

          <div className="rounded-2xl border border-line bg-surface p-5">
            <p className="text-2xl font-bold">{formatServicePrice(service)}</p>
            <p className="mt-1 text-xs text-muted">
              {service.pricingModel === "quote"
                ? "The provider will send you a quote."
                : service.paymentTiming === "on_completion"
                  ? "Paid once the work is done."
                  : "Payment is arranged at booking."}
            </p>

            <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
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
              {service.locationModes.length > 0 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Where</dt>
                  <dd className="text-right">{service.locationModes.map((m) => m.replace(/_/g, " ")).join(", ")}</dd>
                </div>
              )}
            </dl>

            {/* A quote-priced service goes through the real quotation flow, which
                produces a tracked price the customer can accept into a booking.
                It used to open the vendor chat, which loses the reference, the
                expiry and the accepted amount. Everything else still just
                messages the provider. */}
            {byQuotation ? (
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="mt-4 w-full"
                onClick={() => setRequestingQuote(true)}
              >
                <FileText className="size-4" aria-hidden />
                Request a quote
              </Button>
            ) : store ? (
              <ButtonLink
                href={`/stores/${store.slug}/chat?service=${encodeURIComponent(service.id)}`}
                variant={bookable ? "outline" : "primary"}
                size="lg"
                className="mt-4 w-full"
              >
                <MessageSquare className="size-4" aria-hidden />
                Message the provider
              </ButtonLink>
            ) : (
              <p className="mt-4 rounded-xl bg-surface-muted p-3 text-xs text-muted">
                Provider contact details are loading.
              </p>
            )}

            {byQuotation && store && (
              <ButtonLink
                href={`/stores/${store.slug}/chat?service=${encodeURIComponent(service.id)}`}
                variant="outline"
                size="lg"
                className="mt-2 w-full"
              >
                <MessageSquare className="size-4" aria-hidden />
                Ask a question first
              </ButtonLink>
            )}
          </div>

          {store && <ProviderCard store={store} />}

        </aside>
      </div>

      {byQuotation && (
        <RequestQuoteDialog
          service={service}
          open={requestingQuote}
          onClose={() => setRequestingQuote(false)}
        />
      )}
    </Container>
  );
}
