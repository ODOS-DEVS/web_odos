"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Check,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Star,
  Store as StoreIcon,
  Wrench,
} from "lucide-react";
import { formatServicePrice } from "@/components/services/services-view";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { cn } from "@/libs/cn";
import { formatDuration } from "@/libs/service-duration";
import { useStoreBySlug } from "@/hooks/use-catalog";
import { usePublicTeam, useServices } from "@/hooks/use-services";
import type { ServiceSummary } from "@/types/services";

const LOCATION_LABEL: Record<string, string> = {
  customer: "Comes to you",
  provider: "At their place",
  remote: "Online",
  agreed: "Agreed with you",
};

/** A quiet section title, used the same way down the whole page. */
function SectionTitle({ children, hint }: { children: string; hint?: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-lg font-semibold tracking-tight sm:text-xl">{children}</h2>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

/**
 * One service, presented as the priced offer it is.
 *
 * Service cards elsewhere on ODOS are catalogue tiles — a photo and a price,
 * built for scanning twenty at once. On a provider's own page there are
 * rarely more than a handful and the reader has already chosen the person, so
 * the question has changed from "which of these" to "what exactly do I get".
 * That wants a priced panel, not a thumbnail.
 *
 * `featured` lifts whichever offer the provider's customers actually take
 * most often. It is drawn from booking counts rather than hand-picked, so it
 * cannot become a label a provider awards themselves.
 */
function OfferCard({ service, featured }: { service: ServiceSummary; featured: boolean }) {
  const where = service.locationModes
    .map((mode) => LOCATION_LABEL[mode])
    .filter(Boolean)
    .slice(0, 2);

  return (
    <article
      className={cn(
        "relative flex h-full flex-col rounded-3xl border p-6 transition-colors",
        featured
          ? "border-accent bg-accent-soft"
          : "border-line bg-surface hover:border-foreground/30",
      )}
    >
      {featured && (
        <span className="absolute -top-3 left-6 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
          Most booked
        </span>
      )}

      <h3 className="text-base font-semibold">{service.title}</h3>
      {service.summary && (
        <p className="mt-1.5 line-clamp-3 text-sm leading-6 text-muted">{service.summary}</p>
      )}

      <p className="mt-5 flex items-baseline gap-1.5">
        <span className="text-2xl font-bold tracking-tight tabular-nums">
          {formatServicePrice(service)}
        </span>
      </p>

      <ul className="mt-5 space-y-2 border-t border-line/70 pt-5">
        <li className="flex items-start gap-2.5 text-sm text-muted">
          <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          {formatDuration(service.durationMinutes)}
        </li>
        {where.length > 0 && (
          <li className="flex items-start gap-2.5 text-sm text-muted">
            <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            {where.join(" · ")}
          </li>
        )}
        <li className="flex items-start gap-2.5 text-sm text-muted">
          <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          {service.bookingType === "instant" ? "Pick a time and book" : "Request a date"}
        </li>
        <li className="flex items-start gap-2.5 text-sm text-muted">
          <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          Paid to ODOS, released when you confirm
        </li>
      </ul>

      <div className="mt-6 pt-1">
        <ButtonLink
          href={`/services/${service.id}`}
          variant={featured ? "primary" : "outline"}
          className="w-full justify-center"
        >
          See details
        </ButtonLink>
      </div>
    </article>
  );
}

/**
 * A business's services, as their own page.
 *
 * One business, two faces. The shop stays at `/stores/[slug]`; this is the
 * same identity — same header, same verification, same reviews — presented
 * for the work rather than the shelf.
 *
 * It exists as a page rather than a tab because of how this market sells:
 * people share links in WhatsApp. A painter wants to paste one address into a
 * group chat and have it be *about painting*, not a phone-case shop with a
 * services tab the recipient has to find.
 *
 * The order is deliberate and is the order a customer asks in: who are you,
 * show me the work, what does it cost, how do I reach you. Price before proof
 * is how a stranger's quote gets ignored.
 */
export function StoreServicesView({ slug }: { slug: string }) {
  const { data: store, isPending, isError, error, refetch } = useStoreBySlug(slug);
  const services = useServices(store?.id ? { store_id: store.id } : {});
  const team = usePublicTeam(store?.id ?? "");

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
        <div className="h-96 animate-pulse rounded-3xl bg-surface-muted" aria-busy="true" />
      </Container>
    );
  }

  // A shop that does not offer services has no services face. Rendering an
  // empty one would invent a side of the business that does not exist.
  if (!store.offerings.includes("services")) notFound();

  const rows = services.data ?? [];
  const sellsProducts = store.offerings.includes("products");
  const verified = store.providerVerification === "verified";

  // Earned, not claimed: the offer this provider's customers actually take
  // most often, and only once there is enough history to mean anything.
  const mostBooked = rows.reduce<ServiceSummary | null>(
    (best, service) => (best === null || service.reviewCount > best.reviewCount ? service : best),
    null,
  );
  const featuredId = rows.length > 1 && (mostBooked?.reviewCount ?? 0) > 0 ? mostBooked?.id : null;

  // The provider's own portfolio first, then photographs from the listings —
  // both are pictures of their work, and a page that showed one and hid the
  // other would look empty for no reason.
  const portfolio = [
    ...store.providerPortfolioUrls,
    ...rows.map((service) => service.imageUrl).filter((url): url is string => Boolean(url)),
  ].slice(0, 9);

  const facts = [
    store.providerYearsExperience && store.providerYearsExperience > 0
      ? { icon: Briefcase, label: `${store.providerYearsExperience} years doing this work` }
      : null,
    store.providerServiceAreas.length > 0
      ? { icon: MapPin, label: store.providerServiceAreas.slice(0, 3).join(" · ") }
      : store.city
        ? { icon: MapPin, label: store.city }
        : null,
    store.rating > 0 ? { icon: Star, label: `${store.rating.toFixed(1)} from customers` } : null,
  ].filter(Boolean) as { icon: typeof Briefcase; label: string }[];

  return (
    <div className="pb-16">
      {/* Cover. A banner where one exists, a quiet tinted band where none
          does — an empty grey block at the top of a page reads as broken. */}
      <div className="relative">
        {store.bannerUrl ? (
          <Media
            src={store.bannerUrl}
            name={store.name}
            sizes="100vw"
            className="h-44 w-full sm:h-64 lg:h-80"
          />
        ) : (
          <div className="h-32 w-full bg-surface-muted sm:h-44" />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent"
          aria-hidden
        />
      </div>

      <Container>
        {/* Identity, lifted over the cover. */}
        <div className="relative -mt-14 sm:-mt-16">
          <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-start gap-5">
              <Media
                src={store.logoUrl}
                name={store.name}
                sizes="96px"
                className="size-20 shrink-0 rounded-2xl border border-line sm:size-24"
              />

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{store.name}</h1>
                  {verified && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
                      <BadgeCheck className="size-3.5" aria-hidden />
                      Checked by ODOS
                    </span>
                  )}
                </div>

                {store.providerHeadline && (
                  <p className="mt-2 max-w-2xl text-base leading-7 text-muted">
                    {store.providerHeadline}
                  </p>
                )}

                {facts.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                    {facts.map((fact) => (
                      <li key={fact.label} className="flex items-center gap-2 text-sm text-muted">
                        <fact.icon className="size-4 shrink-0" aria-hidden />
                        {fact.label}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* The two faces, and the way to reach them. */}
            <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
              {rows.length > 0 && (
                <ButtonLink href={`/services/${rows[0].id}`}>Book {store.name}</ButtonLink>
              )}
              {store.whatsappUrl && (
                <ButtonLink href={store.whatsappUrl} variant="outline">
                  <MessageCircle className="size-4" aria-hidden />
                  Message on WhatsApp
                </ButtonLink>
              )}
              {sellsProducts && (
                <Link
                  href={`/stores/${store.slug}`}
                  className="press ml-auto inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-foreground"
                >
                  <StoreIcon className="size-4" aria-hidden />
                  Visit the shop
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              )}
            </div>
          </div>
        </div>

        {store.providerBio && (
          <section className="mt-14">
            <SectionTitle>About the work</SectionTitle>
            <p className="max-w-3xl text-base leading-8 whitespace-pre-line text-muted">
              {store.providerBio}
            </p>
            {store.providerCredentials.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-2">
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
            )}
          </section>
        )}

        {portfolio.length > 0 && (
          <section className="mt-14">
            <SectionTitle hint="Jobs this provider has finished.">Their work</SectionTitle>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4">
              {portfolio.map((url, index) => (
                <li
                  key={`${url}-${index}`}
                  className={cn(
                    "overflow-hidden rounded-2xl border border-line",
                    // The first photograph earns more room on wider screens:
                    // a flat grid of nine equal squares reads as a contact
                    // sheet rather than as someone's best work.
                    index === 0 && "sm:col-span-2 sm:row-span-2",
                  )}
                >
                  <Media
                    src={url}
                    name={`Work by ${store.name}`}
                    sizes="(min-width:1024px) 33vw, 50vw"
                    className={cn("w-full", index === 0 ? "aspect-square" : "aspect-[4/3]")}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-16">
          <SectionTitle hint={rows.length > 0 ? "Pick one to see what it includes." : undefined}>
            What they offer
          </SectionTitle>

          {services.isPending ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-80 animate-pulse rounded-3xl bg-surface-muted" />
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
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((service) => (
                <li key={service.id}>
                  <OfferCard service={service} featured={service.id === featuredId} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {team.data && team.data.length > 0 && (
          <section className="mt-16">
            <SectionTitle hint="Who may turn up for the job.">The team</SectionTitle>
            <ul className="flex flex-wrap gap-4">
              {team.data.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3"
                >
                  <Media
                    src={member.avatarUrl}
                    name={member.fullName}
                    sizes="40px"
                    className="size-10 shrink-0 rounded-full"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{member.fullName}</span>
                    {member.roleTitle && (
                      <span className="block truncate text-xs text-muted">{member.roleTitle}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Reaching them, and booking, in one band at the end — the two
            things someone who has read this far actually wants. */}
        <section className="mt-16 overflow-hidden rounded-3xl border border-line bg-surface-muted">
          <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
                Ready when you are
              </h2>
              <p className="mt-1.5 max-w-xl text-sm leading-6 text-muted">
                Ask a question first if you&apos;d rather. Your payment is held by ODOS and only
                released when you confirm the work is done.
              </p>

              <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2.5">
                {store.phone && (
                  <li>
                    <a
                      href={`tel:${store.phone}`}
                      className="press inline-flex items-center gap-2 text-sm text-muted hover:text-foreground"
                    >
                      <Phone className="size-4 shrink-0" aria-hidden />
                      {store.phone}
                    </a>
                  </li>
                )}
                {store.email && (
                  <li>
                    <a
                      href={`mailto:${store.email}`}
                      className="press inline-flex items-center gap-2 text-sm break-all text-muted hover:text-foreground"
                    >
                      <Mail className="size-4 shrink-0" aria-hidden />
                      {store.email}
                    </a>
                  </li>
                )}
                {store.providerServiceAreas.length > 0 && (
                  <li className="inline-flex items-center gap-2 text-sm text-muted">
                    <MapPin className="size-4 shrink-0" aria-hidden />
                    Covers {store.providerServiceAreas.join(", ")}
                  </li>
                )}
              </ul>
            </div>

            <div className="flex flex-wrap gap-2 lg:shrink-0">
              <ButtonLink href={`/stores/${store.slug}/chat`} variant="outline">
                Ask a question
              </ButtonLink>
              {rows.length > 0 && (
                <ButtonLink href={`/services/${rows[0].id}`}>Book now</ButtonLink>
              )}
            </div>
          </div>
        </section>
      </Container>
    </div>
  );
}

