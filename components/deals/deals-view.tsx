"use client";

import Link from "next/link";
import { toast } from "sonner";
import { Bell, BellRing, ChevronRight, Flame, Tag } from "lucide-react";
import { Countdown } from "@/components/deals/countdown";
import { ProductCard } from "@/components/product/product-card";
import { VoucherCard } from "@/components/store/voucher-card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { Media } from "@/components/ui/media";
import { QueryError } from "@/components/ui/query-error";
import { useDealsHub, useUpcomingFlashEvents } from "@/hooks/use-catalog";
import { useFlashReminders, useToggleFlashReminder } from "@/hooks/use-flash-reminders";
import { useSession } from "@/hooks/use-auth";
import { trackPromoClick, usePromoImpression } from "@/libs/promo-analytics";
import type { DealsHub, DealsHubSection } from "@/types/catalog";

/**
 * The hub decides which sections exist — the backend only emits a section
 * when it has content, so nothing here invents headings for empty shelves.
 */
function sectionFor(hub: DealsHub, kind: string): DealsHubSection | null {
  return hub.sections.find((s) => s.kind === kind) ?? null;
}

function SectionHeading({ section }: { section: DealsHubSection }) {
  return (
    <div className="mb-5">
      <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{section.title}</h2>
      {section.subtitle && <p className="mt-1.5 text-sm leading-6 text-muted sm:text-[15px]">{section.subtitle}</p>}
    </div>
  );
}

function FlashRail({ hub }: { hub: DealsHub }) {
  const section = sectionFor(hub, "flash_sales");
  if (!section || hub.flashEvents.length === 0) return null;
  return (
    <section>
      <SectionHeading section={section} />
      <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1 sm:mx-0 sm:snap-none sm:gap-4 sm:px-0">
        {hub.flashEvents.map((event) => (
          <Link
            key={event.id}
            href={`/products?flash_event=${encodeURIComponent(event.slug)}`}
            className="group relative w-[min(18rem,calc(100vw-4rem))] shrink-0 snap-start overflow-hidden rounded-xl border border-line bg-surface transition-colors hover:border-foreground/30"
          >
            <Media src={event.imageUrl} name={event.title} className="h-36 w-full" />
            <div className="p-4">
              <p className="truncate text-[15px] font-semibold underline-offset-4 group-hover:underline">{event.title}</p>
              {event.subtitle && <p className="mt-0.5 truncate text-sm text-muted">{event.subtitle}</p>}
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-muted">
                  {event.productCount} {event.productCount === 1 ? "deal" : "deals"}
                </span>
                <span className="flex items-center gap-1.5 font-semibold text-accent">
                  <Flame className="size-4" aria-hidden />
                  <Countdown endsAt={event.endsAt} />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function startsLabel(iso: string | null): string {
  if (!iso) return "Soon";
  const date = new Date(iso);
  return date.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function UpcomingFlashRail() {
  const upcoming = useUpcomingFlashEvents();
  const session = useSession();
  const { ids } = useFlashReminders();
  const toggle = useToggleFlashReminder();

  // Nothing scheduled is the usual case; the section simply doesn't exist then.
  if (!upcoming.data?.length) return null;

  const onToggle = (eventId: string, on: boolean) => {
    if (!session) {
      toast("Sign in and we'll remind you when it starts.");
      return;
    }
    toggle.mutate(
      { eventId, on },
      {
        onSuccess: () => toast.success(on ? "We'll remind you just before it starts." : "Reminder removed."),
        onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't update that reminder."),
      },
    );
  };

  return (
    <section>
      <div className="mb-5">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Coming up</h2>
        <p className="mt-1.5 text-sm leading-6 text-muted sm:text-[15px]">Flash sales that haven’t started yet. Ask to be told when they do.</p>
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1 sm:mx-0 sm:snap-none sm:gap-4 sm:px-0">
        {upcoming.data.map((event) => {
          const remind = ids.has(event.id);
          return (
            <div key={event.id} className="w-[min(18rem,calc(100vw-4rem))] shrink-0 snap-start overflow-hidden rounded-xl border border-line bg-surface">
              <Media src={event.imageUrl} name={event.title} className="h-36 w-full" />
              <div className="p-4">
                <p className="truncate font-semibold">{event.title}</p>
                {event.subtitle && <p className="mt-0.5 truncate text-sm text-muted">{event.subtitle}</p>}
                <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted">
                  <span>Starts {startsLabel(event.startsAt)}</span>
                  {event.productCount > 0 && (
                    <span className="tabular-nums">
                      {event.productCount} {event.productCount === 1 ? "deal" : "deals"}
                    </span>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => onToggle(event.id, !remind)}
                  disabled={toggle.isPending}
                  className={`press mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-lg border text-sm font-medium disabled:opacity-60 ${
                    remind ? "border-foreground bg-surface-muted" : "border-line hover:border-foreground/40"
                  }`}
                >
                  {remind ? <BellRing className="size-4" aria-hidden /> : <Bell className="size-4" aria-hidden />}
                  {remind ? "We'll remind you" : "Notify me"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function PromoCodes({ hub }: { hub: DealsHub }) {
  const section = sectionFor(hub, "vouchers");
  if (!section || hub.promotions.length === 0) return null;
  return (
    <section>
      <SectionHeading section={section} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {hub.promotions.map((voucher) => (
          <VoucherCard key={voucher.id} voucher={voucher} />
        ))}
      </div>
    </section>
  );
}

function DealProducts({ hub }: { hub: DealsHub }) {
  const section = sectionFor(hub, "products");
  if (!section || hub.dealProducts.length === 0) return null;
  return (
    <section>
      <SectionHeading section={section} />
      <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4">
        {hub.dealProducts.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}

function CampaignStrip({ hub }: { hub: DealsHub }) {
  const section = sectionFor(hub, "campaigns");
  if (!section || hub.campaigns.length === 0) return null;
  return (
    <section>
      <SectionHeading section={section} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {hub.campaigns.map((campaign) => (
          <CampaignRow key={campaign.id} campaign={campaign} />
        ))}
      </div>
    </section>
  );
}

function CampaignRow({ campaign }: { campaign: DealsHub["campaigns"][number] }) {
  usePromoImpression("campaign", campaign.id, "deals");
  return (
    <Link
      href={`/campaigns/${campaign.slug}`}
      onClick={() => trackPromoClick("campaign", campaign.id, "deals")}
      className="group flex items-center gap-4 overflow-hidden rounded-xl border border-line bg-surface p-4 transition-colors hover:border-foreground/30"
    >
      <Media src={campaign.bannerImageUrl} name={campaign.title} className="size-20 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold underline-offset-4 group-hover:underline">{campaign.title}</p>
        {campaign.subtitle && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{campaign.subtitle}</p>}
        <p className="mt-1 text-xs text-muted">
          {campaign.productCount} {campaign.productCount === 1 ? "product" : "products"}
        </p>
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
    </Link>
  );
}

export function DealsView() {
  const hub = useDealsHub();

  if (hub.isPending) {
    return (
      <Container className="py-10">
        <div className="h-96 animate-pulse rounded-xl bg-surface-muted" aria-busy="true" />
      </Container>
    );
  }
  if (hub.isError) {
    return (
      <Container className="py-10">
        <QueryError error={hub.error} onRetry={() => hub.refetch()} />
      </Container>
    );
  }

  const data = hub.data;
  const empty =
    !data ||
    (data.flashEvents.length === 0 &&
      data.promotions.length === 0 &&
      data.dealProducts.length === 0 &&
      data.campaigns.length === 0);

  return (
    <Container className="py-6 sm:py-12">
      <header className="mb-8 sm:mb-10">
        <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Deals</h1>
        <p className="mt-2 max-w-xl text-[15px] leading-7 text-muted">
          Flash sales, promo codes and price cuts from stores across Ghana. Every price here is set by the store
          or by an ODOS sale.
        </p>
      </header>

      <div className="space-y-14 sm:space-y-16">
        {empty ? (
          <>
            <UpcomingFlashRail />
            <EmptyState
              icon={<Tag className="size-10 text-muted" aria-hidden />}
              title="No deals running right now"
              description="Stores add discounts and promo codes all the time. Check back soon."
            />
          </>
        ) : (
          <>
            <FlashRail hub={data} />
            <UpcomingFlashRail />
            <PromoCodes hub={data} />
            <DealProducts hub={data} />
            <CampaignStrip hub={data} />
          </>
        )}
      </div>
    </Container>
  );
}
