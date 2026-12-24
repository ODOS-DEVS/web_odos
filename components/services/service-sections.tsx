"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Clock,
  MapPin,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Media } from "@/components/ui/media";
import { cn } from "@/libs/cn";
import { formatDuration } from "@/libs/service-duration";
import { useServices } from "@/hooks/use-services";
import type { ServiceDetail } from "@/types/services";
import { ServiceCard } from "./service-card";

/* ------------------------------------------------------------------------ */
/* Section tabs                                                              */
/* ------------------------------------------------------------------------ */

export type PageSection = { id: string; label: string; count?: number };

/**
 * Tabs that follow the page: they stick under the site header, mark the
 * section being read, and, once the booking card has scrolled away, carry
 * the price and a way back to it.
 */
export function SectionTabs({
  className,
  sections,
  showBooking,
  price,
  action,
  onAction,
}: {
  className?: string;
  sections: PageSection[];
  showBooking: boolean;
  price: string;
  action: string;
  onAction: () => void;
}) {
  const [active, setActive] = useState(sections[0]?.id ?? "");

  useEffect(() => {
    const nodes = sections
      .map((section) => document.getElementById(section.id))
      .filter((node): node is HTMLElement => Boolean(node));
    if (nodes.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length > 0) setActive(visible[0].target.id);
      },
      // A section counts as "being read" when it crosses the upper third.
      { rootMargin: "-30% 0px -60% 0px" },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav
      aria-label="On this page"
      className={cn(
        // The site header scrolls away, so the tabs take the very top.
        "sticky top-0 z-30 border-b border-line bg-background/85 backdrop-blur-xl backdrop-saturate-150 short:static",
        className,
      )}
    >
      <Container className="flex h-14 items-center gap-4">
        <ul className="no-scrollbar -ml-4 flex min-w-0 flex-1 gap-1 overflow-x-auto overscroll-x-contain pl-1 sm:-mx-1 sm:px-1">
          {sections.map((section) => {
            const current = section.id === active;
            return (
              <li key={section.id} className="shrink-0">
                <a
                  href={`#${section.id}`}
                  aria-current={current ? "location" : undefined}
                  className={cn(
                    "relative inline-flex h-14 items-center gap-1.5 px-3 text-sm font-medium outline-none transition-colors focus-visible:bg-surface-muted focus-visible:text-accent",
                    current ? "text-foreground" : "text-muted hover:text-foreground",
                  )}
                >
                  {section.label}
                  {section.count ? (
                    <span className="rounded-full bg-surface-muted px-1.5 text-xs tabular-nums text-muted">
                      {section.count}
                    </span>
                  ) : null}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent transition-transform duration-300 ease-[var(--ease-snap)] motion-reduce:transition-none",
                      current ? "scale-x-100" : "scale-x-0",
                    )}
                  />
                </a>
              </li>
            );
          })}
        </ul>
        <div
          className={cn(
            "hidden shrink-0 items-center gap-3 transition-opacity duration-300 lg:flex",
            showBooking ? "opacity-100" : "pointer-events-none opacity-0",
          )}
          aria-hidden={!showBooking}
        >
          <span className="text-sm font-semibold tabular-nums">{price}</span>
          <Button type="button" size="sm" variant="primary" className="rounded-full px-5" onClick={onAction} tabIndex={showBooking ? 0 : -1}>
            {action}
          </Button>
        </div>
      </Container>
    </nav>
  );
}

/* ------------------------------------------------------------------------ */
/* At a glance                                                               */
/* ------------------------------------------------------------------------ */

const PLACE: Record<string, string> = {
  customer: "They come to you",
  provider: "You visit them",
  remote: "Done online",
  agreed: "Place agreed between you",
};

function noticeText(hours: number): string {
  if (hours <= 0) return "Book for today";
  if (hours < 24) return `${hours}h notice is enough`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"}' notice`;
}

/** The four questions everyone asks before booking, answered in one row. */
export function AtAGlance({ service }: { service: ServiceDetail }) {
  const places = service.locationModes.map((mode) => PLACE[mode]).filter(Boolean);
  const hasTerms = service.cancellationFreeHours !== null || service.cancellationFeePercent !== null;
  const held = service.paymentTiming === "upfront";
  const tiles = [
    (places.length > 0 || service.serviceAreas.length > 0) && {
      icon: MapPin,
      title: "Where",
      text: places.length > 0 ? places.slice(0, 2).map((p, i) => (i === 0 ? p : p.charAt(0).toLowerCase() + p.slice(1))).join(", or ") : `Covers ${service.serviceAreas.slice(0, 2).join(", ")}`,
      more:
        places.length > 0 && service.serviceAreas.length > 0
          ? `Covers ${service.serviceAreas.slice(0, 3).join(", ")}`
          : null,
    },
    service.durationMinutes && {
      icon: Clock,
      title: "How long",
      text: formatDuration(service.durationMinutes),
      more: service.packages.length > 1 ? "Varies by package" : null,
    },
    {
      icon: CalendarClock,
      title: "Earliest start",
      text: noticeText(service.leadTimeHours),
      more: `Book up to ${service.maxAdvanceDays} days ahead`,
    },
    {
      icon: RotateCcw,
      title: "If plans change",
      text: hasTerms
        ? `Free to cancel until ${service.cancellationFreeHours ?? 0}h before`
        : "Full refund if you cancel",
      more: hasTerms && service.cancellationFeePercent
        ? `After that, ${100 - service.cancellationFeePercent}% back`
        : null,
    },
    {
      icon: ShieldCheck,
      title: "Payment",
      text: held ? "Held by ODOS until you're happy" : "Nothing to pay upfront",
      more: held ? "The provider is paid when you confirm" : null,
    },
  ]
    .filter(Boolean)
    .slice(0, 4) as { icon: typeof MapPin; title: string; text: string; more: string | null }[];

  const columns = tiles.length === 4 ? "xl:grid-cols-4" : tiles.length === 3 ? "sm:grid-cols-3" : "";

  return (
    <ul className={cn("grid grid-cols-2 gap-3", columns)} aria-label="At a glance">
      {tiles.map(({ icon: Icon, title, text, more }) => (
        <li key={title} className="rounded-2xl border border-line bg-surface p-4">
          <span className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent">
            <Icon className="size-[1.1rem]" aria-hidden />
          </span>
          <p className="mt-3 text-xs text-muted">{title}</p>
          <p className="mt-0.5 text-sm font-semibold leading-snug">{text}</p>
          {more && <p className="mt-1 text-xs leading-5 text-muted">{more}</p>}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------------ */
/* How booking works                                                         */
/* ------------------------------------------------------------------------ */

/**
 * The real sequence for this listing's booking type, with where the money
 * sits at each point. Numbered because it is a sequence.
 */
export function HowBookingWorks({ service, providerName }: { service: ServiceDetail; providerName: string }) {
  const held = service.paymentTiming === "upfront";
  const steps =
    service.bookingType === "quote" || service.bookingType === "consultation"
      ? [
          ["Describe the job", "Photos, the place and when. It's free to ask."],
          [`${providerName} sends a quote`, "A fixed price for exactly what you asked for."],
          [held ? "Accept and pay" : "Accept the quote", held ? "ODOS holds the money, not the provider." : "Nothing is charged upfront."],
          ["Confirm it's done", held ? "Only then is the provider paid." : "Then leave a review."],
        ]
      : service.bookingType === "instant"
        ? [
            ["Pick a package and time", "Free slots only, so it's booked straight away."],
            [held ? "Pay securely" : "Book", held ? "ODOS holds the money, not the provider." : "Nothing is charged upfront."],
            ["The work gets done", "Message them any time in between."],
            ["Confirm it's done", held ? "Only then is the provider paid." : "Then leave a review."],
          ]
        : [
            ["Send a request", "Pick a package and a preferred day."],
            [`${providerName} confirms`, "Usually with a time that suits you both."],
            [held ? "Pay securely" : "Get it booked", held ? "ODOS holds the money, not the provider." : "Nothing is charged upfront."],
            ["Confirm it's done", held ? "Only then is the provider paid." : "Then leave a review."],
          ];

  return (
    <section aria-labelledby="how-heading" className="rounded-2xl bg-surface-muted p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="how-heading" className="text-xl font-bold tracking-tight">
          How booking works
        </h2>
        {held && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-xs font-semibold text-success">
            <ShieldCheck className="size-3.5" aria-hidden />
            Your money is protected
          </span>
        )}
      </div>
      <ol className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4">
        {steps.map(([title, text], index) => (
          <li key={title} className="relative">
            <div className="flex items-center gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-sm font-bold text-background tabular-nums">
                {index + 1}
              </span>
              {index < steps.length - 1 && (
                <span aria-hidden className="hidden h-px flex-1 bg-line xl:block" />
              )}
            </div>
            <p className="mt-3 text-sm font-semibold">{title}</p>
            <p className="mt-1 text-sm leading-6 text-muted">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Meet the provider                                                         */
/* ------------------------------------------------------------------------ */

export function MeetProvider({ service }: { service: ServiceDetail }) {
  const provider = service.provider;
  if (!provider) return null;
  const verified = provider.verification === "verified";
  const since = provider.memberSince ? new Date(provider.memberSince) : null;
  const sinceText =
    since && !Number.isNaN(since.getTime())
      ? since.toLocaleDateString("en-GB", { month: "long", year: "numeric" })
      : null;

  return (
    <section id="provider" aria-labelledby="provider-heading" className="scroll-mt-20">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 rounded-2xl border border-line bg-surface p-6 sm:p-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-14">
        <div>
          <div className="flex items-center gap-4">
            <Media src={provider.logoUrl} name={provider.name} sizes="72px" className="size-16 shrink-0 rounded-2xl sm:size-18" />
            <div className="min-w-0">
              <h2 id="provider-heading" className="flex items-center gap-2 text-2xl font-bold tracking-tight">
                <span className="truncate">Meet {provider.name}</span>
                {verified && <BadgeCheck className="size-6 shrink-0 fill-accent text-background" aria-label="Verified" />}
              </h2>
              {provider.headline && <p className="mt-0.5 text-sm text-muted">{provider.headline}</p>}
            </div>
          </div>
          <p className="mt-6 max-w-prose text-[0.975rem] leading-8 whitespace-pre-line text-muted">
            {provider.bio ??
              `${provider.name} offers ${service.title} on ODOS${provider.city ? ` from ${provider.city}` : ""}. Ask them anything before you book. Messages are free.`}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              href={`/stores/${provider.slug}/services`}
              className="press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold hover:border-foreground/40"
            >
              Visit their page
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>

        <dl className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-6 border-t border-line pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-14">
          {provider.credentials.length > 0 && (
            <div>
              <dt className="text-sm font-semibold">Qualifications</dt>
              <dd className="mt-2.5">
                <ul className="space-y-2 text-sm">
                  {provider.credentials.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <BadgeCheck className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
          {provider.serviceAreas.length > 0 && (
            <div>
              <dt className="text-sm font-semibold">Works across</dt>
              <dd className="mt-2.5 flex flex-wrap gap-1.5">
                {provider.serviceAreas.map((area) => (
                  <span key={area} className="max-w-full rounded-full bg-surface-muted px-3 py-1 text-xs break-words">
                    {area}
                  </span>
                ))}
              </dd>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4 [&>div]:min-w-0 [&_dd]:break-words">
            {provider.yearsExperience ? (
              <div>
                <dt className="text-xs text-muted">In the trade</dt>
                <dd className="mt-0.5 text-sm font-semibold">
                  {provider.yearsExperience} year{provider.yearsExperience === 1 ? "" : "s"}
                </dd>
              </div>
            ) : null}
            {sinceText && (
              <div>
                <dt className="text-xs text-muted">On ODOS since</dt>
                <dd className="mt-0.5 text-sm font-semibold">{sinceText}</dd>
              </div>
            )}
            {provider.completedJobs ? (
              <div>
                <dt className="text-xs text-muted">Jobs completed</dt>
                <dd className="mt-0.5 text-sm font-semibold tabular-nums">{provider.completedJobs}</dd>
              </div>
            ) : null}
            {verified && (
              <div>
                <dt className="text-xs text-muted">Credentials</dt>
                <dd className="mt-0.5 text-sm font-semibold">Checked by ODOS</dd>
              </div>
            )}
          </div>
        </dl>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* More from this provider                                                   */
/* ------------------------------------------------------------------------ */

export function MoreFromProvider({ service }: { service: ServiceDetail }) {
  const provider = service.provider;
  const { data } = useServices(provider ? { store_id: provider.storeId, limit: 12 } : { limit: 0 });
  const others = (data ?? []).filter((item) => item.id !== service.id).slice(0, 8);
  if (!provider || others.length === 0) return null;

  return (
    <section aria-labelledby="more-heading">
      <div className="flex items-end justify-between gap-4">
        <h2 id="more-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
          More from {provider.name}
        </h2>
        <Link href={`/stores/${provider.slug}/services`} className="shrink-0 text-sm font-semibold hover:text-accent">
          See all
        </Link>
      </div>
      <ul className="no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {others.map((item) => (
          <li key={item.id} className="w-[17rem] shrink-0 snap-start sm:w-[19rem]">
            <ServiceCard service={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}
