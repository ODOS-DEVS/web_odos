"use client";

import Link from "next/link";
import {
  Briefcase,
  Car,
  GraduationCap,
  HeartPulse,
  Laptop,
  type LucideIcon,
  Scissors,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
  Wrench,
} from "lucide-react";
import { ServiceCard } from "@/components/services/service-card";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { useServiceCategories, useServices } from "@/hooks/use-services";
import { HOME_SERVICES_QUERY, shelfCount } from "@/libs/home-rows";

/** A recognisable mark per trade; the categories carry no artwork of their own. */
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

const BOOKING_STEPS = [
  { title: "Pick a pro", body: "Compare their past work, packages and reviews." },
  { title: "Book and pay", body: "ODOS holds the money while the job is done." },
  { title: "Confirm it’s done", body: "Only then is the provider paid." },
];

/**
 * A taste of ODOS services on the home page: the trades on offer, a few live
 * listings, and the one promise that makes booking a stranger feel safe.
 *
 * It shows only what exists. With no published services the section is not
 * rendered at all; with fewer than four, the cards that exist sit beside a
 * short "how booking works" panel instead of empty slots.
 */
export function HomeServices({
  title,
  subtitle,
  limit,
}: {
  title?: string | null;
  subtitle?: string | null;
  limit?: number | null;
} = {}) {
  const services = useServices(HOME_SERVICES_QUERY);
  const categories = useServiceCategories();

  const all = services.data ?? [];
  if (services.isError || (!services.isPending && all.length === 0)) return null;

  const shown = all.slice(0, shelfCount(all.length, limit));
  const trades = (categories.data ?? []).filter((category) => !category.parentId).slice(0, 8);
  // A full row needs four cards; with fewer, the steps panel takes the space.
  const withSteps = !services.isPending && shown.length < 4;

  return (
    <section aria-labelledby="home-services-heading" className="mt-24">
      <Container>
        <div className="overflow-hidden rounded-[2rem] border border-line bg-surface">
          <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)] lg:gap-12 lg:p-12">
            <div className="flex flex-col">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                <ShieldCheck className="size-3.5" aria-hidden />
                Paid only when the job is done
              </span>
              <h2
                id="home-services-heading"
                className="mt-5 text-3xl font-bold tracking-[-0.035em] text-balance sm:text-4xl"
              >
                {title ?? "Need a hand? Book a pro."}
              </h2>
              <p className="mt-3 max-w-md text-[0.95rem] leading-7 text-muted text-pretty">
                {subtitle ??
                  "Verified local providers for repairs, events, beauty, lessons and more, booked and paid for through ODOS."}
              </p>

              {trades.length > 0 && (
                <ul className="mt-7 flex flex-wrap gap-2" aria-label="Services on offer">
                  {trades.map((trade) => {
                    const Icon = TRADE_ICONS[trade.slug] ?? Briefcase;
                    return (
                      <li key={trade.id}>
                        <Link
                          href={`/services?category=${encodeURIComponent(trade.id)}`}
                          className="press inline-flex items-center gap-2 rounded-full border border-line bg-background px-3.5 py-2 text-[13px] font-medium transition-colors hover:border-foreground/40"
                        >
                          <Icon className="size-4 text-accent" aria-hidden />
                          {trade.title}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="mt-8 lg:mt-auto lg:pt-8">
                <ButtonLink href="/services">Explore services</ButtonLink>
              </div>
            </div>

            <div className="grid content-start gap-x-5 gap-y-8 sm:grid-cols-2">
              {services.isPending
                ? Array.from({ length: 4 }, (_, index) => (
                    <div key={index} aria-hidden className="animate-pulse">
                      <div className="aspect-[4/3] rounded-2xl bg-surface-muted" />
                      <div className="mt-3 h-4 w-3/4 rounded-full bg-surface-muted" />
                      <div className="mt-2 h-3 w-1/2 rounded-full bg-surface-muted" />
                    </div>
                  ))
                : shown.map((service) => (
                    <ServiceCard
                      key={service.id}
                      service={service}
                      sizes="(min-width:1024px) 26vw, (min-width:640px) 45vw, 90vw"
                    />
                  ))}

              {withSteps && (
                <div
                  className={
                    shown.length % 2 === 0
                      ? "rounded-3xl bg-surface-muted/70 p-6 sm:col-span-2"
                      : "rounded-3xl bg-surface-muted/70 p-6"
                  }
                >
                  <h3 className="text-base font-bold tracking-[-0.02em]">How booking works</h3>
                  <ol className="mt-5 space-y-5">
                    {BOOKING_STEPS.map((step, index) => (
                      <li key={step.title} className="flex gap-3.5">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-foreground text-xs font-bold text-background tabular-nums">
                          {index + 1}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold">{step.title}</span>
                          <span className="mt-0.5 block text-[13px] leading-5 text-muted">{step.body}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
