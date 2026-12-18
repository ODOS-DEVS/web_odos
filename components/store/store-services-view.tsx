"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Store as StoreIcon, Wrench } from "lucide-react";
import { ServiceCard } from "@/components/services/services-view";
import { StoreHeader, StoreInfoBar } from "@/components/store/store-header";

import { StoreProviderPanel } from "@/components/store/store-provider-panel";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { QueryError } from "@/components/ui/query-error";
import { SectionHeading } from "@/components/ui/section-heading";
import { cn } from "@/libs/cn";
import { useStoreBySlug } from "@/hooks/use-catalog";
import { useServices } from "@/hooks/use-services";

/**
 * A business's services, as their own page.
 *
 * One business, two faces. The shop stays at `/stores/[slug]`; this is the
 * same identity — same header, same verification, same reviews — presented
 * for the work rather than the shelf.
 *
 * It exists as a page rather than a tab for a reason that is specific to how
 * this market sells: people share links in WhatsApp. A painter wants to paste
 * one address into a group chat and have it be *about painting*, not a
 * phone-case shop with a services tab the recipient has to find.
 *
 * The two faces cross-sell rather than compete. Someone hiring an electrician
 * may well want the breakers too, which is the whole argument for keeping one
 * identity instead of splitting the business into two profiles.
 */
export function StoreServicesView({ slug }: { slug: string }) {
  const { data: store, isPending, isError, error, refetch } = useStoreBySlug(slug);
  const services = useServices(store?.id ? { store_id: store.id } : {});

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

  return (
    <Container className="pt-4 pb-8 sm:pt-6">
      <StoreHeader store={store} />

      <div className="mt-6">
        <StoreInfoBar store={store} />
      </div>

      {/* The two faces. Shown only when there is a second one to go to —
          a services-only provider has no shop, and a toggle with one live
          option is furniture. */}
      {sellsProducts && (
        <nav aria-label="What this business offers" className="mt-8 flex gap-2">
          <Link
            href={`/stores/${store.slug}`}
            className={cn(
              "press inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-medium",
              "bg-surface hover:border-foreground",
            )}
          >
            <StoreIcon className="size-4" aria-hidden />
            Shop
          </Link>
          <span
            aria-current="page"
            className="inline-flex items-center gap-2 rounded-full border border-foreground bg-foreground px-4 py-2 text-sm font-medium text-background"
          >
            <Wrench className="size-4" aria-hidden />
            Services
          </span>
        </nav>
      )}

      <div className="mt-10 space-y-14">
        {/* Who they are, before what they charge. A trade is hired on
            reputation and evidence; the price list only matters once someone
            believes the person can do the job. */}
        <StoreProviderPanel store={store} />

        <section>
          <SectionHeading
            as="h2"
            title="What they offer"
            description={
              rows.length > 0
                ? "ODOS holds your payment until you confirm the work is done."
                : undefined
            }
          />

          {services.isPending ? (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-72 animate-pulse rounded-2xl bg-surface-muted" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="mt-5">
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
            </div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((service) => (
                <ServiceCard key={service.id} service={service} />
              ))}
            </div>
          )}
        </section>

        {/* The quiet cross-sell, and the reason both faces share one
            identity rather than living as two separate profiles. */}
        {sellsProducts && rows.length > 0 && (
          <section className="rounded-3xl border border-line bg-surface-muted p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="min-w-0 text-sm text-muted">
                <span className="font-medium text-foreground">{store.name}</span> also sells
                products on ODOS.
              </p>
              <ButtonLink href={`/stores/${store.slug}`} variant="outline">
                Visit the shop
                <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
            </div>
          </section>
        )}
      </div>
    </Container>
  );
}
