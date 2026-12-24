"use client";

import Link from "next/link";
import { Tag } from "lucide-react";
import { CampaignShowcase } from "@/components/home/campaign-showcase";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { useCampaigns } from "@/hooks/use-catalog";

/**
 * Shown when no campaign is scheduled.
 *
 * The slot would otherwise vanish, leaving a hole on a quiet week and making the site look
 * unfinished. It keeps the same card proportions as a real campaign, and points at something
 * true — the deals that genuinely exist — rather than inventing a campaign that does not.
 */
function DefaultPromoCard() {
  return (
    <Link
      href="/deals"
      className="group mx-auto block max-w-5xl overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-foreground/30"
    >
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)]">
        <div className="relative hidden place-items-center bg-surface-muted md:grid md:h-full md:min-h-[21rem]">
          <Tag className="size-14 text-muted/60" strokeWidth={1.5} aria-hidden />
        </div>

        <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-8 lg:p-10">
          <div>
            <h3 className="text-2xl leading-tight font-bold tracking-[-0.03em] sm:text-[1.75rem]">Deals across ODOS</h3>
            <p className="mt-1.5 text-sm text-muted">Reduced by vendors, every day.</p>
          </div>
          <p className="text-sm leading-6 text-muted">
            No seasonal event is running right now, but vendors are discounting all the time. See
            what is reduced today across every market on ODOS.
          </p>
          <span className="mt-auto inline-flex h-11 w-fit items-center rounded-lg bg-foreground px-5 text-sm font-semibold text-background transition-opacity group-hover:opacity-90">
            Browse today&apos;s deals
          </span>
        </div>
      </div>
    </Link>
  );
}

/**
 * The campaign slot: one large card at a time, browsed by hand.
 *
 * The backend already excludes anything unpublished, expired or hidden, so nothing here
 * re-implements those rules — featured campaigns simply come first.
 */
export function FeaturedCampaigns({
  title,
  subtitle,
}: {
  title?: string | null;
  subtitle?: string | null;
} = {}) {
  const { data, isPending, isError } = useCampaigns();

  if (isPending) {
    return (
      <Container>
        <div className="mb-6">
          <div className="h-8 w-72 animate-pulse rounded-lg bg-surface-muted" aria-busy="true" />
          <div className="mt-2 h-5 w-96 max-w-full animate-pulse rounded bg-surface-muted" />
        </div>
        <div className="mx-auto h-[21rem] max-w-5xl animate-pulse rounded-2xl bg-surface-muted" />
      </Container>
    );
  }

  const campaigns = isError ? [] : (data ?? []);

  if (campaigns.length === 0) {
    return (
      <Container>
        <SectionHeading
          title="Promotions"
          description="Seasonal events and everyday reductions from vendors across ODOS."
          href="/deals"
          hrefLabel="All deals"
        />
        <DefaultPromoCard />
      </Container>
    );
  }

  const ordered = [...campaigns].sort(
    (a, b) => Number(b.isFeatured) - Number(a.isFeatured) || b.displayPriority - a.displayPriority,
  );

  return (
    <Container>
      {/* The shared heading, so the title, the "All campaigns" link and its chevron line up with
          every other section on the home page. The card below stays centred on its own.

          The wording follows the count. "Choose the event that suits you" over
          a single campaign asks the shopper to pick between one thing, and
          ODOS runs one campaign most weeks.

          The single-campaign heading is deliberately *not* the campaign's own
          title. ODOS's live campaign is called "New Arrivals", and borrowing
          that put two sections called almost exactly that on one page — the
          campaign and the new-arrivals product rail below it. The card
          directly beneath already shows the campaign's name at full size, so
          the heading's job here is to say what kind of thing it is. */}
      <SectionHeading
        title={title ?? (ordered.length === 1 ? "On now at ODOS" : "Choose the event that suits you")}
        description={
          subtitle ??
          (ordered.length === 1
            ? (ordered[0].subtitle ?? "Running on ODOS right now.")
            : "Seasonal sales and curated collections running on ODOS right now.")
        }
        href="/campaigns"
        hrefLabel="All campaigns"
      />
      <CampaignShowcase campaigns={ordered} />
    </Container>
  );
}
