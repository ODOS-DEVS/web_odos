"use client";

import { useState } from "react";
import { ArrowRight, Zap } from "lucide-react";
import { ProductGrid, ProductGridSkeleton } from "@/components/product/product-grid";
import { DeliveryNote } from "@/components/store/delivery-note";
import { StoreContact } from "@/components/store/store-contact";
import { StoreHeader, StoreInfoBar } from "@/components/store/store-header";
import { StoreOffers } from "@/components/store/store-offers";
import { VoucherCard } from "@/components/store/voucher-card";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";
import { QueryError } from "@/components/ui/query-error";
import { SectionHeading } from "@/components/ui/section-heading";
import { useProducts, useStoreBySlug, useStoreSections } from "@/hooks/use-catalog";
import { useServices } from "@/hooks/use-services";
import { ServiceCard } from "@/components/services/services-view";
import { StoreProviderPanel } from "@/components/store/store-provider-panel";
import { SegmentedControl } from "@/components/vendor/vendor-ui";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/libs/cn";
import { StoreSectionNav } from "@/components/store/store-section-nav";
import { storefrontLayout } from "@/libs/storefront-layout";
import { useStoreVouchers } from "@/hooks/use-vouchers";
import type { Product } from "@/types/catalog";

export function StoreView({ slug }: { slug: string }) {
  const [tab, setTab] = useState<"products" | "services">("products");
  const { data: store, isPending, isError, error, refetch } = useStoreBySlug(slug);
  const products = useProducts({ store_id: store?.id });
  // A business can offer products, services, or both. Services only exist for stores whose
  // `offerings` include them, so an empty list here is the normal case for a product-only shop.
  const storeServices = useServices(store?.id ? { store_id: store.id } : {});
  const sections = useStoreSections(store?.id);
  const storeVouchers = useStoreVouchers(store?.id);

  if (isError) return <Container className="py-12"><QueryError error={error} onRetry={() => refetch()} title="We couldn’t load this store" /></Container>;
  if (isPending || !store) return <Container className="py-12"><div className="h-96 animate-pulse rounded-3xl bg-surface-muted" aria-busy="true" /></Container>;

  const list = products.data ?? [];
  const storeMap = new Map([[store.id, store]]);
  const flash = list.filter((p) => p.tags.includes("flash"));
  const hasEndDate = flash.some((p) => p.flashSale?.endsAt);
  const vouchers = storeVouchers.data ?? [];
  const services = (storeServices.data ?? []).filter((service) => service.storeId === store.id);
  const layout = storefrontLayout({
    offerings: store.offerings,
    productCount: list.length,
    serviceCount: services.length,
    productsPending: products.isPending,
  });
  // Only worth a tab bar when there is genuinely something on both sides.
  const hasBoth = layout.showTabs;

  // Vendors group their products into their own sections ("Shoes", "Bags"…); anything left over follows.
  const grouped: { id: string; title: string; slug: string | null; items: Product[] }[] = [];
  const placed = new Set<string>();
  for (const section of sections.data ?? []) {
    const items = section.products.filter((p) => list.some((l) => l.id === p.id));
    items.forEach((p) => placed.add(p.id));
    if (items.length) grouped.push({ id: section.id, title: section.title, slug: section.slug, items });
  }
  const rest = list.filter((p) => !placed.has(p.id));
  // Products in no section still have to be reachable, which is what this block is for.
  if (grouped.length && rest.length) {
    grouped.push({ id: "other", title: "More products", slug: null, items: rest });
  }
  const blocks = grouped.length ? grouped : [{ id: "all", title: "Products", slug: null, items: list }];

  return (
    <Container className="pt-4 pb-8 sm:pt-6">
      <StoreHeader store={store} />

      <div className="mt-6">
        <StoreInfoBar store={store} servicesOnly={layout.servicesOnly} />
      </div>

      <div className="mt-10 grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-12">
        <div className="min-w-0 space-y-14">
          {/* Delivery offers are about goods; a services-only provider has none. */}
          {layout.showDelivery && <StoreOffers store={store} products={list} />}

          {/* A service business is judged on who they are, not on a shelf, so
              this sits above the listings rather than under them. Renders
              nothing for a shop, or for a provider who filled none of it in. */}
          {store.offerings.includes("services") && <StoreProviderPanel store={store} />}

          {flash.length > 0 && (
            <section>
              <SectionHeading
                title="Flash Sales"
                href="#products"
                hrefLabel="Browse all products"
                eyebrow={
                  hasEndDate ? (
                    <Badge tone="accent">
                      <Zap className="size-3" aria-hidden /> Limited time
                    </Badge>
                  ) : undefined
                }
              />
              <ProductGrid products={flash} stores={storeMap} columns={3} className="xl:grid-cols-3" />
            </section>
          )}

          {hasBoth && (
            <div className="-mb-6">
              <SegmentedControl
                label="What this business offers"
                value={tab}
                onChange={setTab}
                options={[
                  { value: "products", label: `Products (${list.length})` },
                  { value: "services", label: `Services (${services.length})` },
                ]}
              />
            </div>
          )}

          {/* The services face has its own address, so the tab points at it
              rather than duplicating the listings here. A provider shares
              that link directly; this is how someone on the shop finds it. */}
          {store.offerings.includes("services") && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-muted px-5 py-4">
              <p className="min-w-0 text-sm text-muted">
                {layout.servicesOnly ? (
                  <>
                    <span className="font-medium text-foreground">{store.name}</span>’s services
                    page has every listing on one link you can share.
                  </>
                ) : (
                  <>
                    <span className="font-medium text-foreground">{store.name}</span> also takes
                    bookings for work.
                  </>
                )}
              </p>
              <ButtonLink href={`/stores/${store.slug}/services`} variant="outline">
                See their services
                <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
            </div>
          )}

          {layout.servicesOnly && storeServices.isPending && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading services">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="h-56 animate-pulse rounded-2xl bg-surface-muted" />
              ))}
            </div>
          )}

          {layout.servicesOnly && !storeServices.isPending && services.length === 0 && (
            <p className="rounded-2xl border border-dashed border-line px-6 py-14 text-center text-muted">
              {storeServices.isError
                ? "We couldn’t load this business’s services. Try again in a moment."
                : "This business hasn’t listed any services yet."}
            </p>
          )}

          {services.length > 0 && (
            <section
              id="services"
              aria-labelledby="services-heading"
              /* Rendered either way and hidden by the tab, rather than conditionally mounted:
                 both catalogues stay in the markup for search engines, and switching tabs costs
                 no refetch. */
              className={cn("scroll-mt-40", hasBoth && tab !== "services" && "hidden")}
            >
              <h2 id="services-heading" className="sr-only">
                Services
              </h2>
              <SectionHeading
                title="Services"
                description="Book this business for work, not just goods. ODOS holds the payment until the job is confirmed."
              />
              <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {services.map((service) => (
                  <ServiceCard key={service.id} service={service} />
                ))}
              </div>
            </section>
          )}

          {layout.showProducts && (
          <section
            id="products"
            aria-labelledby="products-heading"
            className={cn("scroll-mt-40", hasBoth && tab !== "products" && "hidden")}
          >
            <h2 id="products-heading" className="sr-only">
              Products
            </h2>
            {products.isPending ? (
              <ProductGridSkeleton count={4} className="lg:grid-cols-3 xl:grid-cols-4" />
            ) : products.isError ? (
              <QueryError error={products.error} onRetry={() => products.refetch()} title="We couldn’t load this store’s products" />
            ) : list.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line px-6 py-14 text-center text-muted">This store hasn’t listed any products yet.</p>
            ) : (
              <div className="space-y-12">
                <StoreSectionNav store={store} sections={sections.data ?? []} total={list.length} />
                {blocks.map((block) => (
                  <div key={block.id}>
                    <SectionHeading
                      title={block.title}
                      /* Only a real shelf has its own page; "More products" is a leftovers
                         bucket with no section behind it. */
                      href={block.slug ? `/stores/${store.slug}/sections/${block.slug}` : undefined}
                      hrefLabel={block.slug ? "See all" : undefined}
                    />
                    <ProductGrid products={block.items} stores={storeMap} columns={3} className="xl:grid-cols-3" />
                  </div>
                ))}
              </div>
            )}
          </section>
          )}

          {vouchers.length > 0 && (
            <section aria-labelledby="vouchers-heading">
              <SectionHeading title="Voucher" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {vouchers.map((voucher) => (
                  <VoucherCard key={voucher.id} voucher={voucher} />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside aria-label="Store details" className="space-y-5 lg:tall:sticky lg:tall:top-40">
          {layout.showDelivery && <DeliveryNote store={store} />}
          <StoreContact store={store} />
        </aside>
      </div>
    </Container>
  );
}
