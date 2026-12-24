"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BadgeCheck, MapPin, Star, Store as StoreIcon, Users, Wrench } from "lucide-react";
import { formatServicePrice } from "@/components/services/services-view";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { cn } from "@/libs/cn";
import { formatDuration } from "@/libs/service-duration";
import { useStoreBySlug } from "@/hooks/use-catalog";
import { usePublicTeam, useServiceCategories, useServices } from "@/hooks/use-services";
import type { ServiceSummary } from "@/types/services";

const LOCATION_LABEL: Record<string, string> = {
  customer: "Comes to you",
  provider: "At their place",
  remote: "Online",
  agreed: "Agreed with you",
};

/**
 * What this offer asks the customer to do next.
 *
 * Three shapes, and they are genuinely different commitments: holding a slot
 * outright, asking a provider to accept a date, or asking to be quoted at
 * all. Saying which before the click is what stops "Book" meaning three
 * things on one page.
 */
function actionFor(service: ServiceSummary): string {
  if (service.bookingType === "instant") return "Book a slot";
  if (service.bookingType === "quote" || service.bookingType === "consultation") {
    return "Ask for a quote";
  }
  return "Request a date";
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="mb-5 text-lg font-semibold tracking-tight sm:text-xl">{children}</h2>;
}

/**
 * A business's services, as their own page.
 *
 * One business, two faces. The shop stays at `/stores/[slug]`; this is the
 * same identity — same header, same verification — presented for the work
 * rather than the shelf.
 *
 * It is a page rather than a tab because of how this market sells: people
 * share links in WhatsApp. A painter wants to paste one address into a group
 * chat and have it be *about painting*, not a phone-case shop with a services
 * tab the recipient has to find.
 *
 * The order answers a customer's questions as they occur: who are you, what
 * work do you do, show me you have done it, what does it cost, where do you
 * go, who turns up.
 */
export function StoreServicesView({ slug }: { slug: string }) {
  const { data: store, isPending, isError, error, refetch } = useStoreBySlug(slug);
  const services = useServices(store?.id ? { store_id: store.id } : {});
  const team = usePublicTeam(store?.id ?? "");
  const categories = useServiceCategories();

  if (isError) {
    return (
      <Container className="py-12">
        <QueryError error={error} onRetry={() => refetch()} title="We couldn't load this business" />
      </Container>
    );
  }

  if (isPending || !store) {
    return (
      <Container className="py-12">
        <div className="h-64 animate-pulse rounded-2xl bg-surface-muted" aria-busy="true" />
      </Container>
    );
  }

  // A shop that does not offer services has no services face. Rendering an
  // empty one would invent a side of the business that does not exist.
  if (!store.offerings.includes("services")) notFound();

  const rows = services.data ?? [];
  const sellsProducts = store.offerings.includes("products");
  const verified = store.providerVerification === "verified";

  // The trades they actually list in, read off their own listings rather
  // than from anything they typed about themselves.
  const categoryById = new Map((categories.data ?? []).map((c) => [c.id, c.title]));
  const trades = [
    ...new Set(
      rows
        .map((service) => (service.categoryId ? categoryById.get(service.categoryId) : null))
        .filter((title): title is string => Boolean(title)),
    ),
  ];

  // Their application photographs and their listing photographs are both
  // pictures of their work; showing one and hiding the other left pages
  // looking emptier than the business is.
  const portfolio = [
    ...store.providerPortfolioUrls,
    ...rows.map((service) => service.imageUrl).filter((url): url is string => Boolean(url)),
  ];
  const shown = portfolio.slice(0, 4);
  const extra = portfolio.length - shown.length;

  const where = (service: ServiceSummary) =>
    service.locationModes.map((mode) => LOCATION_LABEL[mode]).filter(Boolean)[0];

  return (
    <Container className="py-8 sm:py-10">
      {/* Who they are. */}
      <div className="border-b border-line pb-6">
        <div className="flex flex-wrap items-start gap-4">
          <Media
            src={store.logoUrl}
            name={store.name}
            sizes="64px"
            className="size-16 shrink-0 rounded-xl border border-line"
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-[-0.03em] sm:text-3xl">{store.name}</h1>
            <p className="mt-0.5 text-sm text-muted">
              {[store.city, store.region].filter(Boolean).join(", ") || "Ghana"}
            </p>
          </div>
          {verified && (
            <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-success">
              <BadgeCheck className="size-3.5" aria-hidden />
              Checked by ODOS
            </span>
          )}
        </div>

        {/* The two faces. Only shown when there is a second one to go to —
            a services-only provider has no shop, and a toggle with one live
            option is furniture. */}
        {sellsProducts && (
          <nav aria-label="What this business offers" className="mt-5 flex gap-2">
            <Link
              href={`/stores/${store.slug}`}
              className="press inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-medium hover:border-foreground/40"
            >
              <StoreIcon className="size-4" aria-hidden />
              Shop
            </Link>
            <span
              aria-current="page"
              className="inline-flex items-center gap-2 rounded-lg border border-foreground bg-foreground px-3.5 py-2 text-sm font-medium text-background"
            >
              <Wrench className="size-4" aria-hidden />
              Services
            </span>
          </nav>
        )}
      </div>

      {(store.providerBio || store.providerHeadline || trades.length > 0) && (
        <section className="mt-10">
          <SectionTitle>About the work</SectionTitle>
          {(store.providerBio || store.providerHeadline) && (
            <p className="max-w-3xl text-sm leading-7 whitespace-pre-line text-muted">
              {store.providerBio || store.providerHeadline}
            </p>
          )}
          <ul className="mt-4 flex flex-wrap gap-2">
            {trades.map((trade) => (
              <li
                key={trade}
                className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm"
              >
                {trade}
              </li>
            ))}
            {store.providerYearsExperience && store.providerYearsExperience > 0 && (
              <li className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm">
                {store.providerYearsExperience} years on the job
              </li>
            )}
            {store.rating > 0 && (
              <li className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm">
                <Star className="size-3.5 fill-current text-warning" aria-hidden />
                {store.rating.toFixed(1)}
              </li>
            )}
            {store.providerCredentials.map((credential) => (
              <li
                key={credential}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm"
              >
                <BadgeCheck className="size-3.5 text-success" aria-hidden />
                {credential}
              </li>
            ))}
          </ul>
        </section>
      )}

      {shown.length > 0 && (
        <section className="mt-10">
          <SectionTitle>Work they have done</SectionTitle>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {shown.map((url, index) => (
              <li key={`${url}-${index}`} className="relative overflow-hidden rounded-xl">
                <Media
                  src={url}
                  name={`Work by ${store.name}`}
                  sizes="(min-width:640px) 25vw, 50vw"
                  className="aspect-square w-full"
                />
                {/* The overflow count sits on the last tile rather than
                    adding a fifth: a "+14" that is itself a photograph of
                    the work is a better invitation than a grey box. */}
                {index === shown.length - 1 && extra > 0 && (
                  <span className="absolute inset-0 grid place-items-center bg-foreground/55 text-lg font-semibold text-background">
                    +{extra}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-12">
        <SectionTitle>What they offer</SectionTitle>

        {services.isPending ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl bg-surface-muted" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Wrench className="size-10 text-muted" aria-hidden />}
            title="Nothing listed yet"
            description={
              sellsProducts
                ? "This business is setting up its services. Their shop is open in the meantime."
                : "This provider hasn't published a service yet."
            }
            action={
              sellsProducts ? (
                <ButtonLink href={`/stores/${store.slug}`}>Visit the shop</ButtonLink>
              ) : (
                <ButtonLink href="/services">Browse other providers</ButtonLink>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {rows.map((service) => (
              <li key={service.id}>
                <Link
                  href={`/services/${service.id}`}
                  className="group flex flex-wrap items-center justify-between gap-4 py-4 sm:py-5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold underline-offset-4 group-hover:underline">{service.title}</span>
                    {/* One line answering where, how long, and what happens
                        next — the three things someone weighs before
                        opening a listing. */}
                    <span className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted">
                      {[where(service), formatDuration(service.durationMinutes)]
                        .filter(Boolean)
                        .map((part) => (
                          <span key={part}>{part}</span>
                        ))}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-base font-semibold tabular-nums">
                      {formatServicePrice(service)}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-muted">{actionFor(service)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {(store.providerServiceAreas.length > 0 || (team.data?.length ?? 0) > 0) && (
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {store.providerServiceAreas.length > 0 && (
            <section className="rounded-xl border border-line bg-surface p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <MapPin className="size-4 text-muted" aria-hidden />
                Covers
              </h2>
              <p className="mt-2 text-sm text-muted">
                {store.providerServiceAreas.join(", ")}
              </p>
            </section>
          )}

          {(team.data?.length ?? 0) > 0 && (
            <section className="rounded-xl border border-line bg-surface p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Users className="size-4 text-muted" aria-hidden />
                Who turns up
              </h2>
              <p className="mt-2 text-sm text-muted">
                {(team.data ?? [])
                  .slice(0, 3)
                  .map((member) =>
                    member.roleTitle ? `${member.fullName} (${member.roleTitle})` : member.fullName,
                  )
                  .join(", ")}
                {(team.data?.length ?? 0) > 3 && ` + ${(team.data?.length ?? 0) - 3} more`}
              </p>
            </section>
          )}
        </div>
      )}

      {/* The quiet cross-sell, and the whole argument for one identity
          rather than two separate profiles. */}
      {sellsProducts && (
        <section
          className={cn(
            "mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface-muted p-5",
          )}
        >
          <p className="min-w-0 text-sm text-muted">
            <span className="font-medium text-foreground">{store.name}</span> also sells products
            on ODOS.
          </p>
          <ButtonLink href={`/stores/${store.slug}`} variant="outline">
            Visit the shop
            <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </section>
      )}
    </Container>
  );
}
